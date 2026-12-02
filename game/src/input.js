// Keyboard and mouse input, converted into the game's logical 1280x720 coordinates.
// Clicks are queued so the main loop consumes exactly one per frame; keys are
// reported as one-shot actions the loop takes each frame.
import { VIEW } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_MUTE = 8;
export const ACTION_HELP = 16;
export const ACTION_RESTART = 32;

export function createInput(canvas) {
  const clicks = [];
  const actions = { bits: 0, seedKey: null, toolKey: null };
  let mouseX = VIEW.width / 2;
  let mouseY = VIEW.height / 2;
  let mouseInside = false;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
    const ox = (rect.width - VIEW.width * scale) / 2;
    const oy = (rect.height - VIEW.height * scale) / 2;
    return {
      x: (event.clientX - rect.left - ox) / scale,
      y: (event.clientY - rect.top - oy) / scale,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = toLogical(event);
    mouseX = p.x;
    mouseY = p.y;
    mouseInside = true;
  });
  canvas.addEventListener('mouseleave', () => { mouseInside = false; });
  canvas.addEventListener('click', (event) => {
    const p = toLogical(event);
    clicks.push({ x: p.x, y: p.y });
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') actions.bits |= ACTION_CONFIRM;
    else if (key === 'p' || key === 'escape') actions.bits |= ACTION_PAUSE;
    else if (key === 'e') actions.bits |= ACTION_END_DAY;
    else if (key === 'm') actions.bits |= ACTION_MUTE;
    else if (key === 'h') actions.bits |= ACTION_HELP;
    else if (key === 'r') actions.bits |= ACTION_RESTART;
    else if (key >= '1' && key <= '6') actions.seedKey = Number(key) - 1;
    else if (key === 'w') actions.toolKey = 'can';
    else if (key === 'b') actions.toolKey = 'basket';
    else if (key === 'f') actions.toolKey = 'fertilizer';
  });

  return {
    mouse() { return { x: mouseX, y: mouseY, inside: mouseInside }; },
    takeClicks() { return clicks.splice(0, clicks.length); },
    takeActions() {
      const out = { bits: actions.bits, seedKey: actions.seedKey, toolKey: actions.toolKey };
      actions.bits = 0;
      actions.seedKey = null;
      actions.toolKey = null;
      return out;
    },
  };
}
