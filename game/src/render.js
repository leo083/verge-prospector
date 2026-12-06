// Verge Prospector — canvas rendering.
//
// Everything is drawn in screen space: world coordinates go through
// toScreen with the camera, so follow and zoom live in exactly one place.
// The background starfield is fixed to the screen with a slight parallax;
// the sector itself is drawn in world space. Charted bodies get names and
// stock; uncharted ones show a dim "?" until a scan pulse finds them.
import {
  CANVAS_W,
  CANVAS_H,
  GOAL_CREDITS,
  SOL_COUNT,
  MAX_FUEL,
  MAX_HULL,
  CARGO_CAP,
  RESOURCE_NAMES,
} from './config.js';

export function createCamera() {
  return { x: 0, y: 0, zoom: 1 };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // A fixed backdrop, generated once from a throwaway LCG so it is identical
  // on every load.
  let s = 1234567;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const stars = [];
  for (let i = 0; i < 220; i++) {
    stars.push({ x: rnd() * CANVAS_W, y: rnd() * CANVAS_H, r: rnd() * 1.4 + 0.3, a: 0.3 + rnd() * 0.7 });
  }
  const nebulae = [
    { x: 200, y: 140, r: 260, c: 'rgba(80,60,160,0.20)' },
    { x: 1050, y: 560, r: 300, c: 'rgba(30,110,140,0.16)' },
    { x: 700, y: 90, r: 200, c: 'rgba(160,60,90,0.12)' },
  ];
  return { canvas, ctx, stars, nebulae };
}

function toScreen(camera, wx, wy) {
  return {
    x: (wx - camera.x) * camera.zoom + CANVAS_W / 2,
    y: (wy - camera.y) * camera.zoom + CANVAS_H / 2,
  };
}

function drawLabel(ctx, p, text, dy, color) {
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, p.x, p.y + dy);
}

