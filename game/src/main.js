// Lanterndeep boot and main loop: wires game state, renderer, input, sound,
// and particles together, and runs the title-screen attract mode where the
// lantern-bearer walks the maze on their own behind the title.

import { TILE } from './config.js';
import { Game } from './game-state.js';
import { Renderer } from './renderer.js';
import { Particles } from './particles.js';
import { SoundBank } from './audio-synth.js';
import { Input } from './input.js';
import { drawTitle, drawPause, drawLevelClear, drawLanternOut, drawVictory } from './screens.js';
import { shotFromUrl, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const renderer = new Renderer(canvas);
const particles = new Particles();
const sound = new SoundBank();
const shot = shotFromUrl();

function cellPixels(x, y) {
  return { x: (x + 0.5) * TILE, y: (y + 0.5) * TILE };
}

const game = new Game((type, data) => {
  const at = data.x !== undefined ? cellPixels(data.x, data.y) : null;
  switch (type) {
    case 'step':
      if (game.screen === 'playing') sound.step(data.deadEnd);
      break;
    case 'bump':
      sound.bump();
      break;
    case 'star':
      sound.star();
      particles.burst(at.x, at.y, '#ffd94d');
      particles.floatText(at.x, at.y - 26,
        data.combo >= 2 ? `+${data.gained} ★ chain x${data.combo}` : `+${data.gained} ★ oil`, '#ffd94d');
      statusLine.textContent = `Star gathered. ${game.starsGot} of ${game.maze.stars.length}.`;
      break;
    case 'key':
      sound.key();
      particles.burst(at.x, at.y, '#e3c169');
      particles.floatText(at.x, at.y - 26, '+KEY', '#e3c169');
      statusLine.textContent = 'Brass key found. Locked gates will open.';
      break;
    case 'gate':
      sound.gate();
      particles.spawn(at.x, at.y, { count: 34, colour: '#c9a45c', speed: 120, life: 1.1, gravity: 160 });
      particles.floatText(at.x, at.y - 30, '+250 GATE OPEN', '#ffe9a3');
      statusLine.textContent = 'The gate grinds open.';
      break;
    case 'portal': {
      sound.portal();
      const dest = cellPixels(data.destX, data.destY);
      particles.burst(at.x, at.y, `hsl(${data.hue}, 90%, 75%)`);
      particles.burst(dest.x, dest.y, `hsl(${data.hue}, 90%, 75%)`);
      statusLine.textContent = 'Portal taken.';
      break;
    }
    case 'wispHit':
      sound.wispHit();
      particles.burst(at.x, at.y, '#8a6fd4');
      particles.floatText(at.x, at.y - 30, '-14 OIL', '#ff8a8a');
      statusLine.textContent = 'A shadow wisp snuffed at your flame. Oil lost.';
      break;
    case 'flare':
      sound.flare();
      particles.spawn(at.x, at.y, { count: 60, colour: '#ffe9a3', speed: 260, life: 0.9, size: 3 });
      statusLine.textContent = data.stunned > 0 ? 'Flare! Wisps stunned.' : 'Lantern flare.';
      break;
    case 'levelClear':
      sound.levelClear();
      particles.confetti(at.x, at.y - 40, 520);
      statusLine.textContent = `${game.level.name} cleared.`;
      break;
    case 'lanternOut':
      sound.lanternOut();
      statusLine.textContent = 'The lantern is out.';
      break;
    case 'victory':
      sound.levelClear();
      statusLine.textContent = 'Dawn. All eight mazes cleared.';
      break;
    default:
      break;
  }
});

if (shot) {
  stageShot(game, shot);
  renderer.updateCamera(game, true);
} else {
  game.loadLevel(3, game.seedBase);
  game.screen = 'title';
  renderer.updateCamera(game, true);
}

function doAction(action) {
  sound.unlock();
  if (action === 'start') {
    sound.uiClick();
    game.startRun();
    renderer.updateCamera(game, true);
  } else if (action === 'next') {
    sound.uiClick();
    game.nextLevel();
    renderer.updateCamera(game, true);
  } else if (action === 'retry') {
    if (game.screen === 'playing' || game.screen === 'paused' || game.screen === 'lanternOut') {
      sound.uiClick();
      game.retryLevel();
      renderer.updateCamera(game, true);
    }
  } else if (action === 'resume') {
    if (game.screen === 'paused') game.screen = 'playing';
  } else if (action === 'title') {
    game.loadLevel(3, game.seedBase);
    game.screen = 'title';
    renderer.updateCamera(game, true);
  } else if (action === 'pause') {
    if (game.screen === 'playing') game.screen = 'paused';
    else if (game.screen === 'paused') game.screen = 'playing';
  } else if (action === 'mute') {
    const muted = sound.toggleMute();
    game.say(muted ? 'Sound off' : 'Sound on', 1.4);
  } else if (action === 'flare') {
    if (game.screen === 'playing') game.flare();
    else doAction('confirm');
  } else if (action === 'confirm') {
    if (game.screen === 'title' || game.screen === 'victory') doAction('start');
    else if (game.screen === 'levelClear') doAction('next');
    else if (game.screen === 'lanternOut') doAction('retry');
    else if (game.screen === 'paused') doAction('resume');
  }
}

const input = new Input(canvas, {
  onAnyGesture: () => sound.unlock(),
  onDirection: (dir) => {
    if (game.screen === 'playing') game.setDesiredDirection(dir);
  },
  onWalkTo: (screenX, screenY) => {
    if (game.screen !== 'playing') return;
    const cell = renderer.screenToCell(game, screenX, screenY);
    game.walkTo(cell.x, cell.y);
  },
  onAction: doAction,
});

window.addEventListener('resize', () => renderer.resize());

// Attract mode: on the title screen the bearer walks the solution path,
// lantern lit, so the game is already alive behind its name.
let attractIndex = 0;
function updateAttract(dt) {
  const path = game.maze.solution;
  if (!path || path.length < 2) return;
  const target = path[Math.min(attractIndex, path.length - 1)];
  game.player.desired = {
    x: Math.sign(target.x - Math.round(game.player.x)),
    y: Math.sign(target.y - Math.round(game.player.y)),
  };
  if (game.player.desired.x !== 0 && game.player.desired.y !== 0) {
    game.player.desired = { x: game.player.desired.x, y: 0 };
  }
  game.movePlayer(dt * 0.82);
  game.revealAroundPlayer();
  if (Math.round(game.player.x) === target.x && Math.round(game.player.y) === target.y) {
    attractIndex++;
    if (attractIndex >= path.length) {
      game.loadLevel(3, game.seedBase + Math.floor(Math.random() * 997));
      game.screen = 'title';
      attractIndex = 0;
      renderer.updateCamera(game, true);
    }
  }
}

let ambientTimer = 0;
function spawnAmbient(dt, time) {
  ambientTimer -= dt;
  if (ambientTimer > 0) return;
  ambientTimer = 0.09;
  const p = cellPixels(game.player.x, game.player.y);
  particles.spawn(p.x + 14, p.y - 6, {
    count: 1, colour: '#ffca6a', speed: 16, life: 1.1, size: 2.2, angle: -Math.PI / 2, spread: 0.9,
  });
  const exit = cellPixels(game.maze.exit.x, game.maze.exit.y);
  particles.spawn(exit.x + (Math.random() - 0.5) * 26, exit.y + 12, {
    count: 2, colour: '#ffe9a3', speed: 34, life: 1.5, size: 2.6, angle: -Math.PI / 2, spread: 0.5,
  });
  for (const portal of game.maze.portals) {
    for (const mouth of [{ x: portal.ax, y: portal.ay }, { x: portal.bx, y: portal.by }]) {
      const c = cellPixels(mouth.x, mouth.y);
      particles.spawn(c.x, c.y, {
        count: 1, colour: `hsl(${portal.hue}, 90%, 78%)`, speed: 26, life: 0.9, size: 2.4,
      });
    }
  }
  void time;
}

let heartbeatTimer = 0;
let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  const time = now / 1000;

  if (!shot) {
    if (game.screen === 'title') updateAttract(dt);
    game.update(dt);
  }
  if (!shot && game.screen === 'playing' && game.exitDistance() <= 7) {
    heartbeatTimer -= dt;
    if (heartbeatTimer <= 0) {
      heartbeatTimer = game.exitDistance() <= 3 ? 0.62 : 0.95;
      sound.heartbeat();
    }
  }
  spawnAmbient(dt, time);
  particles.update(dt);
  renderer.draw(game, time, particles);

  const ctx = renderer.ctx;
  let buttons = [];
  if (game.screen === 'playing') {
    buttons = [{ x: renderer.width - 196, y: renderer.height - 66, w: 178, h: 48, action: 'flare' }];
  }
  if (game.screen === 'title') buttons = drawTitle(ctx, renderer.width, renderer.height, time);
  else if (game.screen === 'paused') buttons = drawPause(ctx, renderer.width, renderer.height, time);
  else if (game.screen === 'levelClear') buttons = drawLevelClear(ctx, renderer.width, renderer.height, game, time);
  else if (game.screen === 'lanternOut') buttons = drawLanternOut(ctx, renderer.width, renderer.height, game, time);
  else if (game.screen === 'victory') buttons = drawVictory(ctx, renderer.width, renderer.height, game, time);
  input.setButtons(buttons);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
