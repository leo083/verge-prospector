// Verge Prospector — the survey skiff Kestrel.
//
// Thrust burns fuel; drifting is free. The star and the planets pull gently,
// so a route is a decision: burn to get there fast, or drift and save fuel
// for the way home. Hitting a solid body hurts in proportion to how fast
// the pilot was going into it.
import {
  THRUST_ACCEL,
  THRUST_FUEL_PER_SEC,
  MAX_SPEED,
  MAX_FUEL,
  MAX_HULL,
  CARGO_CAP,
  START_CREDITS,
  START_FUEL,
  FUEL_PRICE,
  REPAIR_PRICE,
  RESOURCE_PRICES,
  STAR_GRAVITY,
  PLANET_GRAVITY,
  GRAVITY_MAX_PULL,
  LAND_EDGE_DIST,
  LAND_MAX_SPEED,
} from './config.js';
import { dist } from './world.js';

export function createShip(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: START_FUEL,
    hull: MAX_HULL,
    credits: START_CREDITS,
    cargo: {},
    cargoUsed: 0,
    landed: null,
  };
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

export function edgeDistance(ship, body) {
  return dist(ship.x, ship.y, body.x, body.y) - body.r;
}

export function applyThrust(ship, dx, dy, dt) {
  if (ship.fuel <= 0 || ship.landed) return false;
  const len = Math.hypot(dx, dy);
  if (len === 0) return false;
  const nx = dx / len;
  const ny = dy / len;
  ship.vx += nx * THRUST_ACCEL * dt;
  ship.vy += ny * THRUST_ACCEL * dt;
  ship.fuel = Math.max(0, ship.fuel - THRUST_FUEL_PER_SEC * dt);
  ship.angle = Math.atan2(ny, nx);
  return true;
}

function pullToward(ship, bx, by, g, dt) {
  const dx = bx - ship.x;
  const dy = by - ship.y;
  const d = Math.hypot(dx, dy) || 1;
  let a = g / (d * d);
  if (a > GRAVITY_MAX_PULL) a = GRAVITY_MAX_PULL;
  ship.vx += (dx / d) * a * dt;
  ship.vy += (dy / d) * a * dt;
}

export function applyGravity(ship, sector, dt) {
  if (ship.landed) return;
  pullToward(ship, sector.star.x, sector.star.y, STAR_GRAVITY, dt);
  for (const p of sector.planets) pullToward(ship, p.x, p.y, PLANET_GRAVITY, dt);
}

export function clampSpeed(ship) {
  const s = shipSpeed(ship);
  if (s > MAX_SPEED) {
    ship.vx *= MAX_SPEED / s;
    ship.vy *= MAX_SPEED / s;
  }
}

// A pure function of impact speed: gentle bumps are free, hard ones cost hull.
export function bumpDamage(speed) {
  if (speed < 40) return 0;
  return Math.min(40, Math.round((speed - 40) / 10));
}

export function updateShip(ship, sector, dt) {
  if (ship.landed) return 0;
  applyGravity(ship, sector, dt);
  clampSpeed(ship);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  let damage = 0;
  const solids = [sector.star, ...sector.planets, ...sector.stations];
  for (const b of solids) {
    const d = dist(ship.x, ship.y, b.x, b.y);
    const minD = b.r + 6;
    if (d < minD) {
      const nx = (ship.x - b.x) / (d || 1);
      const ny = (ship.y - b.y) / (d || 1);
      ship.x = b.x + nx * minD;
      ship.y = b.y + ny * minD;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= into * nx;
        ship.vy -= into * ny;
        damage += bumpDamage(-into);
      }
    }
  }
  // Belt rocks only nudge the skiff aside; they never wreck it.
  for (const a of sector.asteroids) {
    const d = dist(ship.x, ship.y, a.x, a.y);
    if (d < a.r + 6) {
      const nx = (ship.x - a.x) / (d || 1);
      const ny = (ship.y - a.y) / (d || 1);
      ship.x = a.x + nx * (a.r + 6);
      ship.y = a.y + ny * (a.r + 6);
    }
  }
  if (damage > 0) ship.hull = Math.max(0, ship.hull - damage);
  return damage;
}

// Landing needs a slow approach to a world that still has stock.
export function canLand(ship, body) {
  if (!body || body.kind !== 'planet') return false;
  if (body.stock <= 0) return false;
  return edgeDistance(ship, body) < LAND_EDGE_DIST && shipSpeed(ship) < LAND_MAX_SPEED;
}

export function landShip(ship, body) {
  ship.landed = body;
  ship.vx = 0;
  ship.vy = 0;
}

export function liftOff(ship) {
  ship.landed = null;
}

// Scoop up to the free cargo room from a landed world. Returns tonnes taken.
export function harvest(ship, body) {
  const room = CARGO_CAP - ship.cargoUsed;
  if (room <= 0) return 0;
  const amount = Math.min(body.stock, room);
  ship.cargo[body.resource] = (ship.cargo[body.resource] || 0) + amount;
  ship.cargoUsed += amount;
  body.stock -= amount;
  return amount;
}

export function cargoValue(ship) {
  let value = 0;
  for (const [res, amount] of Object.entries(ship.cargo)) {
    value += amount * (RESOURCE_PRICES[res] || 0);
  }
  return value;
}

// One trade at a station: sell everything, then refuel and repair as far as
// the credits stretch. Returns what happened, for the log.
export function tradeAtStation(ship) {
  const sold = cargoValue(ship);
  const soldT = ship.cargoUsed;
  ship.credits += sold;
  ship.cargo = {};
  ship.cargoUsed = 0;

  let fuelBought = 0;
  let fuelCost = 0;
  const needFuel = MAX_FUEL - ship.fuel;
  if (needFuel > 0) {
    const afford = Math.floor(ship.credits / FUEL_PRICE);
    fuelBought = Math.min(needFuel, afford);
    fuelCost = Math.round(fuelBought * FUEL_PRICE * 100) / 100;
    ship.fuel += fuelBought;
    ship.credits = Math.round((ship.credits - fuelCost) * 100) / 100;
  }

  let repaired = 0;
  let repairCost = 0;
  const missing = MAX_HULL - ship.hull;
  if (missing > 0) {
    const afford = Math.floor(ship.credits / REPAIR_PRICE);
    repaired = Math.min(missing, afford);
    repairCost = Math.round(repaired * REPAIR_PRICE * 100) / 100;
    ship.hull += repaired;
    ship.credits = Math.round((ship.credits - repairCost) * 100) / 100;
  }
  return { sold, soldT, fuelBought, fuelCost, repaired, repairCost };
}
