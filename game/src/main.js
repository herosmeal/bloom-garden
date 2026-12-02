// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between four screens: title, play, paused and year-over.
//
// ?seed=N fixes the weather and pests. ?shot=start|play|harvest|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, DEFAULT_SEED, STEP, CROP_ORDER } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorldWithSeed, EVENT_YEAR_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_END_DAY, ACTION_MUTE, ACTION_HELP, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, computeLayout, hitTest, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : DEFAULT_SEED;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorldWithSeed(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();
const view = {
  tool: 'can',
  seed: 'strawberry',
  showHelp: false,
  mouse: { x: 640, y: 360, inside: false },
  hoverPlot: -1,
  layout: computeLayout(world.state),
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  view.tool = scene.tool;
  view.seed = scene.seed;
  view.layout = computeLayout(world.state);
  // Put the mouse over a middle bed with the can in hand, as a player would hold it.
  view.mouse = { x: 420, y: 300, inside: true };
  view.hoverPlot = 8;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, view);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    view.tool = 'can';
    view.seed = 'strawberry';
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Plant a seed to begin.');
  }

  function endYear() {
    screen = SCREEN_OVER;
    if (world.state.earned > best) {
      best = world.state.earned;
      saveBest(best);
    }
    audio.win();
    announce(world.state.message);
  }

  function endDay() {
    const events = world.endDay();
    audio.day();
    if (events & EVENT_YEAR_OVER) endYear();
    else announce(world.state.message);
  }

  function actOnPlot(index) {
    const state = world.state;
    const plot = state.plots[index];
    if (!plot) return;
    if (plot.pest) {
      if (world.squashPest(index)) audio.pest();
      return;
    }
    if (view.tool === 'can') {
      if (world.water(index)) audio.water();
      else audio.error();
    } else if (view.tool === 'basket') {
      if (world.harvest(index)) audio.harvest();
      else audio.error();
    } else if (view.tool === 'fertilizer') {
      if (world.fertilize(index)) audio.plant();
      else audio.error();
    } else if (view.seed) {
      if (plot.crop) {
        if (plot.growth >= 100) {
          if (world.harvest(index)) audio.harvest();
        }
      } else if (world.plant(index, view.seed)) audio.plant();
      else audio.error();
    }
    announce(state.message);
  }

  function handleClick(click) {
    const hit = hitTest(click.x, click.y, view.layout, world.state);
    if (!hit) return;
    const state = world.state;
    audio.unlock();
    if (hit.type === 'plot') {
      if (screen === SCREEN_PLAY) actOnPlot(hit.index);
    } else if (hit.type === 'tool') {
      view.tool = hit.tool;
      view.seed = null;
      audio.click();
    } else if (hit.type === 'seed') {
      view.seed = hit.crop;
      view.tool = 'seed';
      audio.click();
    } else if (hit.type === 'buySeed') {
      if (world.buySeed(hit.crop)) audio.coin();
      else audio.error();
      announce(state.message);
    } else if (hit.type === 'sell') {
      if (world.sellAll() > 0) audio.coin();
      else audio.error();
      announce(state.message);
    } else if (hit.type === 'upgrade') {
      if (world.buyUpgrade(hit.id)) audio.coin();
      else audio.error();
      announce(state.message);
    } else if (hit.type === 'well') {
      if (world.refillCan()) audio.water();
      else audio.error();
      announce(state.message);
    } else if (hit.type === 'endDay') {
      if (screen === SCREEN_PLAY) endDay();
    } else if (hit.type === 'help') {
      view.showHelp = !view.showHelp;
      audio.click();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions.bits & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions.bits & ACTION_HELP) view.showHelp = !view.showHelp;
    if (actions.toolKey) {
      view.tool = actions.toolKey;
      view.seed = null;
      audio.click();
    }
    if (actions.seedKey !== null && actions.seedKey < CROP_ORDER.length) {
      view.seed = CROP_ORDER[actions.seedKey];
      view.tool = 'seed';
      audio.click();
    }
    if (actions.bits & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions.bits & ACTION_RESTART && screen === SCREEN_OVER) startGame();
    if (actions.bits & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions.bits & ACTION_END_DAY && screen === SCREEN_PLAY) endDay();
    for (const click of input.takeClicks()) {
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_OVER) startGame();
      else handleClick(click);
    }
  }

  function step() {
    world.step(STEP);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    view.mouse = input.mouse();
    view.layout = computeLayout(world.state);
    view.hoverPlot = -1;
    if (view.mouse.inside) {
      const hit = hitTest(view.mouse.x, view.mouse.y, view.layout, world.state);
      if (hit && hit.type === 'plot') view.hoverPlot = hit.index;
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, view);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Bloom Garden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
