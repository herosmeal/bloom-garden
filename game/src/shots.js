// The screenshot scenes behind ?shot=start|play|harvest|end. Each one plays the real
// rules forward from a fresh world for a fixed number of days, steered by a simple
// autopilot (plant season-loving seeds, water thirsty crops, harvest the ripe ones,
// sell, squash aphids), so every frame is what a real game looks like and the same
// seed always gives the same frame.
import { CROPS, CROP_ORDER, SEASONS } from './config.js';
import { seasonOf, EVENT_YEAR_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** The best seed to plant on this day: in-season first, rotating through the list so
 * the beds hold a mix of crops at different ages instead of one crop in lockstep. */
let rotation = 0;
function bestSeedFor(state) {
  const season = seasonOf(state.day).id;
  const inSeason = CROP_ORDER.filter((id) => CROPS[id].seasons.includes(season));
  const ranked = [...inSeason, ...CROP_ORDER.filter((id) => !inSeason.includes(id))];
  const owned = ranked.filter((id) => (state.seeds[id] ?? 0) > 0);
  if (owned.length > 0) return owned[rotation++ % owned.length];
  // Nothing in the bag: buy the cheapest in-season seed if coins allow.
  for (const id of ranked) {
    if (state.coins >= CROPS[id].seedPrice) return id;
  }
  return null;
}

function playOneDay(world) {
  const state = world.state;
  // Squash pests, harvest ripe crops, water thirsty ones, plant empty plots.
  for (let i = 0; i < state.plots.length; i += 1) {
    const plot = state.plots[i];
    if (plot.pest) world.squashPest(i);
    if (plot.crop && plot.growth >= 100) world.harvest(i);
  }
  for (let i = 0; i < state.plots.length; i += 1) {
    const plot = state.plots[i];
    if (plot.crop && plot.growth < 100 && plot.water < 60) {
      if (state.can <= 0) world.refillCan();
      world.water(i);
    }
  }
  for (let i = 0; i < state.plots.length; i += 1) {
    const plot = state.plots[i];
    if (!plot.crop) {
      let seed = bestSeedFor(state);
      if (seed && (state.seeds[seed] ?? 0) <= 0) world.buySeed(seed);
      seed = bestSeedFor(state);
      if (seed) world.plant(i, seed);
    }
  }
  // Sell anything harvested, then end the day.
  world.sellAll();
  return world.endDay();
}

/** Plant a fresh seed for the camera, buying one first when the bag is empty. */
function plantFresh(world, index, crop) {
  const state = world.state;
  if ((state.seeds[crop] ?? 0) <= 0) world.buySeed(crop);
  world.plant(index, crop);
}

/** Stock a few seeds of each kind so the seed inventory reads as an inventory,
 * paying for them out of the staged coins. */
function stockSeeds(world) {
  const state = world.state;
  const stock = { carrot: 3, lettuce: 2, strawberry: 2, tomato: 4, sunflower: 2, pumpkin: 1 };
  let cost = 0;
  for (const id of Object.keys(stock)) cost += stock[id] * CROPS[id].seedPrice;
  cost = Math.min(cost, state.coins);
  state.coins -= cost;
  for (const id of Object.keys(stock)) state.seeds[id] = (state.seeds[id] ?? 0) + stock[id];
}

function playDays(world, days) {
  for (let d = 0; d < days; d += 1) {
    if (playOneDay(world) & EVENT_YEAR_OVER) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. start: day 1, a few seeds planted and watered, title screen.
 * play: mid-summer, crops at every stage. harvest: autumn, ripe crops and a full
 * basket. end: the year played out, summary screen.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    playDays(world, 13);
    // Top up the scene: water everything once so no crop looks thirsty, and plant
    // two fresh seeds so sprouts show beside growing, budding and ripe crops.
    for (let i = 0; i < world.state.plots.length; i += 1) {
      const plot = world.state.plots[i];
      if (plot.crop && plot.growth < 100 && plot.water < 60) {
        if (world.state.can <= 0) world.refillCan();
        world.water(i);
      }
    }
    world.clearPlot(0);
    world.clearPlot(1);
    plantFresh(world, 0, 'carrot');
    plantFresh(world, 1, 'tomato');
    // Pick two ripe crops into the basket so the harvest inventory shows stock.
    let picked = 0;
    for (let i = 0; i < world.state.plots.length && picked < 2; i += 1) {
      if (world.state.plots[i].growth >= 100 && world.harvest(i)) picked += 1;
    }
    stockSeeds(world);
    return { screen: SCREEN_PLAY, best: 0, tool: 'can', seed: 'tomato' };
  }
  if (name === 'harvest') {
    playDays(world, 23);
    // Leave the ripe crops standing for the camera instead of selling them.
    for (let i = 0; i < world.state.plots.length; i += 1) {
      const plot = world.state.plots[i];
      if (plot.crop && plot.growth < 100 && plot.water < 60) {
        if (world.state.can <= 0) world.refillCan();
        world.water(i);
      }
    }
    world.clearPlot(0);
    world.clearPlot(1);
    plantFresh(world, 0, 'pumpkin');
    plantFresh(world, 1, 'lettuce');
    // Pick two ripe crops into the basket so the harvest inventory shows stock,
    // leaving the rest standing ripe for the camera.
    let picked = 0;
    for (let i = 0; i < world.state.plots.length && picked < 2; i += 1) {
      if (world.state.plots[i].growth >= 100 && world.harvest(i)) picked += 1;
    }
    stockSeeds(world);
    return { screen: SCREEN_PLAY, best: 0, tool: 'basket', seed: 'pumpkin' };
  }
  if (name === 'end') {
    playDays(world, 60);
    return { screen: SCREEN_OVER, best: world.state.earned, tool: 'can', seed: 'carrot' };
  }
  // start (default): plant a little spring garden, water it, let it grow two days
  // so sprouts and young plants show behind the title, then show the title.
  const state = world.state;
  const picks = ['strawberry', 'lettuce', 'carrot', 'carrot', 'tomato', 'sunflower'];
  picks.forEach((crop, i) => {
    world.plant(i, crop);
    if (i % 2 === 0) world.water(i);
  });
  world.endDay();
  for (let i = 0; i < 6; i += 1) {
    const plot = world.state.plots[i];
    if (plot.crop && plot.water < 60) world.water(i);
  }
  world.endDay();
  state.message = 'Welcome to Bloom Garden! Plant a seed to begin.';
  return { screen: SCREEN_TITLE, best: 0, tool: 'can', seed: 'strawberry' };
}
