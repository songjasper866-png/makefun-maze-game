// Game state and rules: screens, the player, shadow wisps, lantern oil,
// scoring, and everything that happens when the player reaches a cell.
// Rendering and input live elsewhere; this module only advances the world
// and reports events (star, key, gate, portal, wisp, clear...) via a hook.

import {
  LEVELS, PLAYER_SPEED, WISP_SPEED, SIGHT_RADIUS,
  OIL_START, OIL_DRAIN, OIL_PER_STAR, WISP_TOUCH_OIL,
  SCORE_STAR, SCORE_KEY, SCORE_GATE, SCORE_LEVEL,
} from './config.js';
import { generateMaze, isWalkable, bfsPath, lockedGateCells, cellKey } from './maze-generator.js';
import { seedFromString } from './random.js';

export class Game {
  constructor(onEvent) {
    this.onEvent = onEvent || (() => {});
    this.screen = 'title';
    this.levelIndex = 0;
    this.score = 0;
    this.totalTime = 0;
    this.totalStars = 0;
    this.seedBase = (Date.now() % 100000) + 7;
    this.loadLevel(0, this.seedBase);
    this.screen = 'title';
  }

  loadLevel(index, seed) {
    this.levelIndex = index;
    const level = LEVELS[index % LEVELS.length];
    this.level = level;
    this.maze = generateMaze(level, seedFromString(`lanterndeep-${seed}-${index}`));
    this.player = {
      x: this.maze.start.x,
      y: this.maze.start.y,
      dir: { x: 1, y: 0 },
      desired: null,
      moving: false,
      walkPhase: 0,
      cellX: this.maze.start.x,
      cellY: this.maze.start.y,
      invulnerable: 0,
      path: null,
      pathTarget: null,
    };
    this.explored = new Set();
    this.keysHeld = 0;
    this.starsGot = 0;
    this.steps = 0;
    this.levelTime = 0;
    this.oil = OIL_START;
    this.shake = 0;
    this.toast = null;
    this.toastTime = 0;
    this.portalCooldown = 0;
    this.wisps = this.spawnWisps(level.wisps);
    this.revealAroundPlayer();
    this.say(`${level.name} — find the way out`, 3.2);
  }

  spawnWisps(count) {
    const wisps = [];
    const far = this.maze.deadEnds
      .filter((c) => Math.abs(c.x - this.maze.start.x) + Math.abs(c.y - this.maze.start.y) > this.maze.size * 0.7)
      .sort((a, b) => (b.x + b.y) - (a.x + a.y));
    for (let i = 0; i < count && i < far.length; i++) {
      const cell = far[Math.floor((i * far.length) / Math.max(1, count))];
      wisps.push({
        x: cell.x, y: cell.y, homeX: cell.x, homeY: cell.y,
        path: null, repathIn: Math.random() * 0.4, phase: Math.random() * Math.PI * 2,
      });
    }
    return wisps;
  }

  startRun() {
    this.score = 0;
    this.totalTime = 0;
    this.totalStars = 0;
    this.seedBase = (Date.now() % 100000) + 7;
    this.loadLevel(0, this.seedBase);
    this.screen = 'playing';
  }

  nextLevel() {
    if (this.levelIndex + 1 >= LEVELS.length) {
      this.screen = 'victory';
      this.onEvent('victory', {});
      return;
    }
    this.loadLevel(this.levelIndex + 1, this.seedBase);
    this.screen = 'playing';
  }

  retryLevel() {
    this.loadLevel(this.levelIndex, this.seedBase + 131);
    this.screen = 'playing';
  }

  say(text, seconds = 2.4) {
    this.toast = text;
    this.toastTime = seconds;
  }

  // Click-to-walk: pathfind to a corridor cell. A locked gate counts as
  // passable while the player carries a key, so one click can plan through it.
  walkTo(cellX, cellY) {
    if (this.screen !== 'playing') return;
    const blocked = this.keysHeld > 0 ? null : lockedGateCells(this.maze);
    const from = { x: Math.round(this.player.x), y: Math.round(this.player.y) };
    const path = bfsPath(this.maze.grid, this.maze.size, from, { x: cellX, y: cellY }, blocked);
    if (path && path.length > 1) {
      this.player.path = path.slice(1);
      this.player.pathTarget = { x: cellX, y: cellY };
    }
  }

  setDesiredDirection(dir) {
    this.player.desired = dir;
    this.player.path = null;
    this.player.pathTarget = null;
  }

  update(dt) {
    if (this.toastTime > 0) this.toastTime -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.4);
    if (this.screen !== 'playing') return;

