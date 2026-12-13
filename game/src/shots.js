// Screenshot setups: ?shot=cover|title|deep|clear&seed=N stages the game in a
// deterministic, photogenic state — mid-descent, map half-filled, lantern lit —
// so the entry's screenshots are real renders of the game's own code.

import { bfsDistances, cellKey } from './maze-generator.js';

export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  return { shot, seed: Number(params.get('seed') || 7) };
}

// Reveal the maze the way real play would: everything within `reach` steps of
// the start, plus the lantern's circle around wherever the player stands.
function revealExplored(game, reach) {
  const dist = bfsDistances(game.maze.grid, game.maze.size, game.maze.start, null);
  game.explored = new Set();
  for (let y = 0; y < game.maze.size; y++) {
    for (let x = 0; x < game.maze.size; x++) {
      if (dist[y * game.maze.size + x] >= 0 && dist[y * game.maze.size + x] <= reach) {
        game.explored.add(cellKey(x, y));
      }
    }
  }
  game.revealAroundPlayer();
}

function standOnSolution(game, fraction) {
  const path = game.maze.solution;
  const index = Math.min(path.length - 2, Math.floor(path.length * fraction));
  const cell = path[index];
  const next = path[index + 1];
  game.player.x = cell.x + (next.x - cell.x) * 0.45;
  game.player.y = cell.y + (next.y - cell.y) * 0.45;
  game.player.cellX = cell.x;
  game.player.cellY = cell.y;
  game.player.dir = { x: Math.sign(next.x - cell.x), y: Math.sign(next.y - cell.y) };
  game.player.moving = true;
  game.player.walkPhase = 2.2;
  return index;
}

function layTrail(game, index) {
  game.trail = [];
  const path = game.maze.solution;
  for (let i = Math.max(0, index - 26); i <= index && i < path.length; i++) {
    game.trail.push({ x: path[i].x, y: path[i].y, age: (index - i) * 0.22 });
  }
}

function dressStats(game, { time, steps, stars, keys, oil, score }) {
  game.levelTime = time;
  game.totalTime = time * 2.6;
  game.steps = steps;
  game.oil = oil;
  game.score = score;
  game.keysHeld = keys;
  game.starsGot = 0;
  for (const star of game.maze.stars) {
    if (game.starsGot < stars && game.explored.has(cellKey(star.x, star.y))) {
      star.taken = true;
      game.starsGot++;
    }
  }
}

export function stageShot(game, { shot, seed }) {
  game.seedBase = seed;
  if (shot === 'title') {
    game.loadLevel(3, seed);
    standOnSolution(game, 0.42);
    revealExplored(game, 46);
    game.screen = 'title';
    return;
  }
  if (shot === 'cover') {
    // Violet Deep, mid-descent panorama: map half-lit, exit pillar in frame,
    // a wisp closing in — the whole game readable in one still.
    game.loadLevel(3, seed);
    const index = standOnSolution(game, 0.8);
    revealExplored(game, Math.floor(index * 0.78));
    if (game.maze.gates[0]) game.maze.gates[0].open = true;
    if (game.maze.keys[0]) game.maze.keys[0].taken = true;
    layTrail(game, index);
    dressStats(game, { time: 107, steps: 148, stars: 5, keys: 1, oil: 68, score: 2450 });
    game.say('The way out is close — mind the wisp', 99);
    game.screen = 'playing';
    return;
  }
  if (shot === 'deep') {
    // The Gilded Dark, late and desperate: a wisp at the bearer's shoulder,
    // oil under 20%, red closing in — the stakes in one frame.
    game.loadLevel(6, seed);
    const index = standOnSolution(game, 0.72);
    revealExplored(game, Math.floor(index * 1.25));
    if (game.maze.gates[0]) game.maze.gates[0].open = true;
    if (game.maze.gates[1]) game.maze.gates[1].open = true;
    layTrail(game, index);
    dressStats(game, { time: 203, steps: 264, stars: 9, keys: 1, oil: 24, score: 8120 });
    if (game.wisps[0]) {
      game.wisps[0].x = game.player.x + 1.6;
      game.wisps[0].y = game.player.y - 0.4;
      game.wisps[0].phase = 1.2;
      game.wisps[0].stun = 2.2;
    }
    game.flareTime = 1.9;
    game.combo = 3;
    game.comboTimer = 5;
    game.say('Flare! The wisp recoils', 99);
    game.screen = 'playing';
    return;
  }
  if (shot === 'gate') {
    // The Sunken Choir: bearer at a locked gate, key in hand, portal swirling
    // nearby — the lock-and-key loop in one frame.
    game.loadLevel(4, seed);
    const gate = game.maze.gates[0];
    const path = game.maze.solution;
    let gi = path.findIndex((c) => gate && c.x === gate.x && c.y === gate.y);
    if (gi < 4) gi = Math.floor(path.length * 0.55);
    const cell = path[Math.max(0, gi - 3)];
    const next = path[Math.max(0, gi - 3) + 1] || cell;
    game.player.x = cell.x;
    game.player.y = cell.y;
    game.player.cellX = cell.x;
    game.player.cellY = cell.y;
    game.player.dir = { x: Math.sign(next.x - cell.x) || 1, y: Math.sign(next.y - cell.y) };
    game.player.moving = true;
    game.player.walkPhase = 2.2;
    revealExplored(game, Math.floor(gi * 0.9));
    dressStats(game, { time: 96, steps: 121, stars: 2, keys: 2, oil: 64, score: 2980 });
    game.say('A brass key! The gate will open', 99);
    game.screen = 'playing';
    return;
  }
  if (shot === 'clear') {
    game.loadLevel(2, seed);
    standOnSolution(game, 0.9);
    revealExplored(game, 999);
    game.levelTime = 96;
    game.steps = 121;
    game.oil = 57;
    game.starsGot = 7;
    game.score = 3980;
    game.clearLevel();
    return;
  }
  game.screen = 'title';
}
