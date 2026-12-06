// Verge Prospector — tuning constants for the survey game.
//
// One season is 12 sols. The pilot starts with 40 credits and has to bring
// home 500: scan worlds to chart them, land to harvest their stock, sell the
// cargo at a station, and mind fuel, hull and the clock.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const SEED = 7;

export const SOL_SECONDS = 45;
export const SOL_COUNT = 12;
export const GOAL_CREDITS = 500;
export const START_CREDITS = 40;

export const START_FUEL = 100;
export const MAX_FUEL = 100;
export const MAX_HULL = 100;
export const CARGO_CAP = 40;

export const THRUST_ACCEL = 150;
export const THRUST_FUEL_PER_SEC = 6;
export const MAX_SPEED = 280;

export const STAR_GRAVITY = 14000;
export const PLANET_GRAVITY = 3200;
export const GRAVITY_MAX_PULL = 60;

export const LAND_EDGE_DIST = 26;
export const LAND_MAX_SPEED = 60;

export const SCAN_RANGE = 950;
export const SCAN_SPEED = 430;
export const SCAN_COOLDOWN = 2.5;

export const FUEL_PRICE = 1.2;
export const REPAIR_PRICE = 0.8;
export const TRADE_RADIUS = 150;
export const ANOMALY_TRIGGER = 46;

export const BEST_KEY = 'verge-prospector-best';

// Credits paid per tonne of cargo when it is sold at a station.
export const RESOURCE_PRICES = {
  ore: 3,
  ice: 2,
  gas: 4,
  crystal: 9,
  biomass: 5,
  silica: 3,
};

export const RESOURCE_NAMES = {
  ore: 'Ore',
  ice: 'Ice',
  gas: 'Gas',
  crystal: 'Crystal',
  biomass: 'Biomass',
  silica: 'Silica',
};

// The nine worlds of the Verge sector, in orbit order out from the star.
// A world's stock is its richness times eight; richer worlds pay for the trip.
export const PLANET_TYPES = [
  { type: 'rock', resource: 'ore', color: '#b08968', dark: '#7a5c3e', minRich: 2, maxRich: 5, minR: 26, maxR: 38 },
  { type: 'ice', resource: 'ice', color: '#bfe8ff', dark: '#7fb8d8', minRich: 2, maxRich: 5, minR: 26, maxR: 40 },
  { type: 'desert', resource: 'silica', color: '#e0b96a', dark: '#a8823f', minRich: 2, maxRich: 4, minR: 28, maxR: 42 },
  { type: 'gas', resource: 'gas', color: '#d8a7e8', dark: '#9a6fb0', minRich: 3, maxRich: 6, minR: 52, maxR: 64 },
  { type: 'ocean', resource: 'ice', color: '#3f8fd2', dark: '#2563a0', minRich: 2, maxRich: 5, minR: 30, maxR: 44 },
  { type: 'volcanic', resource: 'ore', color: '#e05a3a', dark: '#8f2f1c', minRich: 3, maxRich: 6, minR: 26, maxR: 38 },
  { type: 'jungle', resource: 'biomass', color: '#58b368', dark: '#2f7a3e', minRich: 2, maxRich: 5, minR: 28, maxR: 42 },
  { type: 'barren', resource: 'ore', color: '#9a9a9a', dark: '#666666', minRich: 1, maxRich: 3, minR: 24, maxR: 34 },
  { type: 'crystal', resource: 'crystal', color: '#7ff0e0', dark: '#3aa895', minRich: 1, maxRich: 3, minR: 24, maxR: 36 },
];

export const PLANET_NAMES = [
  'Ferrum',
  'Glaciem',
  'Dunemere',
  'Zephyrus',
  'Thalassa',
  'Pyra',
  'Verdania',
  'Cinder',
  'Lumina',
];

// The two stations, placed by hand between the planet orbits.
export const STATION_DEFS = [
  { name: 'Haven Ring', x: -760, y: 340 },
  { name: 'Relay K-9', x: 1560, y: -920 },
];

export function resourcePrice(resource) {
  return RESOURCE_PRICES[resource] ?? 0;
}
