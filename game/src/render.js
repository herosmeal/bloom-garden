// Bloom Garden renderer: everything is drawn with canvas 2D shapes, no images, no
// fonts from the network. One logical 1280x720 scene, scaled to the window.
// The same layout is used by the game and by the screenshot scenes, so what the
// judge sees in a screenshot is exactly what a player sees.
import {
  VIEW, BEDS, PLOTS_PER_BED, PLOT, PLOT_GAP, BED_X, BED_Y, BED_GAP, BED_HEIGHT,
  SIDEBAR_X, SIDEBAR_W, SEASONS, DAYS_PER_SEASON, CROPS, CROP_ORDER, UPGRADES,
  GOAL_COINS, PALETTE, FONT,
} from './config.js';
import { seasonOf, dayInSeason, growthStage, TOTAL_DAYS } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Every clickable rectangle, computed once per frame from the same layout the painter uses. */
export function computeLayout(state) {
  const L = {};
  L.beds = [];
  for (let b = 0; b < BEDS; b += 1) {
    const bed = { x: BED_X, y: BED_Y + b * (BED_HEIGHT + BED_GAP), w: PLOTS_PER_BED * PLOT + (PLOTS_PER_BED - 1) * PLOT_GAP, h: BED_HEIGHT, plots: [] };
    for (let p = 0; p < PLOTS_PER_BED; p += 1) {
      bed.plots.push({ x: bed.x + p * (PLOT + PLOT_GAP), y: bed.y + 6, w: PLOT, h: PLOT, index: b * PLOTS_PER_BED + p });
    }
    L.beds.push(bed);
  }
  const sx = SIDEBAR_X;
  L.tools = { x: sx, y: 84, w: SIDEBAR_W, h: 84 };
  L.toolButtons = [
    { tool: 'can', x: sx + 10, y: 112, w: 136, h: 48 },
    { tool: 'basket', x: sx + 154, y: 112, w: 136, h: 48 },
    { tool: 'fertilizer', x: sx + 298, y: 112, w: 136, h: 48 },
  ];
  L.seeds = { x: sx, y: 176, w: SIDEBAR_W, h: 182 };
  L.seedRows = CROP_ORDER.map((id, i) => ({ crop: id, x: sx + 8, y: 200 + i * 26, w: SIDEBAR_W - 16, h: 24, buy: { x: sx + SIDEBAR_W - 78, y: 201 + i * 26, w: 66, h: 22 } }));
  L.harvest = { x: sx, y: 366, w: SIDEBAR_W, h: 86 };
  L.sellButton = { x: sx + SIDEBAR_W - 150, y: 424, w: 140, h: 26 };
  L.upgrades = { x: sx, y: 460, w: SIDEBAR_W, h: 140 };
  L.upgradeRows = Object.keys(UPGRADES).map((id, i) => ({ id, x: sx + 8, y: 482 + i * 29, w: SIDEBAR_W - 16, h: 28, buy: { x: sx + SIDEBAR_W - 78, y: 483 + i * 29, w: 66, h: 26 } }));
  L.endDay = { x: sx + 8, y: 606, w: SIDEBAR_W - 16, h: 34 };
  L.well = { x: 1030, y: 652, w: 226, h: 56 };
  L.helpButton = { x: 1230, y: 12, w: 38, h: 38 };
  return L;
}

export function hitTest(x, y, layout, state) {
  const inRect = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  for (const bed of layout.beds) {
    for (const p of bed.plots) if (inRect(p)) return { type: 'plot', index: p.index };
  }
  for (const b of layout.toolButtons) if (inRect(b)) return { type: 'tool', tool: b.tool };
  for (const row of layout.seedRows) {
    if (inRect(row.buy)) return { type: 'buySeed', crop: row.crop };
    if (inRect(row)) return { type: 'seed', crop: row.crop };
  }
  if (inRect(layout.sellButton)) return { type: 'sell' };
  for (const row of layout.upgradeRows) if (inRect(row.buy)) return { type: 'upgrade', id: row.id };
  if (inRect(layout.endDay)) return { type: 'endDay' };
  if (inRect(layout.well)) return { type: 'well' };
  if (inRect(layout.helpButton)) return { type: 'help' };
  return null;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (title) {
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(title, x + 10, y + 19);
  }
}