    this.levelTime += dt;
    this.totalTime += dt;
    this.oil -= OIL_DRAIN * dt;
    if (this.player.invulnerable > 0) this.player.invulnerable -= dt;
    if (this.portalCooldown > 0) this.portalCooldown -= dt;
    if (this.oil <= 0) {
      this.oil = 0;
      this.screen = 'lanternOut';
      this.onEvent('lanternOut', {});
      return;
    }
    this.movePlayer(dt);
    this.moveWisps(dt);
    this.revealAroundPlayer();
  }

  movePlayer(dt) {
    const p = this.player;
    // Follow a click-to-walk path by steering the desired direction.
    if (p.path && p.path.length > 0) {
      const next = p.path[0];
      if (Math.round(p.x) === next.x && Math.round(p.y) === next.y
        && Math.abs(p.x - next.x) < 0.08 && Math.abs(p.y - next.y) < 0.08) {
        p.path.shift();
      }
      if (p.path.length > 0) {
        const target = p.path[0];
        p.desired = { x: Math.sign(target.x - Math.round(p.x)), y: Math.sign(target.y - Math.round(p.y)) };
        if (p.desired.x !== 0 && p.desired.y !== 0) p.desired = { x: p.desired.x, y: 0 };
      } else {
        p.pathTarget = null;
        p.desired = null; // arrived: stop instead of drifting into a wall
      }
    }

    const speed = PLAYER_SPEED * dt;
    p.moving = false;
    if (!p.desired && !p.path) return; // stand still until steered

    // Turning: allowed near a cell centre when the new corridor is open
    // (or holds a gate the player can unlock).
    if (p.desired && (p.desired.x !== p.dir.x || p.desired.y !== p.dir.y)) {
      const cx = Math.round(p.x);
      const cy = Math.round(p.y);
      const nearCentre = Math.abs(p.x - cx) < 0.16 && Math.abs(p.y - cy) < 0.16;
      const reversing = p.desired.x === -p.dir.x && p.desired.y === -p.dir.y;
      if (reversing || (nearCentre && this.canEnter(cx + p.desired.x, cy + p.desired.y))) {
        if (!reversing) {
          p.x = cx;
          p.y = cy;
        }
        p.dir = { ...p.desired };
      }
    }

    // Advance, clamping at the centre of the last open cell before a wall.
    const aheadX = Math.round(p.x + p.dir.x * 0.51);
    const aheadY = Math.round(p.y + p.dir.y * 0.51);
    if (this.canEnter(aheadX, aheadY) || (Math.round(p.x) === aheadX && Math.round(p.y) === aheadY)) {
      p.x += p.dir.x * speed;
      p.y += p.dir.y * speed;
      p.moving = true;
      p.walkPhase += dt * 11;
    } else {
      const cx = Math.round(p.x);
      const cy = Math.round(p.y);
      const distToCentre = Math.abs((cx - p.x) * p.dir.x + (cy - p.y) * p.dir.y);
      if (distToCentre > 0.001
        && (Math.sign(cx - p.x) === p.dir.x && p.dir.x !== 0
          || Math.sign(cy - p.y) === p.dir.y && p.dir.y !== 0)) {
        const step = Math.min(speed, distToCentre);
        p.x += p.dir.x * step;
        p.y += p.dir.y * step;
        p.moving = step > 0.0001;
        if (p.moving) p.walkPhase += dt * 11;
      }
      if (!p.moving && p.desired && p.desired.x === p.dir.x && p.desired.y === p.dir.y) {
        this.onEvent('bump', { x: p.x, y: p.y });
        p.desired = null;
      }
    }

    // Entering a new cell: count the step and resolve what stands there.
    const cellX = Math.round(p.x);
    const cellY = Math.round(p.y);
    if (cellX !== p.cellX || cellY !== p.cellY) {
      p.cellX = cellX;
      p.cellY = cellY;
      this.steps++;
      const deadEnd = this.maze.deadEnds.some((e) => e.x === cellX && e.y === cellY);
      this.onEvent('step', { x: cellX, y: cellY, deadEnd });
      this.enterCell(cellX, cellY);
    }
  }

  canEnter(x, y) {
    if (isWalkable(this.maze, x, y)) return true;
    const gate = this.maze.gates.find((g) => g.x === x && g.y === y && !g.open);
    return Boolean(gate && this.keysHeld > 0);
  }

  enterCell(x, y) {
    const maze = this.maze;
    const gate = maze.gates.find((g) => g.x === x && g.y === y && !g.open);
    if (gate && this.keysHeld > 0) {
      gate.open = true;
      this.shake = Math.max(this.shake, 0.55);
      this.keysHeld--;
      this.score += SCORE_GATE;
      this.say('The gate grinds open');
      this.onEvent('gate', { x, y });
    }
    const key = maze.keys.find((k) => !k.taken && k.x === x && k.y === y);
    if (key) {
      key.taken = true;
      this.keysHeld++;
      this.score += SCORE_KEY;
      this.say('A brass key! Gates will open for you');
      this.onEvent('key', { x, y });
    }
    const star = maze.stars.find((s) => !s.taken && s.x === x && s.y === y);
    if (star) {
      star.taken = true;
      this.starsGot++;
      this.totalStars++;
      this.score += SCORE_STAR;
      this.oil = Math.min(OIL_START, this.oil + OIL_PER_STAR);
      this.onEvent('star', { x, y });
    }
    if (this.portalCooldown <= 0) {
      for (const portal of maze.portals) {
        const atA = portal.ax === x && portal.ay === y;
        const atB = portal.bx === x && portal.by === y;
        if (atA || atB) {
          const dest = atA ? { x: portal.bx, y: portal.by } : { x: portal.ax, y: portal.ay };
          this.onEvent('portal', { x, y, destX: dest.x, destY: dest.y, hue: portal.hue });
          this.player.x = dest.x;
          this.player.y = dest.y;
          this.player.cellX = dest.x;
          this.player.cellY = dest.y;
          this.player.path = null;
          this.player.pathTarget = null;
          this.portalCooldown = 1.2;
          this.say('The portal folds the dark');
          this.revealAroundPlayer();
          break;
        }
      }
    }
    if (x === maze.exit.x && y === maze.exit.y) {
      this.clearLevel();
    }
  }

  clearLevel() {
    const timeBonus = Math.max(0, Math.round(this.oil)) * 10;
    const stepBonus = Math.max(0, (this.maze.parSteps * 2 - this.steps)) * 5;
    this.lastClear = {
      time: this.levelTime,
      steps: this.steps,
      par: this.maze.parSteps,
      stars: this.starsGot,
      starsTotal: this.maze.stars.length,
      oilLeft: Math.round(this.oil),
      gained: SCORE_LEVEL + timeBonus + stepBonus,
      rating: this.oil > 45 && this.starsGot >= this.maze.stars.length * 0.6 ? 3
        : this.oil > 20 ? 2 : 1,
    };
    this.score += this.lastClear.gained;
    this.screen = 'levelClear';
    this.onEvent('levelClear', { x: this.maze.exit.x, y: this.maze.exit.y });
  }

  moveWisps(dt) {
    const p = this.player;
    for (const wisp of this.wisps) {
      wisp.phase += dt * 3;
      wisp.repathIn -= dt;
      if (wisp.repathIn <= 0) {
        wisp.repathIn = 0.45;
        // Wisps drift through locked gates but not through stone.
        const path = bfsPath(this.maze.grid, this.maze.size,
          { x: Math.round(wisp.x), y: Math.round(wisp.y) },
          { x: Math.round(p.x), y: Math.round(p.y) }, null);
        wisp.path = path ? path.slice(1) : null;
      }
      if (wisp.path && wisp.path.length > 0) {
        const target = wisp.path[0];
        const dx = target.x - wisp.x;
        const dy = target.y - wisp.y;
        const dist = Math.hypot(dx, dy);
        const step = WISP_SPEED * dt;
        if (dist < step) {
          wisp.x = target.x;
          wisp.y = target.y;
          wisp.path.shift();
        } else {
          wisp.x += (dx / dist) * step;
          wisp.y += (dy / dist) * step;
        }
      }
      const touch = Math.hypot(wisp.x - p.x, wisp.y - p.y);
      if (touch < 0.55 && p.invulnerable <= 0) {
        p.invulnerable = 2.2;
        this.oil -= WISP_TOUCH_OIL;
        this.shake = 1;
        wisp.x = wisp.homeX;
        wisp.y = wisp.homeY;
        wisp.path = null;
        this.say('A shadow wisp snuffs at your flame!');
        this.onEvent('wispHit', { x: p.x, y: p.y });
      }
    }
  }

  revealAroundPlayer() {
    const p = this.player;
    const radius = Math.ceil(SIGHT_RADIUS);
    const cx = Math.round(p.x);
    const cy = Math.round(p.y);
    for (let y = cy - radius; y <= cy + radius; y++) {
      for (let x = cx - radius; x <= cx + radius; x++) {
        if (x < 0 || y < 0 || x >= this.maze.size || y >= this.maze.size) continue;
        if (Math.hypot(x - p.x, y - p.y) <= SIGHT_RADIUS) {
          this.explored.add(cellKey(x, y));
        }
      }
    }
  }

  exploredFraction() {
    let floors = 0;
    for (let i = 0; i < this.maze.grid.length; i++) {
      if (this.maze.grid[i] === 0) floors++;
    }
    let seen = 0;
    for (const key of this.explored) {
      const [x, y] = key.split(',').map(Number);
      if (this.maze.grid[y * this.maze.size + x] === 0) seen++;
    }
    return floors === 0 ? 0 : seen / floors;
  }
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}