function drawBackground(renderer, camera) {
  const { ctx, stars, nebulae } = renderer;
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, '#050914');
  g.addColorStop(1, '#0a0f24');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  for (const n of nebulae) {
    const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    rg.addColorStop(0, n.c);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }
  const px = -camera.x * 0.02 * camera.zoom;
  const py = -camera.y * 0.02 * camera.zoom;
  for (const st of stars) {
    const x = (((st.x + px) % CANVAS_W) + CANVAS_W) % CANVAS_W;
    const y = (((st.y + py) % CANVAS_H) + CANVAS_H) % CANVAS_H;
    ctx.globalAlpha = st.a;
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath();
    ctx.arc(x, y, st.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStar(renderer, sector, camera) {
  const { ctx } = renderer;
  const p = toScreen(camera, sector.star.x, sector.star.y);
  const r = sector.star.r * camera.zoom;
  const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.2);
  glow.addColorStop(0, 'rgba(255,214,110,0.55)');
  glow.addColorStop(0.5, 'rgba(255,170,60,0.18)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd66e';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  if (sector.star.charted) drawLabel(ctx, p, 'Verge Prime', r + 16, '#ffd66e');
}

function planetMarks(ctx, p, r, planet) {
  // Surface detail, placed from the planet's own orbit angle so it is
  // stable from frame to frame.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = planet.dark;
  if (planet.type === 'gas') {
    ctx.globalAlpha = 0.55;
    ctx.fillRect(p.x - r, p.y - r * 0.45, r * 2, r * 0.28);
    ctx.fillRect(p.x - r, p.y + r * 0.1, r * 2, r * 0.2);
    ctx.fillRect(p.x - r, p.y + r * 0.55, r * 2, r * 0.16);
    ctx.globalAlpha = 1;
  } else if (planet.type === 'rock' || planet.type === 'barren') {
    for (let i = 0; i < 4; i++) {
      const a = planet.angle + i * 1.7;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * r * 0.45, p.y + Math.sin(a) * r * 0.4, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (planet.type === 'ice') {
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - r * 0.72, r * 0.7, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (planet.type === 'ocean') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.55, 0.4, 2.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.8, 3.4, 4.6);
    ctx.stroke();
  } else if (planet.type === 'volcanic') {
    ctx.fillStyle = '#ffb347';
    for (let i = 0; i < 3; i++) {
      const a = planet.angle + i * 2.1;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * r * 0.5, p.y + Math.sin(a) * r * 0.5, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (planet.type === 'jungle') {
    ctx.fillStyle = planet.dark;
    ctx.globalAlpha = 0.7;
    for (let i = 0; i < 3; i++) {
      const a = planet.angle + i * 2.4;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * r * 0.5, p.y + Math.sin(a) * r * 0.45, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (planet.type === 'desert') {
    ctx.strokeStyle = planet.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y + r * 0.4, r * 0.9, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y + r * 0.7, r * 0.7, Math.PI * 1.2, Math.PI * 1.8);
    ctx.stroke();
  } else if (planet.type === 'crystal') {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const a = planet.angle + i * 2.0;
      const x1 = p.x + Math.cos(a) * r * 0.2;
      const y1 = p.y + Math.sin(a) * r * 0.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + Math.cos(a + 0.6) * r * 0.7, y1 + Math.sin(a + 0.6) * r * 0.7);
      ctx.stroke();
    }
  }
  // A soft highlight, top-left, on every world.
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.ellipse(p.x - r * 0.3, p.y - r * 0.42, r * 0.55, r * 0.3, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlanet(renderer, planet, camera) {
  const { ctx } = renderer;
  const p = toScreen(camera, planet.x, planet.y);
  const r = planet.r * camera.zoom;
  if (p.x < -r - 80 || p.x > CANVAS_W + r + 80 || p.y < -r - 80 || p.y > CANVAS_H + r + 80) return;
  ctx.fillStyle = planet.charted ? planet.color : '#3a4358';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  if (planet.charted) {
    planetMarks(ctx, p, r, planet);
    drawLabel(ctx, p, planet.name, r + 16, '#dfe8ff');
    const stockText = `${RESOURCE_NAMES[planet.resource]} ${planet.stock}t`;
    drawLabel(ctx, p, stockText, r + 32, planet.stock > 0 ? '#8fe3a0' : '#8a94a8');
  } else {
    drawLabel(ctx, p, '?', r + 16, '#7c8aa8');
  }
}

function drawStation(renderer, station, camera) {
  const { ctx } = renderer;
  const p = toScreen(camera, station.x, station.y);
  const r = station.r * camera.zoom;
  ctx.strokeStyle = '#cfd8ea';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#8b98b4';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#cfd8ea';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(a) * r * 0.45, p.y + Math.sin(a) * r * 0.45);
    ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
    ctx.stroke();
  }
  if (station.charted) drawLabel(ctx, p, station.name, r + 16, '#cfd8ea');
  else drawLabel(ctx, p, '?', r + 16, '#7c8aa8');
}

function drawAsteroids(renderer, sector, camera) {
  const { ctx } = renderer;
  ctx.fillStyle = '#6d7688';
  for (const a of sector.asteroids) {
    const p = toScreen(camera, a.x, a.y);
    if (p.x < -10 || p.x > CANVAS_W + 10 || p.y < -10 || p.y > CANVAS_H + 10) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1, a.r * camera.zoom), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAnomalies(renderer, sector, camera) {
  const { ctx } = renderer;
  for (const a of sector.anomalies) {
    if (!a.active) continue;
    const p = toScreen(camera, a.x, a.y);
    const r = a.r * camera.zoom;
    if (a.sub === 'derelict') {
      ctx.fillStyle = '#7d8598';
      ctx.fillRect(p.x - r, p.y - r * 0.5, r * 2, r);
      ctx.fillStyle = '#565e70';
      ctx.fillRect(p.x - r * 0.6, p.y - r * 0.5, r * 0.3, r);
      ctx.fillStyle = '#ffd66e';
      ctx.fillRect(p.x + r * 0.2, p.y - r * 0.25, r * 0.14, r * 0.14);
      ctx.fillRect(p.x + r * 0.5, p.y - r * 0.25, r * 0.14, r * 0.14);
    } else if (a.sub === 'monolith') {
      ctx.fillStyle = '#0c0c14';
      ctx.strokeStyle = 'rgba(178,102,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.rect(p.x - r * 0.45, p.y - r, r * 0.9, r * 2);
      ctx.fill();
      ctx.stroke();
    } else if (a.sub === 'comet') {
      ctx.strokeStyle = 'rgba(160,230,255,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - a.vx * 2.4 * camera.zoom, p.y - a.vy * 2.4 * camera.zoom);
      ctx.stroke();
      ctx.fillStyle = '#d8f6ff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (a.charted) drawLabel(ctx, p, a.name, r + 16, '#c9a7ff');
    else drawLabel(ctx, p, '?', r + 16, '#7c8aa8');
  }
}

function drawScan(renderer, scan, camera) {
  if (!scan.active) return;
  const { ctx } = renderer;
  const p = toScreen(camera, scan.x, scan.y);
  const r = scan.radius * camera.zoom;
  const fade = 0.15 + 0.75 * (1 - scan.radius / scan.maxRadius);
  ctx.strokeStyle = `rgba(80,220,255,${fade})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(80,220,255,${fade * 0.45})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.6, 0, Math.PI * 2);
  ctx.stroke();
}

function drawShip(renderer, ship, camera, thrusting) {
  const { ctx } = renderer;
  const p = toScreen(camera, ship.x, ship.y);
  const s = 11 * camera.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);
  if (thrusting) {
    const flick = 0.7 + 0.3 * Math.sin(performance.now() / 40);
    ctx.fillStyle = 'rgba(255,150,50,0.9)';
    ctx.beginPath();
    ctx.moveTo(-s * 0.7, -s * 0.45);
    ctx.lineTo(-s * (1.5 + 0.5 * flick), 0);
    ctx.lineTo(-s * 0.7, s * 0.45);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8f2ff';
  ctx.strokeStyle = '#6fd7ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(s, 0);
  ctx.lineTo(-s * 0.8, -s * 0.62);
  ctx.lineTo(-s * 0.4, 0);
  ctx.lineTo(-s * 0.8, s * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  if (ship.landed) {
    ctx.strokeStyle = 'rgba(111,215,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 18 * camera.zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawNavTarget(renderer, ship, target, camera) {
  if (!target) return;
  const { ctx } = renderer;
  const a = toScreen(camera, ship.x, ship.y);
  const b = toScreen(camera, target.x, target.y);
  ctx.strokeStyle = 'rgba(255,215,94,0.65)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = '#ffd75e';
  ctx.lineWidth = 2;
  ctx.strokeRect(-7, -7, 14, 14);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(4,10,24,0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(90,120,170,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

function bar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
}

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawHud(renderer, state) {
  const { ctx } = renderer;
  const { ship, sol, timeLeft } = state;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  let x = 10;
  const y = 10;
  const h = 44;

  panel(ctx, x, y, 190, h);
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('FUEL', x + 10, y + 16);
  bar(ctx, x + 10, y + 24, 110, 8, ship.fuel / MAX_FUEL, ship.fuel < 20 ? '#e05a3a' : '#6fd7ff');
  ctx.fillStyle = '#dfe8ff';
  ctx.fillText(String(Math.round(ship.fuel)), x + 130, y + 33);
  if (ship.fuel < 20) {
    ctx.fillStyle = '#ff7a5c';
    ctx.fillText('LOW FUEL', x + 10, y + 58);
  }
  x += 200;

  panel(ctx, x, y, 170, h);
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('CREDITS', x + 10, y + 16);
  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`${Math.floor(ship.credits)} / ${GOAL_CREDITS}`, x + 10, y + 35);
  ctx.font = '12px system-ui, sans-serif';
  x += 180;

  panel(ctx, x, y, 210, h);
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('CARGO', x + 10, y + 16);
  const held = Object.entries(ship.cargo).map(([res, amt]) => `${RESOURCE_NAMES[res]} ${amt}t`).join(' · ') || 'empty';
  ctx.fillStyle = '#dfe8ff';
  ctx.fillText(`${ship.cargoUsed}/${CARGO_CAP}t  ${held}`, x + 10, y + 35);
  x += 220;

  panel(ctx, x, y, 170, h);
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('HULL', x + 10, y + 16);
  bar(ctx, x + 10, y + 24, 110, 8, ship.hull / MAX_HULL, ship.hull < 30 ? '#e05a3a' : '#8fe3a0');
  ctx.fillStyle = '#dfe8ff';
  ctx.fillText(String(Math.round(ship.hull)), x + 130, y + 33);
  if (ship.hull < 30) {
    ctx.fillStyle = '#ff7a5c';
    ctx.fillText('HULL CRITICAL', x + 10, y + 58);
  }

  panel(ctx, CANVAS_W - 230, y, 220, h);
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText(`SOL ${Math.min(sol, SOL_COUNT)} / ${SOL_COUNT}`, CANVAS_W - 220, y + 16);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`TIME ${formatTime(timeLeft)}`, CANVAS_W - 220, y + 35);
  ctx.font = '12px system-ui, sans-serif';

  if (state.mode === 'playing') {
    ctx.fillStyle = '#5f7398';
    ctx.fillText('WASD thrust · E scan · F land / lift off · T trade · click a world for a nav target · wheel zoom · P pause · M mute · R restart', 10, CANVAS_H - 10);
    if (ship.landed) {
      ctx.fillStyle = '#6fd7ff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(`LANDED on ${ship.landed.name} — press F to lift off`, CANVAS_W / 2, CANVAS_H - 34);
      ctx.textAlign = 'left';
      ctx.font = '12px system-ui, sans-serif';
    }
  }
}

function drawMinimap(renderer, state) {
  const { ctx } = renderer;
  const { sector, ship, camera } = state;
  const mw = 190;
  const mh = 130;
  const mx = CANVAS_W - mw - 10;
  const my = CANVAS_H - mh - 10;
  const scale = (v) => ((v + 2600) / 5200) * mw;
  panel(ctx, mx, my, mw, mh);
  const dot = (wx, wy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(mx + scale(wx), my + scale(wy), r, 0, Math.PI * 2);
    ctx.fill();
  };
  dot(sector.star.x, sector.star.y, '#ffd66e', 3);
  for (const p of sector.planets) dot(p.x, p.y, p.charted ? p.color : '#5a6480', 2.5);
  for (const st of sector.stations) {
    ctx.fillStyle = '#cfd8ea';
    ctx.fillRect(mx + scale(st.x) - 2, my + scale(st.y) - 2, 4, 4);
  }
  for (const a of sector.anomalies) {
    if (a.active) dot(a.x, a.y, '#c9a7ff', 2.5);
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx + scale(ship.x), my + scale(ship.y), 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(
    mx + scale(camera.x - CANVAS_W / 2 / camera.zoom),
    my + scale(camera.y - CANVAS_H / 2 / camera.zoom),
    (CANVAS_W / camera.zoom / 5200) * mw,
    (CANVAS_H / camera.zoom / 5200) * mh,
  );
}

function drawTitle(renderer, state) {
  const { ctx } = renderer;
  ctx.fillStyle = 'rgba(3,6,16,0.78)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 62px system-ui, sans-serif';
  ctx.fillText('VERGE PROSPECTOR', CANVAS_W / 2, 210);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Survey the Verge. Bring home 500 credits in 12 sols.', CANVAS_W / 2, 258);
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(CANVAS_W / 2 - 180, 288);
  ctx.lineTo(CANVAS_W / 2 + 180, 288);
  ctx.stroke();
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '15px system-ui, sans-serif';
  const lines = [
    'WASD / arrows — thrust (fuel burns, drifting is free)',
    'E — scan pulse to chart worlds, resources and anomalies',
    'F — land to harvest, T — trade at a station',
    'Click a world to set a nav target, wheel to zoom',
  ];
  lines.forEach((line, i) => ctx.fillText(line, CANVAS_W / 2, 330 + i * 26));
  const blink = 0.6 + 0.4 * Math.sin(performance.now() / 300);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO LAUNCH', CANVAS_W / 2, 520);
  ctx.globalAlpha = 1;
  if (state.best > 0) {
    ctx.fillStyle = '#9fb4d8';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`Best season: ${state.best} credits`, CANVAS_W / 2, 560);
  }
  ctx.textAlign = 'left';
}

function drawPaused(renderer) {
  const { ctx } = renderer;
  ctx.fillStyle = 'rgba(3,6,16,0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#dfe8ff';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('PAUSED', CANVAS_W / 2, 340);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('Press P to resume · R to restart', CANVAS_W / 2, 380);
  ctx.textAlign = 'left';
}

function drawEnded(renderer, state) {
  const { ctx } = renderer;
  ctx.fillStyle = 'rgba(3,6,16,0.8)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.reached ? '#f2c14e' : '#dfe8ff';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText(state.reached ? 'GOAL REACHED' : 'SEASON COMPLETE', CANVAS_W / 2, 300);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Credits: ${Math.floor(state.ship.credits)} / ${GOAL_CREDITS}`, CANVAS_W / 2, 350);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Best season: ${state.best} credits`, CANVAS_W / 2, 386);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Press R for a new season', CANVAS_W / 2, 440);
  ctx.textAlign = 'left';
}

export function render(renderer, state) {
  const { sector, ship, scan, camera, mode } = state;
  drawBackground(renderer, camera);
  drawStar(renderer, sector, camera);
  for (const planet of sector.planets) drawPlanet(renderer, planet, camera);
  for (const station of sector.stations) drawStation(renderer, station, camera);
  drawAsteroids(renderer, sector, camera);
  drawAnomalies(renderer, sector, camera);
  drawScan(renderer, scan, camera);
  drawNavTarget(renderer, ship, state.navTarget, camera);
  drawShip(renderer, ship, camera, state.thrusting);
  drawHud(renderer, state);
  if (mode !== 'title') drawMinimap(renderer, state);
  if (mode === 'title') drawTitle(renderer, state);
  if (mode === 'paused') drawPaused(renderer);
  if (mode === 'ended') drawEnded(renderer, state);
}
