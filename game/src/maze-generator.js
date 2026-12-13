// Maze generation: a recursive-backtracker labyrinth, braided with loops, then
// dressed with an exit, locked gates and their keys, portal pairs, and stars.
// Placement is solvability-aware: key i always lies in the region reachable
// before gate i, so no level can lock the player out of its own exit.

import { DIRECTIONS } from './config.js';
import { makeRandom } from './random.js';

export const WALL = 1;
export const FLOOR = 0;

export function cellKey(x, y) {
  return `${x},${y}`;
}

export function generateMaze(level, seed) {
  const rng = makeRandom(seed);
  const size = level.size;
  const grid = new Uint8Array(size * size).fill(WALL);
  const at = (x, y) => grid[y * size + x];
  const carve = (x, y) => { grid[y * size + x] = FLOOR; };

  // Recursive backtracker over the odd-coordinate cell lattice.
  const stack = [{ x: 1, y: 1 }];
  carve(1, 1);
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = DIRECTIONS
      .map((d) => ({ x: cell.x + d.x * 2, y: cell.y + d.y * 2, wx: cell.x + d.x, wy: cell.y + d.y }))
      .filter((c) => c.x > 0 && c.y > 0 && c.x < size - 1 && c.y < size - 1 && at(c.x, c.y) === WALL);
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const next = rng.pick(options);
    carve(next.wx, next.wy);
    carve(next.x, next.y);
    stack.push({ x: next.x, y: next.y });
  }

  // Braiding: knock through some dead-end walls so wrong turns loop back
  // instead of always ending, which is what makes route tools matter.
  const deadEnds = findDeadEnds(grid, size);
  for (const cell of rng.shuffle(deadEnds)) {
    if (rng.next() > level.braid) continue;
    const walls = DIRECTIONS
      .map((d) => ({ x: cell.x + d.x, y: cell.y + d.y, beyond: { x: cell.x + d.x * 2, y: cell.y + d.y * 2 } }))
      .filter((c) => c.beyond.x > 0 && c.beyond.y > 0 && c.beyond.x < size - 1 && c.beyond.y < size - 1
        && at(c.x, c.y) === WALL && at(c.beyond.x, c.beyond.y) === FLOOR);
    if (walls.length > 0) {
      const hole = rng.pick(walls);
      carve(hole.x, hole.y);
    }
  }

  const start = { x: 1, y: 1 };
  const distances = bfsDistances(grid, size, start, null);
  const exit = farthestCell(distances, size);
  const solution = bfsPath(grid, size, start, exit, null);

  const maze = {
    size,
    grid,
    start,
    exit,
    solution,
    gates: [],          // [{x, y, open}] locked doors on the solution path
    keys: [],           // [{x, y, taken}]
    portals: [],        // [{ax, ay, bx, by, hue}] pairs that swap the player
    stars: [],          // [{x, y, taken, phase}]
    deadEnds: findDeadEnds(grid, size),
    parSteps: solution.length - 1,
  };

  placeGatesAndKeys(maze, level, rng);
  placePortals(maze, level, rng);
  placeStars(maze, level, rng);
  return maze;
}

function findDeadEnds(grid, size) {
  const ends = [];
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      if (grid[y * size + x] !== FLOOR) continue;
      let neighbours = 0;
      for (const d of DIRECTIONS) {
        if (grid[(y + d.y) * size + (x + d.x)] === FLOOR) neighbours++;
      }
      if (neighbours === 1) ends.push({ x, y });
    }
  }
  return ends;
}

