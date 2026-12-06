// Verge Prospector — the scan pulse.
//
// One press of E sends a cyan ring out from the skiff. Whatever the ring
// passes is charted: its name, its resource and its stock go into the log
// and onto the map. The pulse has a cooldown, so scanning is a choice, not
// a reflex.
import { SCAN_RANGE, SCAN_SPEED, SCAN_COOLDOWN } from './config.js';
import { dist } from './world.js';

export function createScan() {
  return { active: false, x: 0, y: 0, radius: 0, maxRadius: SCAN_RANGE, cooldown: 0 };
}

export function startScan(scan, ship) {
  if (scan.cooldown > 0 || scan.active) return false;
  scan.active = true;
  scan.x = ship.x;
  scan.y = ship.y;
  scan.radius = 0;
  scan.cooldown = SCAN_COOLDOWN;
  return true;
}

export function updateScan(scan, sector, dt, onReveal) {
  if (scan.cooldown > 0) scan.cooldown -= dt;
  if (!scan.active) return;
  scan.radius += SCAN_SPEED * dt;
  const bodies = [sector.star, ...sector.planets, ...sector.stations, ...sector.anomalies];
  for (const b of bodies) {
    if (b.charted) continue;
    if (dist(scan.x, scan.y, b.x, b.y) <= scan.radius + b.r) {
      b.charted = true;
      if (onReveal) onReveal(b);
    }
  }
  if (scan.radius >= scan.maxRadius) scan.active = false;
}
