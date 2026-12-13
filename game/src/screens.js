// Overlay screens: title, pause, level clear, lantern out, and victory.
// Each returns its buttons so input can hit-test clicks against the same
// geometry that was drawn.

import { LEVELS } from './config.js';
import { formatTime } from './game-state.js';

function dim(ctx, width, height, alpha = 0.62) {
  ctx.save();
  ctx.fillStyle = `rgba(4,6,14,${alpha})`;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,15,30,0.92)';
  ctx.strokeStyle = 'rgba(255,217,122,0.55)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function button(ctx, x, y, w, h, label, time, primary = true) {
  ctx.save();
  const pulse = primary ? 0.5 + 0.5 * Math.sin(time * 3) : 0;
  ctx.fillStyle = primary ? `rgba(255,201,106,${0.92 + pulse * 0.08})` : 'rgba(30,42,68,0.95)';
  ctx.strokeStyle = primary ? '#ffe9a3' : 'rgba(159,195,221,0.6)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 13);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = primary ? '#3a2a08' : '#dbe7ff';
  ctx.font = '700 19px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
  return { x, y, w, h };
}

export function drawTitle(ctx, width, height, time) {
  dim(ctx, width, height, 0.45);
  const cx = width / 2;
  ctx.save();
  ctx.textAlign = 'center';
  // Lantern emblem above the title.
  const flicker = 0.92 + 0.08 * Math.sin(time * 11) * Math.sin(time * 6.1);
  const glow = ctx.createRadialGradient(cx, 128, 4, cx, 128, 120 * flicker);
  glow.addColorStop(0, 'rgba(255,240,190,0.9)');
  glow.addColorStop(0.4, 'rgba(255,201,106,0.35)');
  glow.addColorStop(1, 'rgba(255,201,106,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, 128, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a4322';
  ctx.beginPath();
  ctx.roundRect(cx - 17, 104, 34, 46, 6);
  ctx.fill();
  ctx.fillStyle = '#ffe9a3';
  ctx.beginPath();
  ctx.roundRect(cx - 11, 112, 22, 30, 4);
  ctx.fill();
  ctx.fillStyle = '#fff8e0';
  ctx.beginPath();
  ctx.ellipse(cx, 128, 6, 10 * flicker, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e3c169';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, 102, 11, Math.PI, 0);
  ctx.stroke();

  ctx.fillStyle = '#fff3cf';
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 14;
  ctx.font = '700 84px Georgia, serif';
  ctx.fillText('LANTERNDEEP', cx, 252);
  ctx.shadowBlur = 6;
  ctx.font = 'italic 600 23px Georgia, serif';
  ctx.fillStyle = '#ffd97a';
  ctx.fillText('eight mazes · one lantern · find the way out', cx, 292);
  ctx.restore();

  // How-to-play cards.
  const cards = [
    ['🗝', 'Find brass keys', 'Locked gates bar the way out.\nKeys hide in dead ends.'],
    ['★', 'Gather stars', 'Stars feed your lantern oil\nand swell your score.'],
    ['◎', 'Ride the portals', 'Swirling mouths fold the dark\nand shortcut the maze.'],
    ['☾', 'Mind the wisps', 'Shadow wisps snuff your flame.\nWrong turns burn oil.'],
  ];
  const cardW = 228;
  const gap = 16;
  const totalW = cards.length * cardW + (cards.length - 1) * gap;
  const startX = cx - totalW / 2;
  const cardY = Math.min(height - 320, 340);
  cards.forEach(([icon, title, body], i) => {
    const x = startX + i * (cardW + gap);
    panel(ctx, x, cardY, cardW, 132);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '34px Georgia, serif';
    ctx.fillStyle = '#ffd97a';
    ctx.fillText(icon, x + cardW / 2, cardY + 46);
    ctx.font = '700 18px Georgia, serif';
    ctx.fillStyle = '#fff3cf';
    ctx.fillText(title, x + cardW / 2, cardY + 76);
    ctx.font = '500 14.5px system-ui, sans-serif';
    ctx.fillStyle = '#b9cbe8';
    body.split('\n').forEach((line, j) => {
      ctx.fillText(line, x + cardW / 2, cardY + 100 + j * 19);
    });
    ctx.restore();
  });

  const start = button(ctx, cx - 150, cardY + 162, 300, 58, '▶  Light the lantern', time);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '500 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(219,231,255,0.8)';
  ctx.fillText('WASD / arrow keys to walk · click a corridor to pathfind · the map fills as you explore', cx, cardY + 252);
  ctx.restore();
  return [{ ...start, action: 'start' }];
}

export function drawPause(ctx, width, height, time) {
  dim(ctx, width, height, 0.66);
  const cx = width / 2;
  const cy = height / 2;
  panel(ctx, cx - 220, cy - 170, 440, 340);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3cf';
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText('Paused', cx, cy - 96);
  ctx.font = '500 16px system-ui, sans-serif';
  ctx.fillStyle = '#b9cbe8';
  ctx.fillText('The lantern waits, patient as ever.', cx, cy - 62);
  ctx.restore();
  const resume = button(ctx, cx - 140, cy - 34, 280, 54, 'Resume the descent', time);
  const restart = button(ctx, cx - 140, cy + 36, 280, 54, 'Restart this maze', time, false);
  const quit = button(ctx, cx - 140, cy + 106, 280, 54, 'Back to title', time, false);
  return [
    { ...resume, action: 'resume' },
    { ...restart, action: 'retry' },
    { ...quit, action: 'title' },
  ];
}

export function drawLevelClear(ctx, width, height, game, time) {
  dim(ctx, width, height, 0.5);
  const cx = width / 2;
  const cy = height / 2;
  const clear = game.lastClear;
  panel(ctx, cx - 270, cy - 238, 540, 476);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3cf';
  ctx.font = '700 46px Georgia, serif';
  ctx.fillText('The way out!', cx, cy - 168);
  ctx.font = 'italic 600 19px Georgia, serif';
  ctx.fillStyle = '#ffd97a';
  ctx.fillText(`${game.level.name} cleared`, cx, cy - 134);
  // Rating lanterns.
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * 74;
    const lit = i < clear.rating;
    if (lit) {
      const glow = ctx.createRadialGradient(x, cy - 82, 2, x, cy - 82, 44);
      glow.addColorStop(0, 'rgba(255,240,190,0.9)');
      glow.addColorStop(1, 'rgba(255,201,106,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, cy - 82, 44, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = lit ? '#ffe9a3' : 'rgba(120,140,175,0.35)';
    ctx.beginPath();
    ctx.roundRect(x - 13, cy - 100, 26, 36, 5);
    ctx.fill();
    ctx.strokeStyle = lit ? '#e3c169' : 'rgba(120,140,175,0.5)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, cy - 102, 8, Math.PI, 0);
    ctx.stroke();
  }
  const rows = [
    ['Time', formatTime(clear.time)],
    ['Steps', `${clear.steps}  (par ${clear.par})`],
    ['Stars', `${clear.stars} / ${clear.starsTotal}`],
    ['Oil left', `${clear.oilLeft}%`],
    ['Level score', `+${clear.gained}`],
    ['Total score', `${game.score}`],
  ];
  ctx.font = '600 19px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    const y = cy - 22 + i * 34;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#b9cbe8';
    ctx.fillText(label, cx - 190, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff3cf';
    ctx.fillText(value, cx + 190, y);
  });
  ctx.restore();
  const isLast = game.levelIndex + 1 >= LEVELS.length;
  const next = button(ctx, cx - 160, cy + 158, 320, 58,
    isLast ? 'Claim the dawn ▶' : `Descend to level ${game.levelIndex + 2} ▶`, time);
  return [{ ...next, action: 'next' }];
}

export function drawLanternOut(ctx, width, height, game, time) {
  dim(ctx, width, height, 0.78);
  const cx = width / 2;
  const cy = height / 2;
  panel(ctx, cx - 260, cy - 190, 520, 380);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '54px Georgia, serif';
  ctx.fillStyle = '#8fa8c8';
  ctx.fillText('☾', cx, cy - 104);
  ctx.fillStyle = '#fff3cf';
  ctx.font = '700 42px Georgia, serif';
  ctx.fillText('The lantern is out', cx, cy - 48);
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillStyle = '#b9cbe8';
  ctx.fillText('The dark keeps this maze — for now.', cx, cy - 12);
  ctx.fillText(`You explored ${Math.round(game.exploredFraction() * 100)}% of ${game.level.name}.`, cx, cy + 18);
  ctx.fillText('Stars feed the flame; dead ends hold the keys.', cx, cy + 46);
  ctx.restore();
  const retry = button(ctx, cx - 150, cy + 78, 300, 56, 'Relight and retry', time);
  return [{ ...retry, action: 'retry' }];
}

export function drawVictory(ctx, width, height, game, time) {
  dim(ctx, width, height, 0.52);
  const cx = width / 2;
  const cy = height / 2;
  panel(ctx, cx - 290, cy - 252, 580, 504);
  ctx.save();
  ctx.textAlign = 'center';
  const glow = ctx.createRadialGradient(cx, cy - 168, 4, cx, cy - 168, 130);
  glow.addColorStop(0, 'rgba(255,240,190,0.95)');
  glow.addColorStop(1, 'rgba(255,201,106,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy - 168, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '64px Georgia, serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('☀', cx, cy - 146);
  ctx.fillStyle = '#fff3cf';
  ctx.font = '700 50px Georgia, serif';
  ctx.fillText('Dawn, at last', cx, cy - 72);
  ctx.font = 'italic 600 20px Georgia, serif';
  ctx.fillStyle = '#ffd97a';
  ctx.fillText('All eight mazes of Lanterndeep are behind you', cx, cy - 36);
  const rows = [
    ['Total time', formatTime(game.totalTime)],
    ['Stars gathered', `${game.totalStars}`],
    ['Final score', `${game.score}`],
  ];
  ctx.font = '600 21px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    const y = cy + 22 + i * 40;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#b9cbe8';
    ctx.fillText(label, cx - 200, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff3cf';
    ctx.fillText(value, cx + 200, y);
  });
  ctx.restore();
  const again = button(ctx, cx - 160, cy + 158, 320, 58, 'Descend again ▶', time);
  return [{ ...again, action: 'start' }];
}
