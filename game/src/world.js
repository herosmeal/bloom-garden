// Bloom Garden world: pure simulation, no DOM. Plots hold one crop each; a day ends
// when the player presses End Day, and growth, weather, water loss and pests are all
// resolved then, from the seeded RNG. The fixed 1/60 s step only moves animation
// (butterflies, sparkles), never the rules, so the game is fully deterministic.
import {
  BEDS, PLOTS_PER_BED, CROPS, CROP_ORDER, DAYS_PER_SEASON, SEASONS, WEATHER,
  START_COINS, GOAL_COINS, CAN_MAX, CAN_MAX_BIG, WATER_PER_USE,
  PEST_CHANCE_PER_DAY, UPGRADES,
} from './config.js';
import { createRandom, pickWeighted } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_DAY = 1;
export const EVENT_YEAR_OVER = 2;

export const TOTAL_DAYS = DAYS_PER_SEASON * SEASONS.length;

export function seasonOf(day) {
  return SEASONS[Math.floor((day - 1) / DAYS_PER_SEASON) % SEASONS.length];
}
export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}
export function cropSeasonFactor(cropId, seasonId) {
  const crop = CROPS[cropId];
  if (crop.seasons.includes(seasonId)) return 1;
  return 0.5;
}
/** Growth stage 0..3: sprout, growing, budding, mature. */
export function growthStage(growth) {
  if (growth >= 100) return 3;
  if (growth >= 60) return 2;
  if (growth >= 25) return 1;
  return 0;
}

function emptyPlot() {
  return { crop: null, growth: 0, water: 0, pest: false, fertilized: false };
}

