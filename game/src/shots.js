// Verge Prospector — staged screenshots.
//
// With ?shot=title|orbit|scan|harvest in the URL, the game sets up one
// deterministic scene and reports window.__shotReady once it has rendered.
// In normal play (no ?shot=) the flag is never touched, so it stays
// undefined. The seed comes from ?seed= and defaults to 7.
import { startScan } from './scan.js';
import { harvest } from './ship.js';

export function shotParams() {
  const q = new URLSearchParams(window.location.search);
  return { shot: q.get('shot'), seed: Number(q.get('seed') || 7) };
}

export function stageShot(state, shotName) {
  const { sector, ship, scan, camera } = state;
  if (shotName === 'title') {
    state.mode = 'title';
    camera.x = sector.star.x;
    camera.y = sector.star.y;
    camera.zoom = 0.55;
    return true;
  }
  if (shotName === 'orbit') {
    const target = sector.planets[2];
    state.mode = 'playing';
    ship.x = target.x - 260;
    ship.y = target.y - 180;
    ship.vx = 40;
    ship.vy = 12;
    camera.x = ship.x;
    camera.y = ship.y;
    camera.zoom = 0.8;
    target.charted = true;
    return true;
  }

  if (shotName === 'scan') {
    const target = sector.planets[1];
    state.mode = 'playing';
    ship.x = target.x - 200;
    ship.y = target.y + 120;
    ship.vx = 0;
    ship.vy = 0;
    camera.x = ship.x;
    camera.y = ship.y;
    camera.zoom = 0.8;
    startScan(scan, ship);
    scan.radius = 380;
    sector.planets[0].charted = true;
    return true;
  }
  if (shotName === 'harvest') {
    const target = sector.planets[1];
    state.mode = 'playing';
    ship.x = target.x;
    ship.y = target.y - (target.r + 8);
    ship.vx = 0;
    ship.vy = 0;
    ship.landed = target;
    harvest(ship, target);
    camera.x = ship.x;
    camera.y = ship.y;
    camera.zoom = 1.1;
    target.charted = true;
    return true;
  }
  return false;
}
