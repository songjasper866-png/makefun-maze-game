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
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, 'rgba(18,26,48,0.94)');
  grad.addColorStop(1, 'rgba(8,12,24,0.94)');
  ctx.fillStyle = grad;
  ctx.strokeStyle = 'rgba(255,217,122,0.55)';
  ctx.lineWidth = 1.8;
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,217,122,0.16)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x + 5, y + 5, w - 10, h - 10, 14);
  ctx.stroke();
  ctx.restore();
}

// Rising embers behind overlay screens, deterministic in time.
function embers(ctx, width, height, time, count = 46) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i++) {
    const seedA = ((i * 2654435761) % 1000) / 1000;
    const seedB = ((i * 40503) % 1000) / 1000;
    const speed = 14 + seedB * 30;
    const y = height - ((time * speed + seedA * height * 1.4) % (height + 60)) + 30;
    const x = seedB * width + Math.sin(time * 0.8 + i * 1.7) * 22;
    const twinkle = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * 2.4 + i * 2.1));
    ctx.globalAlpha = twinkle * 0.55;
    ctx.fillStyle = i % 5 === 0 ? '#9ff0e0' : '#ffca6a';
    ctx.beginPath();
    ctx.arc(x, y, 1.3 + seedA * 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Drawn card icons (key, star, portal, moon) in a glowing ring — crisper
// than font glyphs and identical on every machine.
function cardIcon(ctx, kind, cx, cy, time) {
  ctx.save();
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30);
  halo.addColorStop(0, 'rgba(255,217,122,0.32)');
  halo.addColorStop(1, 'rgba(255,217,122,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 21, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffd97a';
  ctx.fillStyle = '#ffd97a';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  if (kind === 'key') {
    ctx.beginPath(); ctx.arc(cx - 6, cy - 2, 6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 1.5, cy + 2.5); ctx.lineTo(cx + 11, cy + 10);
    ctx.moveTo(cx + 6, cy + 6.5); ctx.lineTo(cx + 10, cy + 2.5);
    ctx.moveTo(cx + 10, cy + 9.5); ctx.lineTo(cx + 13.5, cy + 5.5);
    ctx.stroke();
  } else if (kind === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 12 : 5.2;
      const a = -Math.PI / 2 + (i * Math.PI) / 5 + Math.sin(time * 1.6) * 0.12;
      const vx = cx + Math.cos(a) * r;
      const vy = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'portal') {
    for (let ring = 0; ring < 3; ring++) {
      ctx.strokeStyle = `hsla(${190 + ring * 45}, 90%, ${76 - ring * 10}%, 0.95)`;
      ctx.lineWidth = 2.6 - ring * 0.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 13 - ring * 4.2, time * (1.4 + ring * 0.6), time * (1.4 + ring * 0.6) + Math.PI * 1.5);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy, 11, Math.PI * 0.32, Math.PI * 1.68);
    ctx.quadraticCurveTo(cx + 9, cy, cx + Math.cos(Math.PI * 0.32) * 11, cy + Math.sin(Math.PI * 0.32) * 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff5d73';
    ctx.shadowColor = '#ff5d73';
    ctx.shadowBlur = 6;
    for (const side of [-4.5, 4.5]) {
      ctx.beginPath();
      ctx.arc(cx + 4 + side * 0.7, cy - 1, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function button(ctx, x, y, w, h, label, time, primary = true) {
  ctx.save();
  const pulse = primary ? 0.5 + 0.5 * Math.sin(time * 3) : 0;
  if (primary) {
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, '#ffe9a3');
    grad.addColorStop(1, '#f0a94e');
    ctx.fillStyle = grad;
    ctx.shadowColor = `rgba(255,180,80,${0.45 + pulse * 0.3})`;
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 4;
  } else {
    ctx.fillStyle = 'rgba(30,42,68,0.95)';
  }
  ctx.strokeStyle = primary ? '#ffe9a3' : 'rgba(159,195,221,0.6)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 13);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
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
  dim(ctx, width, height, 0.42);
  embers(ctx, width, height, time);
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

  const titleGrad = ctx.createLinearGradient(0, 186, 0, 256);
  titleGrad.addColorStop(0, '#fff8e0');
  titleGrad.addColorStop(0.55, '#ffe9a3');
  titleGrad.addColorStop(1, '#e8a94e');
  ctx.fillStyle = titleGrad;
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 14;
  ctx.font = '700 84px Georgia, serif';
  try { ctx.letterSpacing = '3px'; } catch { /* older canvas */ }
  ctx.fillText('LANTERNDEEP', cx, 252);
  try { ctx.letterSpacing = '0px'; } catch { /* older canvas */ }
  // Ornamental rule under the title.
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,217,122,0.65)';
  ctx.lineWidth = 1.6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * 26, 268);
    ctx.lineTo(cx + side * 210, 268);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath();
  ctx.moveTo(cx, 260); ctx.lineTo(cx + 8, 268); ctx.lineTo(cx, 276); ctx.lineTo(cx - 8, 268);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 6;
  ctx.font = 'italic 600 23px Georgia, serif';
  ctx.fillStyle = '#ffd97a';
  ctx.fillText('eight mazes · one lantern · find the way out', cx, 300);
  ctx.restore();

  // How-to-play cards.
  const cards = [
    ['key', 'Find brass keys', 'Locked gates bar the way out.\nKeys hide in dead ends.'],
    ['star', 'Gather stars', 'Stars feed your lantern oil\nand swell your score.'],
    ['portal', 'Ride the portals', 'Swirling mouths fold the dark\nand shortcut the maze.'],
    ['moon', 'Mind the wisps', 'Shadow wisps snuff your flame.\nWrong turns burn oil.'],
  ];
  const cardW = 228;
  const gap = 16;
  const totalW = cards.length * cardW + (cards.length - 1) * gap;
  const startX = cx - totalW / 2;
  const cardY = Math.min(height - 320, 340);
  cards.forEach(([icon, title, body], i) => {
    const x = startX + i * (cardW + gap);
    panel(ctx, x, cardY, cardW, 132);
    cardIcon(ctx, icon, x + cardW / 2, cardY + 38, time);
    ctx.save();
    ctx.textAlign = 'center';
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
  ctx.fillText('WASD / arrows walk · click to pathfind · Space = lantern flare (stuns wisps) · map fills as you explore', cx, cardY + 252);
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
  dim(ctx, width, height, 0.48);
  embers(ctx, width, height, time, 60);
  const cx = width / 2;
  const cy = height / 2;
  const clear = game.lastClear;
  panel(ctx, cx - 270, cy - 252, 540, 504);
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
    ctx.fillStyle = lit ? '#5a4322' : 'rgba(120,140,175,0.35)';
    ctx.beginPath();
    ctx.roundRect(x - 13, cy - 100, 26, 36, 5);
    ctx.fill();
    if (lit) {
      ctx.fillStyle = '#ffe9a3';
      ctx.beginPath();
      ctx.roundRect(x - 9, cy - 95, 18, 26, 4);
      ctx.fill();
      ctx.fillStyle = '#fff8e0';
      ctx.beginPath();
      ctx.ellipse(x, cy - 82, 4.4, 7.5 + Math.sin(time * 9 + i * 2) * 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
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
    ['Map explored', `${Math.round(game.exploredFraction() * 100)}%`],
    ['Level score', `+${clear.gained}`],
    ['Total score', `${game.score}`],
  ];
  ctx.font = '600 19px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    const y = cy - 22 + i * 34;
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255,217,122,0.06)';
      ctx.beginPath();
      ctx.roundRect(cx - 208, y - 23, 416, 32, 8);
      ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#b9cbe8';
    ctx.fillText(label, cx - 190, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff3cf';
    ctx.fillText(value, cx + 190, y);
  });
  ctx.restore();
  const isLast = game.levelIndex + 1 >= LEVELS.length;
  const next = button(ctx, cx - 160, cy + 186, 320, 58,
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
