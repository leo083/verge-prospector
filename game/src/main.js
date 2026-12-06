// Verge Prospector — game loop and state machine.
//
// Modes: title → playing ⇄ paused → ended. Enter launches, P pauses, R
// starts a new season, E scans, F lands or lifts off, T trades at a
// station. The screen-reader status line (#status) announces every mode
// change: "Flying…", "Paused.", "New season. Flying." — the play test
// reads exactly those strings.
import {
  SOL_SECONDS,
  SOL_COUNT,
  GOAL_CREDITS,
  BEST_KEY,
  TRADE_RADIUS,
  ANOMALY_TRIGGER,
  CARGO_CAP,
  MAX_FUEL,
  SEED,
  RESOURCE_NAMES,
} from './config.js';
import { buildSector, updateWorld, nearestBody } from './world.js';
import {
  createShip,
  applyThrust,
  updateShip,
  canLand,
  landShip,
  liftOff,
  harvest,
  tradeAtStation,
} from './ship.js';
import { createScan, startScan, updateScan } from './scan.js';
import { createInput, keyPressed, thrustVector, endFrame } from './input.js';
import {
  createAudio,
  ensureAudio,
  playScan,
  playLand,
  playTrade,
  playAlarm,
  playHarvest,
  playClick,
  toggleMute,
} from './audio.js';
import { createLog, renderLog } from './log.js';
import { createCamera, createRenderer, render } from './render.js';
import { shotParams, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const logEl = document.getElementById('log');

const renderer = createRenderer(canvas);
const camera = createCamera();
const audio = createAudio();
const log = createLog(9);
const input = createInput(canvas, camera);

const state = {
  sector: null,
  ship: null,
  scan: null,
  camera,
  mode: 'title',
  sol: 1,
  solTime: 0,
  timeLeft: SOL_COUNT * SOL_SECONDS,
  log,
  navTarget: null,
  thrusting: false,
  muted: false,
  best: 0,
  reached: false,
  shotStaged: false,
};

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function spawnPoint() {
  const haven = state.sector.stations[0];
  return { x: haven.x + 120, y: haven.y + 80 };
}

function newSeason() {
  state.sector = buildSector(SEED);
  state.ship = createShip(spawnPoint());
  state.scan = createScan();
  state.mode = 'playing';
  state.sol = 1;
  state.solTime = 0;
  state.timeLeft = SOL_COUNT * SOL_SECONDS;
  state.navTarget = null;
  state.reached = false;
  log.clear();
  log.add(1, 'Launched from Haven Ring. Chart worlds, harvest, sell, reach 500cr.');
  camera.x = state.ship.x;
  camera.y = state.ship.y;
  camera.zoom = 0.8;
}

function startGame() {
  ensureAudio(audio);
  newSeason();
  setStatus('Flying…');
}

function endSeason(reached) {
  state.mode = 'ended';
  state.reached = reached;
  const finalCredits = Math.round(state.ship.credits);
  if (finalCredits > state.best) {
    state.best = finalCredits;
    try {
      localStorage.setItem(BEST_KEY, String(state.best));
    } catch {
      // Best score is a nicety; private mode must never break the game.
    }
  }
  log.add(state.sol, reached ? `Goal reached with ${finalCredits} credits.` : `Season over with ${finalCredits} credits.`);
  setStatus(reached ? 'Goal reached — press R for a new season.' : 'Season complete — press R for a new season.');
}

// Flying close to an anomaly spends it, once each: the freighter pays out
// salvage, the monolith charts the whole sector, the comet gives up ice.
function checkAnomalies() {
  for (const a of state.sector.anomalies) {
    if (!a.active) continue;
    const d = Math.hypot(state.ship.x - a.x, state.ship.y - a.y);
    if (d > a.r + ANOMALY_TRIGGER) continue;
    a.active = false;
    if (a.sub === 'derelict') {
      state.ship.credits += 60;
      state.ship.fuel = Math.min(MAX_FUEL, state.ship.fuel + 20);
      log.add(state.sol, 'Derelict Freighter: salvaged 60cr and 20 fuel.');
      playTrade(audio);
    } else if (a.sub === 'monolith') {
      for (const b of [state.sector.star, ...state.sector.planets, ...state.sector.stations, ...state.sector.anomalies]) {
        b.charted = true;
      }
      log.add(state.sol, 'Alien Monolith: the whole sector is charted.');
      playScan(audio);
    } else if (a.sub === 'comet') {
      const room = CARGO_CAP - state.ship.cargoUsed;
      const got = Math.min(10, room);
      if (got > 0) {
        state.ship.cargo.ice = (state.ship.cargo.ice || 0) + got;
        state.ship.cargoUsed += got;
        log.add(state.sol, `Comet Halcyon: collected ${got}t ice.`);
      } else {
        log.add(state.sol, 'Comet Halcyon: cargo full, nothing collected.');
      }
      playHarvest(audio);
    }
  }
}

function step(dt) {
  if (keyPressed(input, 'KeyM')) {
    state.muted = toggleMute(audio);
    log.add(state.sol, state.muted ? 'Sound muted.' : 'Sound on.');
  }

  if (state.mode === 'title') {
    if (keyPressed(input, 'Enter')) {
      playClick(audio);
      startGame();
    }
    return;
  }

  if (state.mode === 'paused') {
    if (keyPressed(input, 'KeyP')) {
      state.mode = 'playing';
      setStatus('Flying…');
    }
    if (keyPressed(input, 'KeyR')) {
      newSeason();
      setStatus('New season. Flying.');
    }
    return;
  }

  if (state.mode === 'ended') {
    if (keyPressed(input, 'KeyR') || keyPressed(input, 'Enter')) {
      newSeason();
      setStatus('New season. Flying.');
    }
    return;
  }

  // Playing.
  if (keyPressed(input, 'KeyP')) {
    state.mode = 'paused';
    setStatus('Paused.');
    return;
  }
  if (keyPressed(input, 'KeyR')) {
    newSeason();
    setStatus('New season. Flying.');
    return;
  }

  const { dx, dy } = thrustVector(input);
  state.thrusting = applyThrust(state.ship, dx, dy, dt);

  if (keyPressed(input, 'KeyE')) {
    if (startScan(state.scan, state.ship)) {
      playScan(audio);
      log.add(state.sol, 'Scan pulse sent.');
    }
  }

  if (keyPressed(input, 'KeyF')) {
    if (state.ship.landed) {
      const name = state.ship.landed.name;
      liftOff(state.ship);
      log.add(state.sol, `Lifted off from ${name}.`);
    } else {
      const { body } = nearestBody(state.sector, state.ship.x, state.ship.y, ['planet']);
      if (body && canLand(state.ship, body)) {
        landShip(state.ship, body);
        const got = harvest(state.ship, body);
        playLand(audio);
        if (got > 0) {
          playHarvest(audio);
          log.add(state.sol, `Landed on ${body.name}, harvested ${got}t ${RESOURCE_NAMES[body.resource]}.`);
        } else {
          log.add(state.sol, `Landed on ${body.name} — cargo full.`);
        }
      } else {
        playAlarm(audio);
        log.add(state.sol, 'No landing here — get closer and slower, and pick a world with stock.');
      }
    }
  }

  if (keyPressed(input, 'KeyT')) {
    const { body, edge } = nearestBody(state.sector, state.ship.x, state.ship.y, ['station']);
    if (body && edge < TRADE_RADIUS) {
      const r = tradeAtStation(state.ship);
      playTrade(audio);
      log.add(state.sol, `Traded at ${body.name}: sold ${r.soldT}t for ${r.sold}cr, fuel +${Math.round(r.fuelBought)}, hull +${r.repaired}.`);
    } else {
      log.add(state.sol, 'No station in range — fly closer to trade.');
    }
  }

  if (input.clicked) {
    const { body, edge } = nearestBody(state.sector, input.clicked.x, input.clicked.y, ['planet', 'station', 'anomaly']);
    if (body && edge < 200) {
      state.navTarget = body;
      log.add(state.sol, `Nav target: ${body.name}.`);
    } else {
      state.navTarget = null;
    }
  }

  if (input.wheel !== 0) {
    camera.zoom = Math.min(2.2, Math.max(0.35, camera.zoom * (input.wheel > 0 ? 0.92 : 1.09)));
  }

  updateWorld(state.sector, dt);
  const damage = updateShip(state.ship, state.sector, dt);
  if (damage > 0) {
    playAlarm(audio);
    log.add(state.sol, `Hull hit — ${damage} damage.`);
  }
  updateScan(state.scan, state.sector, dt, (b) => {
    const extra = b.kind === 'planet' ? ` — ${RESOURCE_NAMES[b.resource]}, stock ${b.stock}t` : '';
    log.add(state.sol, `Charted ${b.name}${extra}.`);
  });
  checkAnomalies();

  state.solTime += dt;
  state.timeLeft -= dt;
  if (state.solTime >= SOL_SECONDS) {
    state.solTime -= SOL_SECONDS;
    state.sol += 1;
    log.add(state.sol, `Sol ${state.sol} begins.`);
  }
  if (state.ship.hull <= 0) {
    endSeason(false);
    return;
  }
  if (state.ship.credits >= GOAL_CREDITS) {
    endSeason(true);
    return;
  }
  if (state.timeLeft <= 0 || state.sol > SOL_COUNT) {
    endSeason(false);
    return;
  }

  camera.x += (state.ship.x - camera.x) * Math.min(1, dt * 3);
  camera.y += (state.ship.y - camera.y) * Math.min(1, dt * 3);
}

let last = performance.now();

function tick(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  step(dt);
  render(renderer, state);
  renderLog(log, logEl);
  if (state.shotStaged && typeof window.__shotReady === 'undefined') window.__shotReady = true;
  endFrame(input);
  requestAnimationFrame(tick);
}

function setup() {
  state.sector = buildSector(SEED);
  state.ship = createShip({ x: state.sector.stations[0].x + 120, y: state.sector.stations[0].y + 80 });
  state.scan = createScan();
  state.mode = 'title';
  state.sol = 1;
  state.solTime = 0;
  state.timeLeft = SOL_COUNT * SOL_SECONDS;
  try {
    state.best = Number(localStorage.getItem(BEST_KEY) || 0) || 0;
  } catch {
    state.best = 0;
  }
  log.add(1, 'Welcome to the Verge sector.');
  camera.x = state.sector.star.x;
  camera.y = state.sector.star.y;
  camera.zoom = 0.55;
  setStatus('Verge Prospector — press Enter to launch.');
  const params = shotParams();
  state.shotStaged = params.shot ? stageShot(state, params.shot) : false;
}

setup();
requestAnimationFrame(tick);
