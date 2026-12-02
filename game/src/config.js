// Bloom Garden tuning: every number, colour and layout constant in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule depends on the screen size. The simulation runs on a fixed
// 1/60 s step and a seeded RNG: the same seed always grows the same garden.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const DEFAULT_SEED = 20261201;

export const DAYS_PER_SEASON = 10;
export const SEASONS = [
  { id: 'spring', name: 'Spring', color: '#7ec850', light: '#cdeeb0' },
  { id: 'summer', name: 'Summer', color: '#f2b234', light: '#ffe9a8' },
  { id: 'autumn', name: 'Autumn', color: '#e07b39', light: '#ffd2a8' },
  { id: 'winter', name: 'Winter', color: '#7fb3d5', light: '#d6eaf8' },
];

export const BEDS = 4;
export const PLOTS_PER_BED = 6;
export const PLOT = 118;
export const PLOT_GAP = 10;
export const BED_X = 24;
export const BED_Y = 84;
export const BED_GAP = 12;
export const BED_HEIGHT = 130;
export const SIDEBAR_X = 806;
export const SIDEBAR_W = 450;

export const START_COINS = 24;
export const GOAL_COINS = 500;
export const CAN_MAX = 10;
export const CAN_MAX_BIG = 20;
export const WATER_PER_USE = 45;
export const WELL_REFILL = true;

export const WEATHER = {
  sunny: { name: 'Sunny', evap: 25, chance: 0.55 },
  cloudy: { name: 'Cloudy', evap: 15, chance: 0.25 },
  rain: { name: 'Rain', evap: -50, chance: 0.20 },
};

// Crop catalogue: days is how many watered in-season days it takes to mature.
export const CROPS = {
  carrot: { name: 'Carrot', days: 3, seedPrice: 1, sellPrice: 3, seasons: ['spring', 'summer', 'autumn', 'winter'], fruit: '#e67e22', leaf: '#27ae60' },
  lettuce: { name: 'Lettuce', days: 3, seedPrice: 1, sellPrice: 3, seasons: ['spring', 'autumn'], fruit: '#7ec850', leaf: '#4e9b2f' },
  strawberry: { name: 'Strawberry', days: 5, seedPrice: 3, sellPrice: 7, seasons: ['spring'], fruit: '#e63946', leaf: '#2e9e4f' },
  tomato: { name: 'Tomato', days: 4, seedPrice: 2, sellPrice: 5, seasons: ['summer'], fruit: '#e74c3c', leaf: '#2e9e4f' },
  sunflower: { name: 'Sunflower', days: 4, seedPrice: 2, sellPrice: 6, seasons: ['summer'], fruit: '#f2c94c', leaf: '#3d8b40' },
  pumpkin: { name: 'Pumpkin', days: 6, seedPrice: 4, sellPrice: 10, seasons: ['autumn'], fruit: '#e07b39', leaf: '#3d8b40' },
};
export const CROP_ORDER = ['carrot', 'lettuce', 'strawberry', 'tomato', 'sunflower', 'pumpkin'];

export const UPGRADES = {
  fertilizer: { name: 'Fertilizer ×3', desc: 'Feed a crop: it grows 1.5× faster', price: 15, repeatable: true },
  bigcan: { name: 'Big Watering Can', desc: 'Can holds 20 waterings instead of 10', price: 25, repeatable: false },
  scarecrow: { name: 'Scarecrow', desc: 'No more aphids eating your crops', price: 30, repeatable: false },
  sprinkler: { name: 'Sprinkler', desc: 'Every plot is watered at dawn', price: 35, repeatable: false },
};

export const PEST_CHANCE_PER_DAY = 0.3;
export const PEST_GROWTH_BLOCK = true;

export const PALETTE = {
  sky: '#bfe3f0',
  grass: '#8fce6e',
  grassDark: '#79bd58',
  soil: '#7a5230',
  soilWet: '#5d3d22',
  soilDry: '#8a6a45',
  bedEdge: '#5d3d22',
  panel: '#fff8e7',
  panelEdge: '#d9c9a3',
  ink: '#2e2a1e',
  muted: '#7a6f57',
  accent: '#e07b39',
  coin: '#f2c94c',
  water: '#4aa8dd',
  white: '#ffffff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'bloom-garden.best';
