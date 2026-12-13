// Game state and rules: screens, the player, shadow wisps, lantern oil,
// scoring, and everything that happens when the player reaches a cell.
// Rendering and input live elsewhere; this module only advances the world
// and reports events (star, key, gate, portal, wisp, clear...) via a hook.

import {
  LEVELS, PLAYER_SPEED, WISP_SPEED, SIGHT_RADIUS,
  OIL_START, OIL_DRAIN, OIL_PER_STAR, WISP_TOUCH_OIL,
  SCORE_STAR, SCORE_KEY, SCORE_GATE, SCORE_LEVEL,
  FLARE_COST, FLARE_TIME, FLARE_RADIUS, FLARE_STUN, COMBO_WINDOW,
} from './config.js';
import { generateMaze, isWalkable, bfsPath, bfsDistances, lockedGateCells, cellKey } from './maze-generator.js';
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
    this.portalGuard = null; // dest cell that must be left before portals re-arm
    this.flareTime = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.trail = []; // fading light footprints {x, y, age}
    this.introTime = 0;
    this.exitDistances = bfsDistances(this.maze.grid, this.maze.size, this.maze.exit, null);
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
        path: null, repathIn: Math.random() * 0.4, phase: Math.random() * Math.PI * 2, stun: 0,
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
    this.introTime = 2.8;
  }

  nextLevel() {
    if (this.levelIndex + 1 >= LEVELS.length) {
      this.screen = 'victory';
      this.onEvent('victory', {});
      return;
    }
    this.loadLevel(this.levelIndex + 1, this.seedBase);
    this.screen = 'playing';
    this.introTime = 2.8;
  }

  retryLevel() {
    this.loadLevel(this.levelIndex, this.seedBase + 131);
    this.screen = 'playing';
    this.introTime = 2.8;
  }

  say(text, seconds = 2.4) {
    this.toast = text;
    this.toastTime = seconds;
  }

  sightRadius() {
    return SIGHT_RADIUS + (this.flareTime > 0 ? FLARE_RADIUS * Math.min(1, this.flareTime) : 0);
  }

  exitDistance() {
    const d = this.exitDistances[Math.round(this.player.y) * this.maze.size + Math.round(this.player.x)];
    return d === -1 ? 999 : d;
  }

  // Lantern flare: burn oil to flood the dark with light for a few seconds.
  // Wisps caught in the glare recoil, stunned — a panic button with a price.
  flare() {
    if (this.screen !== 'playing' || this.flareTime > 0) return false;
    if (this.oil <= FLARE_COST + 2) {
      this.say('Too little oil to flare');
      return false;
    }
    this.oil -= FLARE_COST;
    this.flareTime = FLARE_TIME;
    let stunned = 0;
    for (const wisp of this.wisps) {
      if (Math.hypot(wisp.x - this.player.x, wisp.y - this.player.y) <= this.sightRadius()) {
        wisp.stun = FLARE_STUN;
        stunned++;
      }
    }
    this.revealAroundPlayer();
    this.say(stunned > 0 ? 'Flare! The wisps recoil' : 'The lantern flares');
    this.onEvent('flare', { x: this.player.x, y: this.player.y, stunned });
    return true;
  }

  // Click-to-walk: pathfind to a corridor cell. A locked gate counts as
  // passable while the player carries a key, so one click can plan through it.
  walkTo(cellX, cellY) {
    if (this.screen !== 'playing') return;
    const from = { x: Math.round(this.player.x), y: Math.round(this.player.y) };
    const path = this.portalAwarePath(from, { x: cellX, y: cellY })
      || this.gateFrontPath(from, { x: cellX, y: cellY });
    if (path && path.length > 1) {
      this.player.path = path.slice(1);
      this.player.pathTarget = { x: cellX, y: cellY };
    }
  }

  // BFS that understands portals: stepping on a mouth lands on its pair, so
  // a click route can ride a portal shortcut instead of being hijacked by
  // one. Locked gates are walls unless a key is held. Returns cells from
  // `from` to `to` inclusive (portal mouth and its far side both listed).
  portalAwarePath(from, to) {
    const { size, grid } = this.maze;
    if (to.x < 0 || to.y < 0 || to.x >= size || to.y >= size) return null;
    if (grid[to.y * size + to.x] !== 0) return null;
    const gateBlocked = this.keysHeld > 0 ? null : lockedGateCells(this.maze);
    const portalTo = new Map();
    for (const portal of this.maze.portals) {
      portalTo.set(cellKey(portal.ax, portal.ay), { x: portal.bx, y: portal.by });
      portalTo.set(cellKey(portal.bx, portal.by), { x: portal.ax, y: portal.ay });
    }
    const prev = new Map([[cellKey(from.x, from.y), null]]);
    const queue = [from];
    while (queue.length > 0) {
      const cell = queue.shift();
      if (cell.x === to.x && cell.y === to.y) {
        const route = [];
        for (let c = cell; c; c = prev.get(cellKey(c.x, c.y))) route.push(c);
        return route.reverse();
      }
      for (const dir of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
        const nx = cell.x + dir.x;
        const ny = cell.y + dir.y;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
        if (grid[ny * size + nx] !== 0) continue;
        if (gateBlocked && gateBlocked.has(cellKey(nx, ny))) continue;
        let landing = { x: nx, y: ny };
        const mouth = { x: nx, y: ny };
        const dest = portalTo.get(cellKey(nx, ny));
        const isTarget = nx === to.x && ny === to.y;
        if (dest && !isTarget) landing = dest;
        if (prev.has(cellKey(landing.x, landing.y))) continue;
        if (dest && !isTarget) {
          // Record the mouth so the walker steps onto it and teleports.
          if (!prev.has(cellKey(mouth.x, mouth.y))) prev.set(cellKey(mouth.x, mouth.y), cell);
          prev.set(cellKey(landing.x, landing.y), mouth);
        } else {
          prev.set(cellKey(landing.x, landing.y), cell);
        }
        queue.push(landing);
      }
    }
    return null;
  }

  // Target beyond a locked gate: walk up to the gate and explain.
  gateFrontPath(from, to) {
    if (this.keysHeld > 0) return null;
    const blocked = lockedGateCells(this.maze);
    const open = bfsPath(this.maze.grid, this.maze.size, from, to, null);
    if (!open) return null;
    const cut = open.findIndex((c) => blocked.has(cellKey(c.x, c.y)));
    if (cut <= 1) return null;
    this.say('Locked — a brass key opens it');
    return open.slice(0, cut);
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
    if (this.flareTime > 0) this.flareTime -= dt;
    if (this.introTime > 0) this.introTime -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    for (const print of this.trail) print.age += dt;
    this.trail = this.trail.filter((print) => print.age < 7);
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

    const wasMoving = p.moving;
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
      if (!wasMoving && nearCentre) {
        // Starting from a standstill: face where the player asked, even into
        // a wall or locked gate (the advance below bumps), instead of
        // wandering off along the stale heading.
        p.x = cx;
        p.y = cy;
        p.dir = { ...p.desired };
      } else if (reversing || (nearCentre && this.canEnter(cx + p.desired.x, cy + p.desired.y))) {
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
      this.trail.push({ x: cellX, y: cellY, age: 0 });
      if (this.trail.length > 90) this.trail.shift();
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
      this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
      this.comboTimer = COMBO_WINDOW;
      const gained = SCORE_STAR + 50 * Math.min(4, this.combo - 1);
      this.score += gained;
      this.oil = Math.min(OIL_START, this.oil + OIL_PER_STAR);
      if (this.combo >= 3) this.say(`Star chain x${this.combo}!`);
      this.onEvent('star', { x, y, combo: this.combo, gained });
    }
    if (this.portalGuard && (this.portalGuard.x !== x || this.portalGuard.y !== y)) {
      this.portalGuard = null;
    }
    if (!this.portalGuard) {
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
          const resume = this.player.pathTarget;
          this.player.path = null;
          this.player.pathTarget = null;
          this.player.desired = null; // arrive standing still, don't drift on
          // A click-to-walk route that crossed the portal continues from
          // the far mouth instead of stranding the player there.
          const resumeIsMouth = resume && maze.portals.some((pp) =>
            (pp.ax === resume.x && pp.ay === resume.y) || (pp.bx === resume.x && pp.by === resume.y));
          if (resume && !resumeIsMouth && (resume.x !== dest.x || resume.y !== dest.y)) {
            this.walkTo(resume.x, resume.y);
          }
          this.portalGuard = { x: dest.x, y: dest.y };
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
      if (wisp.stun > 0) {
        wisp.stun -= dt;
        continue; // recoiling from the flare: no hunting, no touch
      }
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
    const radius = Math.ceil(this.sightRadius());
    const cx = Math.round(p.x);
    const cy = Math.round(p.y);
    for (let y = cy - radius; y <= cy + radius; y++) {
      for (let x = cx - radius; x <= cx + radius; x++) {
        if (x < 0 || y < 0 || x >= this.maze.size || y >= this.maze.size) continue;
        if (Math.hypot(x - p.x, y - p.y) <= this.sightRadius()) {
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