// Breadth-first distances over floor cells; `blocked` is a Set of "x,y" keys
// treated as walls (locked gates), or null for the open maze.
export function bfsDistances(grid, size, from, blocked) {
  const dist = new Int32Array(size * size).fill(-1);
  const queue = [from];
  dist[from.y * size + from.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    const d = dist[cell.y * size + cell.x];
    for (const dir of DIRECTIONS) {
      const nx = cell.x + dir.x;
      const ny = cell.y + dir.y;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      if (grid[ny * size + nx] !== FLOOR || dist[ny * size + nx] !== -1) continue;
      if (blocked && blocked.has(cellKey(nx, ny))) continue;
      dist[ny * size + nx] = d + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

export function bfsPath(grid, size, from, to, blocked) {
  const dist = bfsDistances(grid, size, from, blocked);
  if (dist[to.y * size + to.x] === -1) return null;
  const path = [{ x: to.x, y: to.y }];
  let cell = to;
  while (!(cell.x === from.x && cell.y === from.y)) {
    const d = dist[cell.y * size + cell.x];
    const step = DIRECTIONS
      .map((dir) => ({ x: cell.x + dir.x, y: cell.y + dir.y }))
      .find((c) => c.x >= 0 && c.y >= 0 && c.x < size && c.y < size && dist[c.y * size + c.x] === d - 1);
    if (!step) return null;
    path.push(step);
    cell = step;
  }
  return path.reverse();
}

function farthestCell(distances, size) {
  let best = { x: 1, y: 1 };
  let bestDist = -1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = distances[y * size + x];
      if (d > bestDist) {
        bestDist = d;
        best = { x, y };
      }
    }
  }
  return best;
}

function placeGatesAndKeys(maze, level, rng) {
  const { size, grid, start, solution } = maze;
  const onSolution = new Set(solution.map((c) => cellKey(c.x, c.y)));

  // Gates stand on the solution path, spread along its length, never beside
  // the start or the exit itself. A gate prefers a chokepoint — a cell whose
  // removal disconnects start from exit — so braided loops cannot simply
  // walk around the lock and make the key pointless.
  const gateCells = [];
  for (let i = 0; i < level.gates; i++) {
    const fraction = (i + 1) / (level.gates + 1);
    const ideal = Math.floor(solution.length * fraction);
    let best = null;
    for (let index = 3; index < solution.length - 2; index++) {
      if (gateCells.some((g) => Math.abs(g.index - index) < 4)) continue;
      const cell = solution[index];
      const blocked = new Set(gateCells.map((g) => cellKey(g.x, g.y)));
      blocked.add(cellKey(cell.x, cell.y));
      const dist = bfsDistances(grid, size, start, blocked);
      const chokepoint = dist[maze.exit.y * size + maze.exit.x] === -1;
      const score = Math.abs(index - ideal) - (chokepoint ? 1000 : 0);
      if (!best || score < best.score) best = { x: cell.x, y: cell.y, index, score };
    }
    if (best) gateCells.push({ x: best.x, y: best.y, index: best.index, open: false });
  }
  maze.gates = gateCells;

  // Key i hides in the region reachable with gates i..end still locked (the
  // earlier gates assumed open), preferring dead ends off the solution path:
  // the detour is the price of the door.
  const used = new Set([cellKey(start.x, start.y), cellKey(maze.exit.x, maze.exit.y)]);
  for (const gate of gateCells) used.add(cellKey(gate.x, gate.y));

  for (let i = 0; i < level.keys; i++) {
    const locked = new Set(gateCells.slice(Math.min(i, gateCells.length)).map((g) => cellKey(g.x, g.y)));
    const dist = bfsDistances(grid, size, start, locked.size > 0 ? locked : null);
    const candidates = [];
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        if (grid[y * size + x] !== FLOOR || used.has(cellKey(x, y))) continue;
        const d = dist[y * size + x];
        if (d < 6) continue;
        const isDeadEnd = maze.deadEnds.some((e) => e.x === x && e.y === y);
        const score = d + (isDeadEnd ? 40 : 0) + (onSolution.has(cellKey(x, y)) ? -25 : 12) + rng.next() * 18;
        candidates.push({ x, y, score });
      }
    }
    candidates.sort((a, b) => b.score - a.score);
    let chosen = candidates[0];
    if (!chosen) {
      // The region before this gate is small: take its farthest reachable
      // floor cell rather than risk an unreachable fallback.
      let farDist = -1;
      for (let y = 1; y < size - 1; y++) {
        for (let x = 1; x < size - 1; x++) {
          if (grid[y * size + x] !== FLOOR || used.has(cellKey(x, y))) continue;
          const d = dist[y * size + x];
          if (d > farDist) {
            farDist = d;
            chosen = { x, y };
          }
        }
      }
    }
    if (!chosen) chosen = { x: start.x, y: start.y };
    maze.keys.push({ x: chosen.x, y: chosen.y, taken: false });
    used.add(cellKey(chosen.x, chosen.y));
  }
  maze.keyCells = used;
}

function placePortals(maze, level, rng) {
  const { size, grid } = maze;
  const used = maze.keyCells;
  const floors = [];
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      if (grid[y * size + x] === FLOOR && !used.has(cellKey(x, y))) floors.push({ x, y });
    }
  }
  // A portal mouth teleports whoever steps on it, so it must never sit on a
  // corridor the player needs to walk through: reject cells whose removal
  // would cut the start off from the exit or from any key.
  const safe = floors.filter((cell) => {
    const blocked = new Set([cellKey(cell.x, cell.y)]);
    const dist = bfsDistances(grid, size, maze.start, blocked);
    if (dist[maze.exit.y * size + maze.exit.x] === -1) return false;
    return maze.keys.every((k) => dist[k.y * size + k.x] !== -1);
  });
  const shuffled = rng.shuffle(safe.length >= 8 ? safe : floors);
  for (let i = 0; i < level.portals && shuffled.length > 8; i++) {
    const a = shuffled.pop();
    // The far mouth: the shuffled cell farthest from a, so a portal is a shortcut.
    let farIndex = 0;
    let farDist = -1;
    shuffled.forEach((cell, index) => {
      const d = Math.abs(cell.x - a.x) + Math.abs(cell.y - a.y);
      if (d > farDist) {
        farDist = d;
        farIndex = index;
      }
    });
    const b = shuffled.splice(farIndex, 1)[0];
    maze.portals.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, hue: [265, 190, 320][i % 3] });
    used.add(cellKey(a.x, a.y));
    used.add(cellKey(b.x, b.y));
  }
}

function placeStars(maze, level, rng) {
  const { size, grid } = maze;
  const used = maze.keyCells;
  const candidates = [];
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      if (grid[y * size + x] !== FLOOR || used.has(cellKey(x, y))) continue;
      const isDeadEnd = maze.deadEnds.some((e) => e.x === x && e.y === y);
      candidates.push({ x, y, weight: (isDeadEnd ? 3 : 1) + rng.next() * 2 });
    }
  }
  candidates.sort((a, b) => b.weight - a.weight);
  const chosen = [];
  for (const cell of candidates) {
    if (chosen.length >= level.stars) break;
    if (chosen.some((c) => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) < 3)) continue;
    chosen.push(cell);
  }
  maze.stars = chosen.map((cell) => ({ x: cell.x, y: cell.y, taken: false, phase: rng.next() * Math.PI * 2 }));
}

// Is a cell walkable right now? Walls never are; a locked gate is not until
// it has been opened with a key.
export function isWalkable(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.size || y >= maze.size) return false;
  if (maze.grid[y * maze.size + x] !== FLOOR) return false;
  const gate = maze.gates.find((g) => g.x === x && g.y === y);
  return !gate || gate.open;
}

export function lockedGateCells(maze) {
  return new Set(maze.gates.filter((g) => !g.open).map((g) => cellKey(g.x, g.y)));
}
