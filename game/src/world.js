// Verge Prospector — the sector.
//
// One star at the origin, nine worlds on fixed orbits, two stations, a
// seventy-rock belt, and three anomalies. Planets do not move along their
// orbits; only the comet drifts and the belt rocks creep around the star.
// Everything is placed by the seeded generator, so seed 7 always builds the
// same sector.
import { createRng } from './random.js';
import { PLANET_TYPES, PLANET_NAMES, STATION_DEFS, SEED } from './config.js';

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function buildSector(seed = SEED) {
  const rng = createRng(seed);
  const star = { kind: 'star', name: 'Verge Prime', x: 0, y: 0, r: 120, charted: false };

  const planets = PLANET_TYPES.map((def, i) => {
    const orbitR = 420 + i * 250 + rng.range(-40, 40);
    const angle = (i / PLANET_TYPES.length) * Math.PI * 2 + rng.range(-0.25, 0.25);
    const richness = rng.int(def.minRich, def.maxRich);
    const r = rng.int(def.minR, def.maxR);
    return {
      kind: 'planet',
      id: `planet-${i}`,
      name: PLANET_NAMES[i],
      type: def.type,
      resource: def.resource,
      color: def.color,
      dark: def.dark,
      x: Math.cos(angle) * orbitR,
      y: Math.sin(angle) * orbitR,
      orbitR,
      angle,
      r,
      richness,
      stock: richness * 8,
      charted: false,
    };
  });

  const stations = STATION_DEFS.map((s, i) => ({
    kind: 'station',
    id: `station-${i}`,
    name: s.name,
    x: s.x,
    y: s.y,
    r: 34,
    charted: false,
  }));

  const asteroids = [];
  for (let i = 0; i < 70; i++) {
    const orbitR = rng.range(1850, 2250);
    const angle = rng.range(0, Math.PI * 2);
    asteroids.push({
      kind: 'asteroid',
      id: `rock-${i}`,
      x: Math.cos(angle) * orbitR,
      y: Math.sin(angle) * orbitR,
      orbitR,
      angle,
      r: rng.range(3, 7),
      speed: rng.range(0.008, 0.02) * (rng.chance(0.5) ? 1 : -1),
    });
  }

  const anomalies = [
    { kind: 'anomaly', sub: 'derelict', name: 'Derelict Freighter', x: -1250, y: -620, r: 26, active: true, charted: false },
    { kind: 'anomaly', sub: 'monolith', name: 'Alien Monolith', x: 2050, y: 480, r: 22, active: true, charted: false },
    { kind: 'anomaly', sub: 'comet', name: 'Comet Halcyon', x: 900, y: 1500, r: 18, active: true, charted: false, vx: -14, vy: -9 },
  ];

  return { star, planets, stations, asteroids, anomalies, seed };
}

// The belt creeps around the star and the comet drifts across the sector;
// when it leaves the charted area it comes back to where it started.
export function updateWorld(sector, dt) {
  for (const a of sector.asteroids) {
    a.angle += a.speed * dt;
    a.x = Math.cos(a.angle) * a.orbitR;
    a.y = Math.sin(a.angle) * a.orbitR;
  }
  const comet = sector.anomalies.find((a) => a.sub === 'comet');
  if (comet && comet.active) {
    comet.x += comet.vx * dt;
    comet.y += comet.vy * dt;
    if (comet.x < -2600 || comet.x > 2600 || comet.y < -2600 || comet.y > 2600) {
      comet.x = 900;
      comet.y = 1500;
    }
  }
}

export function allBodies(sector) {
  return [sector.star, ...sector.planets, ...sector.stations, ...sector.anomalies];
}

// The closest body of one of the given kinds, with its edge distance:
// negative means the point is inside the body.
export function nearestBody(sector, x, y, kinds) {
  let best = null;
  let bestEdge = Infinity;
  for (const b of allBodies(sector)) {
    if (kinds && !kinds.includes(b.kind)) continue;
    const edge = dist(x, y, b.x, b.y) - b.r;
    if (edge < bestEdge) {
      bestEdge = edge;
      best = b;
    }
  }
  return { body: best, edge: bestEdge };
}