export function createWorld(random) {
  const state = {
    day: 1,
    coins: START_COINS,
    earned: 0,
    seeds: { carrot: 4, lettuce: 2, strawberry: 2, tomato: 2, sunflower: 2, pumpkin: 0 },
    harvest: { carrot: 0, lettuce: 0, strawberry: 0, tomato: 0, sunflower: 0, pumpkin: 0 },
    plots: [],
    can: CAN_MAX,
    canMax: CAN_MAX,
    fertilizer: 0,
    upgrades: { bigcan: false, scarecrow: false, sprinkler: false },
    weather: 'sunny',
    message: 'Welcome to Bloom Garden! Plant a seed to begin.',
    over: false,
    tick: 0,
    stats: { planted: 0, watered: 0, harvested: 0, sold: 0, earned: 0, pestsSquashed: 0 },
    butterflies: [],
  };
  for (let i = 0; i < BEDS * PLOTS_PER_BED; i += 1) state.plots.push(emptyPlot());
  for (let i = 0; i < 3; i += 1) {
    state.butterflies.push({ x: random() * 760 + 40, y: random() * 420 + 120, phase: random() * 6.28, speed: 0.3 + random() * 0.4, color: ['#f2c94c', '#ffffff', '#e89ec2'][i] });
  }

  function rollWeather() {
    const table = {};
    for (const key of Object.keys(WEATHER)) table[key] = WEATHER[key].chance;
    return pickWeighted(random, table);
  }

  function reset() {
    state.day = 1;
    state.coins = START_COINS;
    state.earned = 0;
    state.seeds = { carrot: 4, lettuce: 2, strawberry: 2, tomato: 2, sunflower: 2, pumpkin: 0 };
    state.harvest = { carrot: 0, lettuce: 0, strawberry: 0, tomato: 0, sunflower: 0, pumpkin: 0 };
    state.plots = [];
    for (let i = 0; i < BEDS * PLOTS_PER_BED; i += 1) state.plots.push(emptyPlot());
    state.can = CAN_MAX;
    state.canMax = CAN_MAX;
    state.fertilizer = 0;
    state.upgrades = { bigcan: false, scarecrow: false, sprinkler: false };
    state.weather = rollWeather();
    state.message = 'Welcome to Bloom Garden! Plant a seed to begin.';
    state.over = false;
    state.tick = 0;
    state.stats = { planted: 0, watered: 0, harvested: 0, sold: 0, earned: 0, pestsSquashed: 0 };
  }

  function plant(index, cropId) {
    const plot = state.plots[index];
    if (!plot || plot.crop) return false;
    if (!CROPS[cropId] || (state.seeds[cropId] ?? 0) <= 0) return false;
    state.seeds[cropId] -= 1;
    plot.crop = cropId;
    plot.growth = 0;
    plot.water = 30;
    plot.pest = false;
    plot.fertilized = false;
    state.stats.planted += 1;
    state.message = `Planted ${CROPS[cropId].name}. Keep it watered!`;
    return true;
  }

  function water(index) {
    const plot = state.plots[index];
    if (!plot || !plot.crop || plot.growth >= 100) return false;
    if (state.can <= 0) {
      state.message = 'The can is empty! Click the well to refill it.';
      return false;
    }
    state.can -= 1;
    plot.water = Math.min(100, plot.water + WATER_PER_USE);
    state.stats.watered += 1;
    state.message = `Watered the ${CROPS[plot.crop].name}.`;
    return true;
  }

  function harvest(index) {
    const plot = state.plots[index];
    if (!plot || !plot.crop || plot.growth < 100) return false;
    state.harvest[plot.crop] += 1;
    state.stats.harvested += 1;
    state.message = `Harvested a ${CROPS[plot.crop].name}! Sell it for ${CROPS[plot.crop].sellPrice} coins.`;
    state.plots[index] = emptyPlot();
    return true;
  }

  function squashPest(index) {
    const plot = state.plots[index];
    if (!plot || !plot.pest) return false;
    plot.pest = false;
    state.stats.pestsSquashed += 1;
    state.message = 'Squashed an aphid! The crop can grow again.';
    return true;
  }

  function clearPlot(index) {
    const plot = state.plots[index];
    if (!plot || !plot.crop) return false;
    state.plots[index] = emptyPlot();
    state.message = 'Cleared the plot.';
    return true;
  }

  function fertilize(index) {
    const plot = state.plots[index];
    if (!plot || !plot.crop || plot.fertilized || state.fertilizer <= 0) return false;
    state.fertilizer -= 1;
    plot.fertilized = true;
    state.message = `Fertilized the ${CROPS[plot.crop].name}: it grows 1.5× faster.`;
    return true;
  }

  function buySeed(cropId) {
    const crop = CROPS[cropId];
    if (!crop || state.coins < crop.seedPrice) return false;
    state.coins -= crop.seedPrice;
    state.seeds[cropId] = (state.seeds[cropId] ?? 0) + 1;
    state.message = `Bought 1 ${crop.name} seed for ${crop.seedPrice} coins.`;
    return true;
  }

  function buyUpgrade(id) {
    const up = UPGRADES[id];
    if (!up) return false;
    if (id === 'fertilizer') {
      if (state.coins < up.price) return false;
      state.coins -= up.price;
      state.fertilizer += 3;
      state.message = 'Bought 3 bags of fertilizer.';
      return true;
    }
    if (state.upgrades[id] || state.coins < up.price) return false;
    state.coins -= up.price;
    state.upgrades[id] = true;
    if (id === 'bigcan') {
      state.canMax = CAN_MAX_BIG;
      state.can = CAN_MAX_BIG;
      state.message = 'Big watering can! It holds 20 waterings now.';
    } else if (id === 'scarecrow') state.message = 'Scarecrow raised! Aphids will stay away.';
    else if (id === 'sprinkler') state.message = 'Sprinkler installed! Plots are watered at dawn.';
    return true;
  }

  function sellAll() {
    let total = 0;
    let count = 0;
    for (const id of CROP_ORDER) {
      const n = state.harvest[id];
      if (n > 0) {
        total += n * CROPS[id].sellPrice;
        count += n;
        state.harvest[id] = 0;
      }
    }
    if (count === 0) {
      state.message = 'Nothing to sell yet — harvest a ripe crop first.';
      return 0;
    }
    state.coins += total;
    state.earned += total;
    state.stats.earned += total;
    state.stats.sold += count;
    state.message = `Sold ${count} harvests for ${total} coins!`;
    return total;
  }

  function refillCan() {
    if (state.can >= state.canMax) {
      state.message = 'The can is already full.';
      return false;
    }
    state.can = state.canMax;
    state.message = 'Refilled the watering can at the well.';
    return true;
  }

  function endDay() {
    if (state.over) return EVENT_NONE;
    const season = seasonOf(state.day);
    const weather = state.weather;
    // Growth and water for every planted plot.
    for (const plot of state.plots) {
      if (!plot.crop) continue;
      const crop = CROPS[plot.crop];
      const wet = plot.water >= 30;
      let rate = (100 / crop.days) * cropSeasonFactor(plot.crop, season.id);
      if (plot.fertilized) rate *= 1.5;
      if (!wet) rate *= 0.25;
      if (!plot.pest) plot.growth = Math.min(100, plot.growth + rate);
      plot.water = Math.max(0, Math.min(100, plot.water - WEATHER[weather].evap));
    }
    if (state.upgrades.sprinkler) {
      for (const plot of state.plots) if (plot.crop) plot.water = Math.min(100, plot.water + WATER_PER_USE);
    }
    // One pest may arrive overnight, unless the scarecrow stands guard.
    if (!state.upgrades.scarecrow && random() < PEST_CHANCE_PER_DAY) {
      const planted = state.plots.map((p, i) => (p.crop && !p.pest ? i : -1)).filter((i) => i >= 0);
      if (planted.length > 0) {
        const target = planted[Math.floor(random() * planted.length)];
        state.plots[target].pest = true;
        state.message = 'Aphids! An aphid is munching a crop — click it to squash it.';
      }
    }
    state.day += 1;
    state.can = state.canMax;
    if (state.day > TOTAL_DAYS) {
      state.over = true;
      state.message = yearSummary();
      return EVENT_YEAR_OVER;
    }
    state.weather = rollWeather();
    if (state.message.startsWith('Aphids!') === false) {
      state.message = `Day ${state.day} — ${seasonOf(state.day).name}. Weather: ${WEATHER[state.weather].name}.`;
    }
    return EVENT_DAY;
  }

  function yearSummary() {
    const earned = state.earned;
    let rating = 'Sprout Gardener';
    if (earned >= GOAL_COINS) rating = 'Master Gardener';
    else if (earned >= 300) rating = 'Expert Gardener';
    else if (earned >= 150) rating = 'Keen Gardener';
    else if (earned >= 60) rating = 'Growing Gardener';
    return `Year over! You earned ${earned} coins and harvested ${state.stats.harvested} crops. Rank: ${rating}.`;
  }

  function rating() {
    const earned = state.earned;
    if (earned >= GOAL_COINS) return 'Master Gardener';
    if (earned >= 300) return 'Expert Gardener';
    if (earned >= 150) return 'Keen Gardener';
    if (earned >= 60) return 'Growing Gardener';
    return 'Sprout Gardener';
  }

  /** Animation only: butterflies drift, sparkles twinkle. Rules never read the clock. */
  function step(dt) {
    state.tick += dt;
    for (const b of state.butterflies) {
      b.x += b.speed * dt * 20;
      if (b.x > 790) b.x = 30;
    }
  }

  return {
    state,
    reset,
    plant,
    water,
    harvest,
    squashPest,
    clearPlot,
    fertilize,
    buySeed,
    buyUpgrade,
    sellAll,
    refillCan,
    endDay,
    step,
    rating,
    seasonOf: () => seasonOf(state.day),
    dayInSeason: () => dayInSeason(state.day),
  };
}

export function createWorldWithSeed(seed) {
  return createWorld(createRandom(seed));
}