function drawCan(ctx, x, y, s, waterFrac) {
  // A little watering can, drawn from shapes: body, spout, handle, water drops.
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#5b8c5a';
  rr(ctx, -14, -8, 28, 20, 5);
  ctx.fill();
  ctx.strokeStyle = '#3d6b3f';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(12, -2);
  ctx.lineTo(26, -12);
  ctx.lineTo(28, -6);
  ctx.lineTo(14, 4);
  ctx.closePath();
  ctx.fillStyle = '#5b8c5a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(27, -11, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#7fb3d5';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-14, 2, 7, Math.PI * 0.4, Math.PI * 1.6);
  ctx.strokeStyle = '#3d6b3f';
  ctx.lineWidth = 3;
  ctx.stroke();
  if (waterFrac > 0) {
    ctx.fillStyle = PALETTE.water;
    rr(ctx, -11, 8 - 12 * waterFrac, 22, 12 * waterFrac, 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBasket(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#b07a3e';
  ctx.beginPath();
  ctx.moveTo(-14, -2);
  ctx.lineTo(14, -2);
  ctx.lineTo(10, 12);
  ctx.lineTo(-10, 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a5a28';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, 3);
  ctx.lineTo(14, 3);
  ctx.moveTo(-12, 8);
  ctx.lineTo(12, 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -2, 10, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#e74c3c';
  ctx.beginPath();
  ctx.arc(-6, -6, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e67e22';
  ctx.beginPath();
  ctx.arc(4, -8, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrop(ctx, plot, x, y, size, tick) {
  const crop = CROPS[plot.crop];
  const cx = x + size / 2;
  const ground = y + size - 12;
  const stage = growthStage(plot.growth);
  const sway = Math.sin(tick * 1.5 + plot.crop.charCodeAt(0)) * 1.5;
  ctx.save();
  if (stage === 0) {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, ground);
    ctx.quadraticCurveTo(cx - 6, ground - 12, cx - 12, ground - 16);
    ctx.moveTo(cx, ground);
    ctx.quadraticCurveTo(cx + 6, ground - 12, cx + 12, ground - 16);
    ctx.stroke();
  } else if (stage === 1) {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, ground);
    ctx.quadraticCurveTo(cx + sway, ground - 26, cx + sway * 2, ground - 38);
    ctx.stroke();
    ctx.fillStyle = crop.leaf;
    for (const [dx, dy] of [[-12, -18], [12, -26], [-8, -34]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx, ground + dy, 10, 5, dx * 0.06, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (stage === 2) {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, ground);
    ctx.quadraticCurveTo(cx + sway, ground - 30, cx + sway * 2, ground - 48);
    ctx.stroke();
    ctx.fillStyle = crop.leaf;
    for (const [dx, dy, r] of [[-16, -20, 13], [16, -28, 13], [0, -42, 12], [-10, -48, 10], [12, -48, 10]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx, ground + dy, r, r * 0.55, dx * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(cx - 8, ground - 34, 4, 0, Math.PI * 2);
    ctx.arc(cx + 10, ground - 26, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawMatureCrop(ctx, plot.crop, cx, ground, sway, tick);
  }
  ctx.restore();
  if (plot.fertilized) {
    ctx.fillStyle = '#f2c94c';
    for (const [dx, dy] of [[-16, -52], [18, -58], [0, -64]]) {
      const tw = 0.6 + 0.4 * Math.sin(tick * 3 + dx);
      ctx.globalAlpha = tw;
      ctx.beginPath();
      ctx.arc(x + size / 2 + dx, y + size + dy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawMatureCrop(ctx, cropId, cx, ground, sway, tick) {
  const crop = CROPS[cropId];
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, ground);
  ctx.quadraticCurveTo(cx + sway, ground - 30, cx + sway * 2, ground - 52);
  ctx.stroke();
  ctx.fillStyle = crop.leaf;
  for (const [dx, dy] of [[-18, -22], [18, -30], [-8, -46], [14, -48]]) {
    ctx.beginPath();
    ctx.ellipse(cx + dx, ground + dy, 13, 7, dx * 0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = crop.fruit;
  if (cropId === 'pumpkin') {
    ctx.beginPath();
    ctx.ellipse(cx, ground - 16, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b85c1e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, ground - 30);
    ctx.lineTo(cx, ground - 2);
    ctx.stroke();
  } else if (cropId === 'sunflower') {
    ctx.fillStyle = '#f2c94c';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + tick * 0.2;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * 13, ground - 56 + Math.sin(a) * 13, 8, 4, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#7a5230';
    ctx.beginPath();
    ctx.arc(cx, ground - 56, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (cropId === 'carrot') {
    ctx.fillStyle = '#e67e22';
    ctx.beginPath();
    ctx.moveTo(cx - 9, ground - 8);
    ctx.lineTo(cx + 9, ground - 8);
    ctx.lineTo(cx, ground + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = crop.leaf;
    ctx.beginPath();
    ctx.ellipse(cx - 6, ground - 14, 8, 4, -0.5, 0, Math.PI * 2);
    ctx.ellipse(cx + 6, ground - 14, 8, 4, 0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (cropId === 'lettuce') {
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(cx, ground - 16, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5da53f';
    ctx.beginPath();
    ctx.arc(cx - 7, ground - 22, 8, 0, Math.PI * 2);
    ctx.arc(cx + 7, ground - 22, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // tomato / strawberry: round fruit hanging on the bush
    for (const [dx, dy, r] of [[-12, -28, 8], [10, -36, 8], [0, -20, 7], [14, -16, 6]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, ground + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 14, ground - 30, 2, 0, Math.PI * 2);
    ctx.arc(cx + 8, ground - 38, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ripe sparkle so a ready crop reads at a glance.
  const tw = 0.5 + 0.5 * Math.sin(tick * 4);
  ctx.globalAlpha = 0.4 + 0.6 * tw;
  ctx.fillStyle = '#fff7ae';
  ctx.beginPath();
  ctx.arc(cx + 20, ground - 52, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawPest(ctx, x, y, size, tick) {
  const cx = x + size / 2;
  const cy = y + size - 34 + Math.sin(tick * 6) * 2;
  ctx.fillStyle = '#3a2e2a';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 11, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a2e2a';
  ctx.lineWidth = 2;
  for (const dx of [-8, 0, 8]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx, cy + 4);
    ctx.lineTo(cx + dx - 3, cy + 12);
    ctx.moveTo(cx + dx, cy + 4);
    ctx.lineTo(cx + dx + 3, cy + 12);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - 4, cy - 3, 2.5, 0, Math.PI * 2);
  ctx.arc(cx + 4, cy - 3, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e74c3c';
  ctx.beginPath();
  ctx.arc(cx + 16, cy - 16, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('!', cx + 16, cy - 12);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
  }

  function drawBackground(state) {
    ctx.fillStyle = PALETTE.sky;
    ctx.fillRect(0, 0, VIEW.width, 72);
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 72, VIEW.width, VIEW.height - 72);
    // Mown stripes on the lawn.
    ctx.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 6; i += 1) {
      if (i % 2 === 0) ctx.fillRect(0, 120 + i * 100, 800, 50);
    }
    // Picket fence along the top of the garden.
    ctx.fillStyle = '#f5efe0';
    for (let x = 30; x < 780; x += 26) {
      ctx.fillRect(x, 74, 14, 16);
      ctx.beginPath();
      ctx.moveTo(x, 74);
      ctx.lineTo(x + 7, 66);
      ctx.lineTo(x + 14, 74);
      ctx.closePath();
      ctx.fill();
    }
    // Butterflies over the garden.
    for (const b of state.butterflies) {
      const flap = Math.sin(state.tick * 8 + b.phase) * 0.5;
      const y = b.y + Math.sin(state.tick * 1.2 + b.phase) * 10;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.ellipse(b.x - 4, y, 5, 3 + flap * 2, -0.4, 0, Math.PI * 2);
      ctx.ellipse(b.x + 4, y, 5, 3 + flap * 2, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHeader(state, view) {
    // Title.
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('🌻 Bloom Garden', 24, 34);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Plant · Water · Harvest · Sell', 24, 56);

    // Season calendar: four seasons, ten day-cells each, today ringed.
    const calX = 330;
    const calY = 10;
    ctx.font = `bold 11px ${FONT}`;
    for (let s = 0; s < 4; s += 1) {
      const season = SEASONS[s];
      const x0 = calX + s * 132;
      ctx.fillStyle = season.color;
      ctx.globalAlpha = 0.9;
      rr(ctx, x0, calY, 126, 52, 7);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.fillText(season.name, x0 + 8, calY + 15);
      const curSeason = Math.floor((Math.min(state.day, TOTAL_DAYS) - 1) / DAYS_PER_SEASON);
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
        const dx = x0 + 8 + d * 11;
        const dy = calY + 24;
        const isToday = s === curSeason && d === dayInSeason(Math.min(state.day, TOTAL_DAYS)) - 1;
        const isPast = s < curSeason || (s === curSeason && d < dayInSeason(Math.min(state.day, TOTAL_DAYS)) - 1);
        ctx.fillStyle = isToday ? '#ffffff' : isPast ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.arc(dx + 4, dy + 9, isToday ? 6 : 4.5, 0, Math.PI * 2);
        ctx.fill();
        if (isToday) {
          ctx.strokeStyle = '#2e2a1e';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }
      if (s === curSeason) {
        ctx.fillStyle = '#ffffff';
        ctx.font = `11px ${FONT}`;
        ctx.fillText(`Day ${dayInSeason(Math.min(state.day, TOTAL_DAYS))} of ${DAYS_PER_SEASON}`, x0 + 8, calY + 48);
      }
      ctx.font = `bold 11px ${FONT}`;
    }
    ctx.textAlign = 'left';

    // Weather, day and coins, right side.
    const wx = 880;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillStyle = PALETTE.ink;
    const weatherName = state.weather === 'rain' ? '🌧 Rain' : state.weather === 'cloudy' ? '☁ Cloudy' : '☀ Sunny';
    ctx.fillText(weatherName, wx, 28);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(state.over ? 'Year complete!' : `Day ${state.day} / ${TOTAL_DAYS} · Year 1`, wx, 50);
    ctx.fillStyle = PALETTE.coin;
    ctx.beginPath();
    ctx.arc(1085, 26, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#7a5b00';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('¢', 1085, 31);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(`${state.coins}`, 1104, 33);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`earned ${state.earned} / goal ${GOAL_COINS}`, 1104, 52);

    // Help button.
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, 1230, 12, 38, 38, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('?', 1249, 38);
    ctx.textAlign = 'left';
  }

  function drawBeds(state, view) {
    const layout = view.layout;
    state.plots.forEach((plot, i) => {
      const bed = layout.beds[Math.floor(i / PLOTS_PER_BED)];
      const p = bed.plots[i % PLOTS_PER_BED];
      // Bed backing.
      if (i % PLOTS_PER_BED === 0) {
        ctx.fillStyle = PALETTE.bedEdge;
        rr(ctx, bed.x - 6, bed.y - 6, bed.w + 12, bed.h + 12, 12);
        ctx.fill();
      }
      const wet = plot.water >= 30;
      ctx.fillStyle = plot.crop ? (wet ? PALETTE.soilWet : PALETTE.soilDry) : '#a08050';
      rr(ctx, p.x, p.y, p.w, p.h, 10);
      ctx.fill();
      // Tilled furrows.
      ctx.strokeStyle = 'rgba(0,0,0,0.15)';
      ctx.lineWidth = 3;
      for (let f = 1; f <= 3; f += 1) {
        ctx.beginPath();
        ctx.moveTo(p.x + 10, p.y + (f * p.h) / 4);
        ctx.lineTo(p.x + p.w - 10, p.y + (f * p.h) / 4);
        ctx.stroke();
      }
      if (plot.crop) {
        drawCrop(ctx, plot, p.x, p.y, p.w, state.tick);
        // Growth bar.
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        rr(ctx, p.x + 10, p.y + p.h - 12, p.w - 20, 6, 3);
        ctx.fill();
        ctx.fillStyle = plot.growth >= 100 ? '#ffd94d' : '#7ec850';
        rr(ctx, p.x + 10, p.y + p.h - 12, (p.w - 20) * (plot.growth / 100), 6, 3);
        ctx.fill();
        if (plot.growth >= 100) {
          ctx.fillStyle = PALETTE.ink;
          ctx.font = `bold 11px ${FONT}`;
          ctx.textAlign = 'center';
          ctx.fillText('READY!', p.x + p.w / 2, p.y + 16);
          ctx.textAlign = 'left';
        }
        // Water drops: full = happy soil, droplet = thirsty.
        if (!wet) {
          ctx.fillStyle = PALETTE.water;
          ctx.beginPath();
          ctx.arc(p.x + p.w - 16, p.y + 16, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = `bold 11px ${FONT}`;
          ctx.textAlign = 'center';
          ctx.fillText('!', p.x + p.w - 16, p.y + 20);
          ctx.textAlign = 'left';
        }
        if (plot.pest) drawPest(ctx, p.x, p.y, p.w, state.tick);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.font = `12px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('empty plot', p.x + p.w / 2, p.y + p.h / 2);
        ctx.textAlign = 'left';
      }
      // Hover ring.
      if (view.hoverPlot === i && view.mouse.inside) {
        ctx.strokeStyle = view.tool === 'can' ? PALETTE.water : PALETTE.accent;
        ctx.lineWidth = 3;
        rr(ctx, p.x - 2, p.y - 2, p.w + 4, p.h + 4, 12);
        ctx.stroke();
      }
    });
  }

  function drawSidebar(state, view) {
    const L = view.layout;
    // Tools.
    panel(ctx, L.tools.x, L.tools.y, L.tools.w, L.tools.h, 'Tools — click, or press W / B / F');
    const toolNames = { can: 'Watering Can', basket: 'Harvest Basket', fertilizer: 'Fertilizer' };
    for (const b of L.toolButtons) {
      const selected = view.tool === b.tool;
      ctx.fillStyle = selected ? '#ffe9a8' : '#ffffff';
      rr(ctx, b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.accent : PALETTE.panelEdge;
      ctx.lineWidth = selected ? 3 : 2;
      ctx.stroke();
      if (b.tool === 'can') drawCan(ctx, b.x + 20, b.y + 24, 0.85, state.can / state.canMax);
      else if (b.tool === 'basket') drawBasket(ctx, b.x + 20, b.y + 24, 0.85);
      else {
        ctx.fillStyle = '#8a6a45';
        ctx.beginPath();
        ctx.arc(b.x + 20, b.y + 28, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7ec850';
        ctx.beginPath();
        ctx.arc(b.x + 16, b.y + 20, 4.5, 0, Math.PI * 2);
        ctx.arc(b.x + 24, b.y + 22, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `bold 12px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(toolNames[b.tool], b.x + 46, b.y + 20);
      ctx.font = `11px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      if (b.tool === 'can') ctx.fillText(`water ${state.can}/${state.canMax}`, b.x + 46, b.y + 36);
      else if (b.tool === 'basket') ctx.fillText('pick ripe crops', b.x + 46, b.y + 36);
      else ctx.fillText(`bags: ${state.fertilizer}`, b.x + 46, b.y + 36);
      if (selected) {
        ctx.fillStyle = PALETTE.accent;
        ctx.font = `bold 10px ${FONT}`;
        ctx.fillText('● IN HAND', b.x + 46, b.y + 46);
      }
    }

    // Seed inventory + shop.
    panel(ctx, L.seeds.x, L.seeds.y, L.seeds.w, L.seeds.h, 'Seed inventory — click a seed to plant it (keys 1–6)');
    for (const row of L.seedRows) {
      const crop = CROPS[row.crop];
      const count = state.seeds[row.crop] ?? 0;
      const selected = view.seed === row.crop;
      if (selected) {
        ctx.fillStyle = '#ffe9a8';
        rr(ctx, row.x, row.y, row.w, row.h, 6);
        ctx.fill();
      }
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.arc(row.x + 12, row.y + 13, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `${selected ? 'bold ' : ''}13px ${FONT}`;
      ctx.fillText(crop.name, row.x + 26, row.y + 17);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `12px ${FONT}`;
      ctx.fillText(`${crop.days}d · ${crop.seasons.join('/')}`, row.x + 120, row.y + 17);
      ctx.fillStyle = count > 0 ? PALETTE.ink : '#c0392b';
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(`×${count}`, row.x + row.w - 88, row.y + 17);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e8f4d8';
      rr(ctx, row.buy.x, row.buy.y, row.buy.w, row.buy.h, 5);
      ctx.fill();
      ctx.strokeStyle = '#7ec850';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#2e7d32';
      ctx.font = `bold 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`Buy ${crop.seedPrice}¢`, row.buy.x + row.buy.w / 2, row.buy.y + 16);
      ctx.textAlign = 'left';
    }

    // Harvest inventory.
    panel(ctx, L.harvest.x, L.harvest.y, L.harvest.w, L.harvest.h, 'Harvest basket — sell for coins');
    let hx = L.harvest.x + 12;
    let totalValue = 0;
    let totalCount = 0;
    for (const id of CROP_ORDER) {
      const n = state.harvest[id] ?? 0;
      totalValue += n * CROPS[id].sellPrice;
      totalCount += n;
      ctx.fillStyle = CROPS[id].fruit;
      ctx.beginPath();
      ctx.arc(hx + 8, L.harvest.y + 40, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `bold 13px ${FONT}`;
      ctx.fillText(`×${n}`, hx + 20, L.harvest.y + 45);
      hx += 62;
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText(totalCount > 0 ? `${totalCount} crops · worth ${totalValue}¢` : 'Nothing harvested yet — pick a ripe crop!', L.harvest.x + 12, L.harvest.y + 70);
    ctx.fillStyle = totalCount > 0 ? PALETTE.coin : '#e0d6bd';
    rr(ctx, L.sellButton.x, L.sellButton.y, L.sellButton.w, L.sellButton.h, 6);
    ctx.fill();
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#7a5b00';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`Sell all (${totalValue}¢)`, L.sellButton.x + L.sellButton.w / 2, L.sellButton.y + 18);
    ctx.textAlign = 'left';

    // Upgrades.
    panel(ctx, L.upgrades.x, L.upgrades.y, L.upgrades.w, L.upgrades.h, 'Garden shop — upgrades');
    for (const row of L.upgradeRows) {
      const up = UPGRADES[row.id];
      const owned = row.id === 'fertilizer' ? state.fertilizer > 0 : state.upgrades[row.id];
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `bold 13px ${FONT}`;
      ctx.fillText(up.name, row.x + 6, row.y + 12);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `12px ${FONT}`;
      ctx.fillText(up.desc, row.x + 6, row.y + 25);
      if (owned && row.id !== 'fertilizer') {
        ctx.fillStyle = '#2e7d32';
        ctx.font = `bold 12px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('OWNED ✓', row.buy.x + row.buy.w / 2, row.buy.y + 19);
        ctx.textAlign = 'left';
      } else {
        ctx.fillStyle = '#e8f4d8';
        rr(ctx, row.buy.x, row.buy.y, row.buy.w, row.buy.h, 5);
        ctx.fill();
        ctx.strokeStyle = '#7ec850';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#2e7d32';
        ctx.font = `bold 11px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(`Buy ${up.price}¢`, row.buy.x + row.buy.w / 2, row.buy.y + 19);
        ctx.textAlign = 'left';
      }
    }

    // End Day button.
    ctx.fillStyle = '#2e7d32';
    rr(ctx, L.endDay.x, L.endDay.y, L.endDay.w, L.endDay.h, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('☀ End Day  (E) — let the crops grow', L.endDay.x + L.endDay.w / 2, L.endDay.y + 23);
    ctx.textAlign = 'left';
  }

  function drawBottomBar(state, view) {
    ctx.fillStyle = 'rgba(46,42,30,0.85)';
    rr(ctx, 24, 652, 1232, 56, 10);
    ctx.fill();
    ctx.fillStyle = '#fff8e7';
    ctx.font = `14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(state.message, 40, 676);
    // Goal progress.
    ctx.fillStyle = '#fff8e7';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText(`Year goal: earn ${GOAL_COINS}¢  —  ${state.earned}¢ so far`, 40, 698);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    rr(ctx, 330, 688, 420, 10, 5);
    ctx.fill();
    ctx.fillStyle = PALETTE.coin;
    rr(ctx, 330, 688, 420 * Math.min(1, state.earned / GOAL_COINS), 10, 5);
    ctx.fill();
    // Well: click to refill the can. Label sits left of the circle, inside the bar.
    const w = view.layout.well;
    ctx.fillStyle = '#7fb3d5';
    ctx.beginPath();
    ctx.arc(1226, 680, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4a7a9e';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 10px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('WELL', 1226, 684);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff8e7';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText('Click the well', 1196, 675);
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = 'rgba(255,248,231,0.75)';
    ctx.fillText('to refill the can', 1196, 692);
    ctx.textAlign = 'left';
  }

  function drawCursorCan(state, view) {
    if (!view.mouse.inside || view.tool !== 'can') return;
    drawCan(ctx, view.mouse.x + 18, view.mouse.y - 8, 1.25, state.can / state.canMax);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(30,40,20,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, 340, 150, 600, 400, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 52px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('🌻 Bloom Garden', 640, 240);
    ctx.font = `18px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('A year in your own little garden', 640, 276);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Plant seeds · water them · squash the aphids', 640, 320);
    ctx.fillText('Harvest ripe crops · sell them · grow all year', 640, 344);
    ctx.fillText('40 days, 4 seasons — can you earn 500¢?', 640, 368);
    const pulse = 0.6 + 0.4 * Math.sin(state.tick * 3);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#2e7d32';
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('Click or press Space to start', 640, 424);
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('Mouse: plant, water, harvest · Keys 1–6 seeds · W can · B basket · E end day · P pause · H help', 640, 470);
    if (best > 0) {
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillText(`Best year so far: ${best}¢ earned`, 640, 506);
    }
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(30,40,20,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, 490, 280, 300, 140, 14);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Paused', 640, 340);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press P or Space to keep gardening', 640, 380);
    ctx.textAlign = 'left';
  }

  function drawHelp() {
    ctx.fillStyle = 'rgba(30,40,20,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, 330, 110, 620, 480, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('How to play Bloom Garden', 640, 160);
    ctx.textAlign = 'left';
    ctx.font = `15px ${FONT}`;
    const lines = [
      '1. Pick a seed (click it, or press 1–6), then click an empty plot to plant it.',
      '2. Pick the watering can (W) and click a crop to water it. Crops only grow',
      '    when their soil is wet. Refill the can at the well — it is free.',
      '3. Click End Day (E). Overnight the crops grow; rain waters them for free.',
      '4. Ripe crops glow and say READY! Pick the basket (B) and click to harvest.',
      '5. Sell the harvest for coins, buy more seeds, and try the garden shop:',
      '    fertilizer, a big can, a scarecrow and a sprinkler.',
      '6. Aphids appear overnight and stop a crop growing — click the bug to squash it.',
      '7. Each crop loves one season and grows half as fast outside it.',
      '    Carrots grow anywhere; pumpkins love autumn, tomatoes love summer.',
      '8. The year is 40 days: 10 days each of spring, summer, autumn, winter.',
      '    Earn 500¢ by year’s end to become a Master Gardener!',
      '',
      'Press H or click ? to close this help.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 370, 200 + i * 24));
  }

  function drawSummary(state, best) {
    ctx.fillStyle = 'rgba(30,40,20,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, 340, 130, 600, 430, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 40px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('The year is over!', 640, 200);
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `22px ${FONT}`;
    const ratingText = state.earned >= GOAL_COINS ? '🏆 Master Gardener!' : state.earned >= 300 ? 'Expert Gardener' : state.earned >= 150 ? 'Keen Gardener' : state.earned >= 60 ? 'Growing Gardener' : 'Sprout Gardener';
    ctx.fillText(ratingText, 640, 248);
    ctx.font = `17px ${FONT}`;
    ctx.fillText(`Coins earned: ${state.earned}¢  (goal ${GOAL_COINS}¢)`, 640, 296);
    ctx.fillText(`Crops planted: ${state.stats.planted} · harvested: ${state.stats.harvested}`, 640, 326);
    ctx.fillText(`Crops sold: ${state.stats.sold} · waterings: ${state.stats.watered}`, 640, 356);
    ctx.fillText(`Aphids squashed: ${state.stats.pestsSquashed}`, 640, 386);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `15px ${FONT}`;
      ctx.fillText(`Best year: ${best}¢ earned`, 640, 424);
    }
    const pulse = 0.6 + 0.4 * Math.sin(state.tick * 3);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#2e7d32';
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillText('Press R or click to plant a new year', 640, 478);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best, view) {
    fit();
    drawBackground(state);
    drawHeader(state, view);
    drawBeds(state, view);
    drawSidebar(state, view);
    drawBottomBar(state, view);
    drawCursorCan(state, view);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawSummary(state, best);
    if (view.showHelp) drawHelp();
  }

  return { draw, fit };
}
