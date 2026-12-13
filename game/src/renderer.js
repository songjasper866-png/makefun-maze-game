// Rendering: the maze as lit stone blocks in lantern light, fog that thins
// where the player has walked, a filling minimap, and the HUD that keeps the
// run timed and counted. Everything is drawn with canvas paths; no images.

import { TILE, THEMES, SIGHT_RADIUS, OIL_START } from './config.js';
import { cellKey } from './maze-generator.js';
import { formatTime } from './game-state.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.camera = { x: 0, y: 0 };
    this.zoom = 1.32; // cells read big and the lantern pool fills the frame
    this.resize();
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // World pixel position of a cell centre.
  cellCentre(x, y) {
    return { x: (x + 0.5) * TILE, y: (y + 0.5) * TILE };
  }

  screenToCell(game, screenX, screenY) {
    const worldX = screenX / this.zoom + this.camera.x;
    const worldY = screenY / this.zoom + this.camera.y;
    return { x: Math.floor(worldX / TILE), y: Math.floor(worldY / TILE) };
  }

  updateCamera(game, snap = false) {
    const mazePx = game.maze.size * TILE;
    const viewW = this.width / this.zoom;
    const viewH = this.height / this.zoom;
    const targetX = (game.player.x + 0.5) * TILE - viewW / 2;
    const targetY = (game.player.y + 0.5) * TILE - viewH / 2 + 18;
    const clampX = Math.max(0, mazePx - viewW);
    const clampY = Math.max(0, mazePx - viewH);
    const wantedX = mazePx <= viewW ? (mazePx - viewW) / 2 : Math.min(clampX, Math.max(0, targetX));
    const wantedY = mazePx <= viewH ? (mazePx - viewH) / 2 : Math.min(clampY, Math.max(0, targetY));
    if (snap) {
      this.camera.x = wantedX;
      this.camera.y = wantedY;
    } else {
      this.camera.x += (wantedX - this.camera.x) * 0.12;
      this.camera.y += (wantedY - this.camera.y) * 0.12;
    }
  }

  draw(game, time, particles) {
    const ctx = this.ctx;
    const theme = THEMES[game.level.theme];
    this.updateCamera(game);

    const shakeX = game.shake > 0 ? (Math.random() - 0.5) * 14 * game.shake : 0;
    const shakeY = game.shake > 0 ? (Math.random() - 0.5) * 14 * game.shake : 0;

    ctx.fillStyle = theme.sky;
    ctx.fillRect(0, 0, this.width, this.height);
    this.drawBackdropStars(theme, time);

    ctx.save();
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.camera.x + shakeX, -this.camera.y + shakeY);
    this.drawMaze(game, theme, time);
    this.drawPickups(game, theme, time);
    this.drawWisps(game, time);
    this.drawPlayer(game, theme, time);
    particles.draw(ctx);
    ctx.restore();

    this.drawFog(game, theme, time);
    this.drawHud(game, theme, time);
  }

  drawBackdropStars(theme, time) {
    const ctx = this.ctx;
    ctx.save();
    for (let i = 0; i < 90; i++) {
      const x = ((i * 173.3) % this.width);
      const y = ((i * 97.7) % this.height);
      const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 1.3 + i * 1.7));
      ctx.globalAlpha = twinkle * 0.5;
      ctx.fillStyle = '#cfe4ff';
      ctx.fillRect(x, y, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
    }
    ctx.restore();
  }

  visibleRange(game) {
    const x0 = Math.max(0, Math.floor(this.camera.x / TILE) - 1);
    const y0 = Math.max(0, Math.floor(this.camera.y / TILE) - 1);
    const x1 = Math.min(game.maze.size - 1, Math.ceil((this.camera.x + this.width / this.zoom) / TILE) + 1);
    const y1 = Math.min(game.maze.size - 1, Math.ceil((this.camera.y + this.height / this.zoom) / TILE) + 1);
    return { x0, y0, x1, y1 };
  }

  // Deterministic per-cell speckle so stone texture never shimmers.
  hash(x, y, salt) {
    let h = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
    h = Math.imul(h ^ (h >> 13), 1274126177);
    return ((h ^ (h >> 16)) >>> 0) / 4294967296;
  }

  drawMaze(game, theme, time) {
    const ctx = this.ctx;
    const { maze, player } = game;
    const { x0, y0, x1, y1 } = this.visibleRange(game);

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = x * TILE;
        const py = y * TILE;
        const explored = game.explored.has(cellKey(x, y));
        const dist = Math.hypot(x - player.x, y - player.y);
        const lit = Math.max(0, 1 - dist / (SIGHT_RADIUS + 1.6));
        const isWall = maze.grid[y * maze.size + x] === 1;

        if (!isWall) {
          ctx.fillStyle = (x + y) % 2 === 0 ? theme.floorA : theme.floorB;
          ctx.fillRect(px, py, TILE, TILE);
          if (explored) {
            ctx.fillStyle = 'rgba(255,222,160,0.085)';
            ctx.fillRect(px, py, TILE, TILE);
            ctx.fillStyle = 'rgba(255,255,255,0.06)';
            for (let s = 0; s < 3; s++) {
              const sx = px + 6 + this.hash(x, y, s) * (TILE - 12);
              const sy = py + 6 + this.hash(y, x, s + 9) * (TILE - 12);
              ctx.fillRect(sx, sy, 2.4, 2.4);
            }
          }
          if (!explored) {
            ctx.fillStyle = 'rgba(2,4,10,0.48)';
            ctx.fillRect(px, py, TILE, TILE);
          } else if (lit < 0.55) {
            ctx.fillStyle = `rgba(4,6,16,${(0.55 - lit) * 0.55})`;
            ctx.fillRect(px, py, TILE, TILE);
          }
        } else {
          this.drawWallBlock(game, theme, x, y, explored, lit);
        }
      }
    }
    this.drawExit(game, theme, time);
    this.drawGates(game, theme, time);
    if (player.pathTarget) {
      const c = this.cellCentre(player.pathTarget.x, player.pathTarget.y);
      const pulse = 0.6 + 0.4 * Math.sin(time * 6);
      ctx.save();
      ctx.strokeStyle = `rgba(255,217,122,${pulse})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 11 + 3 * Math.sin(time * 6), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawWallBlock(game, theme, x, y, explored, lit) {
    const ctx = this.ctx;
    const px = x * TILE;
    const py = y * TILE;
    if (!explored) {
      // A faint silhouette: the maze is always readable, its secrets are not.
      ctx.fillStyle = 'rgba(32,42,70,0.94)';
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = 'rgba(150,180,230,0.30)';
      ctx.strokeRect(px + 3.5, py + 3.5, TILE - 7, TILE - 7);
      return;
    }
    const belowIsFloor = y + 1 < game.maze.size && game.maze.grid[(y + 1) * game.maze.size + x] === 0;
    // Shaded front face, taller where it drops into a corridor.
    ctx.fillStyle = theme.wallFace;
    ctx.fillRect(px, py, TILE, TILE + (belowIsFloor ? 7 : 0));
    // Lit top of the block.
    const lift = 6;
    ctx.fillStyle = theme.wallTop;
    ctx.beginPath();
    ctx.roundRect(px + 2.5, py - lift + 2.5, TILE - 5, TILE - 5, 7);
    ctx.fill();
    ctx.strokeStyle = theme.wallEdge;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Stone speckle and a mossy/ember glint on some blocks.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    for (let s = 0; s < 3; s++) {
      const sx = px + 7 + this.hash(x, y, s + 31) * (TILE - 14);
      const sy = py - lift + 7 + this.hash(y, x, s + 47) * (TILE - 14);
      ctx.fillRect(sx, sy, 2.6, 2.6);
    }
    if (lit < 0.55) {
      ctx.fillStyle = `rgba(4,6,16,${(0.55 - lit) * 0.52})`;
      ctx.fillRect(px, py - lift, TILE, TILE + lift + 7);
    }
  }

  drawExit(game, theme, time) {
    const ctx = this.ctx;
    const { exit } = game.maze;
    const c = this.cellCentre(exit.x, exit.y);
    const explored = game.explored.has(cellKey(exit.x, exit.y));
    ctx.save();
    // Light pillar: the way out is worth finding, and can be glimpsed afar.
    const beam = ctx.createLinearGradient(c.x, c.y - TILE * 3.4, c.x, c.y);
    beam.addColorStop(0, 'rgba(255,233,163,0)');
    beam.addColorStop(1, `rgba(255,217,122,${explored ? 0.5 : 0.28})`);
    ctx.fillStyle = beam;
    const beamWidth = TILE * (0.55 + 0.08 * Math.sin(time * 2.2));
    ctx.fillRect(c.x - beamWidth / 2, c.y - TILE * 3.4, beamWidth, TILE * 3.4);
    // Glowing arch.
    const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, TILE * 1.15);
    glow.addColorStop(0, 'rgba(255,240,190,0.95)');
    glow.addColorStop(0.45, 'rgba(255,201,106,0.55)');
    glow.addColorStop(1, 'rgba(255,201,106,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(c.x, c.y, TILE * 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffe9a3';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(c.x, c.y + TILE * 0.34, TILE * 0.36, Math.PI, 0);
    ctx.lineTo(c.x + TILE * 0.36, c.y + TILE * 0.42);
    ctx.moveTo(c.x - TILE * 0.36, c.y + TILE * 0.42);
    ctx.lineTo(c.x - TILE * 0.36, c.y + TILE * 0.34);
    ctx.stroke();
    // Label so no one mistakes the goal.
    ctx.font = '700 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3cf';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 5;
    ctx.fillText('EXIT', c.x, c.y - TILE * 0.62 + Math.sin(time * 2.2) * 2.5);
    ctx.restore();
  }

  drawGates(game, theme, time) {
    const ctx = this.ctx;
    for (const gate of game.maze.gates) {
      if (gate.open) continue;
      const px = gate.x * TILE;
      const py = gate.y * TILE;
      const explored = game.explored.has(cellKey(gate.x, gate.y));
      ctx.save();
      ctx.globalAlpha = explored ? 1 : 0.35;
      ctx.fillStyle = '#2a1f16';
      ctx.fillRect(px + 3, py + 1, TILE - 6, TILE - 2);
      ctx.fillStyle = '#8a6a3b';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(px + 8 + i * ((TILE - 16) / 3) - 2, py + 4, 4.4, TILE - 8);
      }
      ctx.fillStyle = '#6e5327';
      ctx.fillRect(px + 4, py + TILE * 0.3, TILE - 8, 5);
      ctx.fillRect(px + 4, py + TILE * 0.66, TILE - 8, 5);
      // Padlock.
      const cx = px + TILE / 2;
      const cy = py + TILE / 2;
      ctx.strokeStyle = '#e3c169';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy - 4, 6, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#e3c169';
      ctx.beginPath();
      ctx.roundRect(cx - 8, cy - 4, 16, 14, 3);
      ctx.fill();
      ctx.fillStyle = '#4a3510';
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawPickups(game, theme, time) {
    const ctx = this.ctx;
    // Stars: five-pointed, spinning gently, with a halo.
    for (const star of game.maze.stars) {
      if (star.taken || !game.explored.has(cellKey(star.x, star.y))) continue;
      const c = this.cellCentre(star.x, star.y);
      const bob = Math.sin(time * 2.6 + star.phase) * 3.5;
      ctx.save();
      ctx.translate(c.x, c.y + bob);
      ctx.rotate(Math.sin(time * 1.8 + star.phase) * 0.35);
      const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, 22);
      halo.addColorStop(0, 'rgba(255,233,163,0.75)');
      halo.addColorStop(1, 'rgba(255,233,163,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd94d';
      ctx.strokeStyle = '#fff3cf';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const radius = i % 2 === 0 ? 11 : 4.8;
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        const vx = Math.cos(angle) * radius;
        const vy = Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    // Brass keys.
    for (const key of game.maze.keys) {
      if (key.taken || !game.explored.has(cellKey(key.x, key.y))) continue;
      const c = this.cellCentre(key.x, key.y);
      const bob = Math.sin(time * 2.2 + key.x) * 3;
      ctx.save();
      ctx.translate(c.x, c.y + bob);
      ctx.rotate(-0.6 + Math.sin(time * 1.6) * 0.12);
      const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, 24);
      halo.addColorStop(0, 'rgba(227,193,105,0.7)');
      halo.addColorStop(1, 'rgba(227,193,105,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e3c169';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-8, 0, 6.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-2, 0);
      ctx.lineTo(15, 0);
      ctx.stroke();
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(10, 0); ctx.lineTo(10, 7);
      ctx.moveTo(15, 0); ctx.lineTo(15, 9);
      ctx.stroke();
      ctx.restore();
    }
    // Portal mouths: swirling rings in the pair's colour.
    for (const portal of game.maze.portals) {
      for (const mouth of [{ x: portal.ax, y: portal.ay }, { x: portal.bx, y: portal.by }]) {
        if (!game.explored.has(cellKey(mouth.x, mouth.y))) continue;
        const c = this.cellCentre(mouth.x, mouth.y);
        ctx.save();
        ctx.translate(c.x, c.y);
        for (let ring = 0; ring < 3; ring++) {
          ctx.strokeStyle = `hsla(${portal.hue}, 90%, ${72 - ring * 12}%, ${0.85 - ring * 0.22})`;
          ctx.lineWidth = 3 - ring * 0.6;
          ctx.beginPath();
          const radius = 16 - ring * 4.6 + Math.sin(time * 3 + ring) * 1.6;
          ctx.arc(0, 0, radius, time * (1.6 + ring * 0.7), time * (1.6 + ring * 0.7) + Math.PI * 1.45);
          ctx.stroke();
        }
        const core = ctx.createRadialGradient(0, 0, 0, 0, 0, 13);
        core.addColorStop(0, `hsla(${portal.hue}, 95%, 88%, 0.9)`);
        core.addColorStop(1, `hsla(${portal.hue}, 95%, 60%, 0)`);
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  drawWisps(game, time) {
    const ctx = this.ctx;
    for (const wisp of game.wisps) {
      const c = this.cellCentre(wisp.x, wisp.y);
      const bob = Math.sin(wisp.phase) * 4;
      ctx.save();
      ctx.translate(c.x, c.y + bob - 4);
      const body = ctx.createRadialGradient(0, -4, 2, 0, 0, 24);
      body.addColorStop(0, 'rgba(70,50,110,0.95)');
      body.addColorStop(0.6, 'rgba(28,18,52,0.92)');
      body.addColorStop(1, 'rgba(10,6,24,0)');
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(0, 0, 23, 0, Math.PI * 2);
      ctx.fill();
      // Tattered hem.
      ctx.fillStyle = 'rgba(24,15,46,0.9)';
      ctx.beginPath();
      ctx.moveTo(-15, 8);
      for (let i = 0; i <= 4; i++) {
        ctx.lineTo(-15 + i * 7.5, 16 + Math.sin(time * 7 + i * 1.9 + wisp.phase) * 4);
        ctx.lineTo(-11 + i * 7.5, 9);
      }
      ctx.closePath();
      ctx.fill();
      // Eyes that track the lantern.
      const lookX = Math.sign(game.player.x - wisp.x) * 2.4;
      const lookY = Math.sign(game.player.y - wisp.y) * 1.6;
      for (const side of [-6, 6]) {
        ctx.fillStyle = '#ff5d73';
        ctx.shadowColor = '#ff5d73';
        ctx.shadowBlur = 9;
        ctx.beginPath();
        ctx.arc(side + lookX, -4 + lookY, 2.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawPlayer(game, theme, time) {
    const ctx = this.ctx;
    const p = game.player;
    const c = this.cellCentre(p.x, p.y);
    const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3.4 : Math.sin(time * 2.4) * 1.2;
    const flicker = 0.92 + 0.08 * Math.sin(time * 13) * Math.sin(time * 7.3);
    ctx.save();
    if (p.invulnerable > 0 && Math.floor(time * 10) % 2 === 0) ctx.globalAlpha = 0.45;

    // Lantern glow pooled on the floor.
    const pool = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, TILE * SIGHT_RADIUS * 0.72 * flicker);
    pool.addColorStop(0, 'rgba(255,214,130,0.34)');
    pool.addColorStop(0.55, 'rgba(255,190,100,0.13)');
    pool.addColorStop(1, 'rgba(255,190,100,0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(c.x, c.y, TILE * SIGHT_RADIUS * 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 15, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(c.x, c.y - bob);
    const facing = p.dir.x !== 0 ? p.dir.x : 1;
    // Cloak.
    const cloak = ctx.createLinearGradient(0, -20, 0, 18);
    cloak.addColorStop(0, '#3d6e8f');
    cloak.addColorStop(1, '#1d3a52');
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.moveTo(0, -19);
    ctx.quadraticCurveTo(13, -14, 12, 4);
    ctx.quadraticCurveTo(11, 15, 6, 17);
    ctx.lineTo(-6, 17);
    ctx.quadraticCurveTo(-11, 15, -12, 4);
    ctx.quadraticCurveTo(-13, -14, 0, -19);
    ctx.fill();
    ctx.strokeStyle = 'rgba(159,240,224,0.5)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Hood and face.
    ctx.fillStyle = '#2c546e';
    ctx.beginPath();
    ctx.arc(0, -13, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c99a';
    ctx.beginPath();
    ctx.arc(facing * 1.6, -11.5, 7.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#24303e';
    for (const side of [-3, 3]) {
      ctx.beginPath();
      ctx.arc(facing * 1.6 + side, -12, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#9a6a45';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(facing * 1.6, -8.6, 2.6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    // Scarf.
    ctx.fillStyle = '#d4785a';
    ctx.beginPath();
    ctx.roundRect(-8, -5.5, 16, 5, 2.5);
    ctx.fill();
    // The lantern, held out toward the facing side.
    const lx = facing * 15;
    const ly = 2 + Math.sin(p.walkPhase * 0.5) * (p.moving ? 2.4 : 0.8);
    ctx.strokeStyle = '#f2c99a';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(facing * 8, 2);
    ctx.lineTo(lx, ly - 4);
    ctx.stroke();
    const lampGlow = ctx.createRadialGradient(lx, ly + 3, 1, lx, ly + 3, 30 * flicker);
    lampGlow.addColorStop(0, 'rgba(255,240,190,0.95)');
    lampGlow.addColorStop(0.4, 'rgba(255,201,106,0.5)');
    lampGlow.addColorStop(1, 'rgba(255,201,106,0)');
    ctx.fillStyle = lampGlow;
    ctx.beginPath();
    ctx.arc(lx, ly + 3, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a4322';
    ctx.beginPath();
    ctx.roundRect(lx - 5.5, ly - 3, 11, 13, 2.5);
    ctx.fill();
    ctx.fillStyle = '#ffe9a3';
    ctx.beginPath();
    ctx.roundRect(lx - 3.4, ly - 0.5, 6.8, 8, 1.8);
    ctx.fill();
    ctx.fillStyle = '#fff8e0';
    ctx.beginPath();
    ctx.ellipse(lx, ly + 3.4, 2.1, 3.1 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawFog(game, theme, time) {
    const ctx = this.ctx;
    const p = game.player;
    const sx = ((p.x + 0.5) * TILE - this.camera.x) * this.zoom;
    const sy = ((p.y + 0.5) * TILE - this.camera.y) * this.zoom;
    const radius = TILE * (SIGHT_RADIUS + 3.4) * this.zoom;
    const fog = ctx.createRadialGradient(sx, sy, radius * 0.42, sx, sy, radius);
    fog.addColorStop(0, 'rgba(3,5,12,0)');
    fog.addColorStop(0.72, 'rgba(3,5,12,0.22)');
    fog.addColorStop(1, 'rgba(3,5,12,0.50)');
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, this.width, this.height);
    // Low-oil warning: the dark closes in and breathes.
    if (game.screen === 'playing' && game.oil < 26) {
      const pulse = 0.16 + 0.1 * Math.sin(time * 5);
      const warn = ctx.createRadialGradient(sx, sy, radius * 0.2, sx, sy, radius * 0.95);
      warn.addColorStop(0, 'rgba(60,8,8,0)');
      warn.addColorStop(1, `rgba(60,8,8,${pulse + (26 - game.oil) / 90})`);
      ctx.fillStyle = warn;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  panel(x, y, w, h, radius = 12) {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(8,12,24,0.78)';
    ctx.strokeStyle = 'rgba(255,217,122,0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawHud(game, theme, time) {
    const ctx = this.ctx;
    if (game.screen === 'title' || game.screen === 'victory') return;
    // Top-left: level and the counted run.
    this.panel(16, 14, 448, 86);
    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe9a3';
    ctx.font = '700 19px Georgia, serif';
    ctx.fillText(`Level ${game.levelIndex + 1} · ${game.level.name}`, 32, 42);
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = '#dbe7ff';
    const stats = [
      `TIME ${formatTime(game.levelTime)}`,
      `STEPS ${game.steps}`,
      `STARS ${game.starsGot}/${game.maze.stars.length}`,
      `KEYS ${game.keysHeld}`,
      `SCORE ${game.score}`,
    ];
    ctx.fillText(stats.join('    '), 32, 68);
    // Oil bar.
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.roundRect(32, 78, 330, 10, 5);
    ctx.fill();
    const oilFraction = Math.max(0, game.oil / OIL_START);
    const oilColour = oilFraction > 0.45 ? '#ffd94d' : oilFraction > 0.22 ? '#ff9a4a' : '#ff5d5d';
    ctx.fillStyle = oilColour;
    ctx.beginPath();
    ctx.roundRect(32, 78, Math.max(10, 330 * oilFraction), 10, 5);
    ctx.fill();
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a3';
    ctx.fillText('LANTERN OIL', 370, 88);
    ctx.restore();

    this.drawMinimap(game, theme, time);

    // Toast: the game's one-line narration.
    if (game.toast && game.toastTime > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, game.toastTime);
      ctx.font = '600 19px Georgia, serif';
      const w = ctx.measureText(game.toast).width + 44;
      this.panel((this.width - w) / 2, this.height - 92, w, 44, 22);
      ctx.fillStyle = '#fff3cf';
      ctx.textAlign = 'center';
      ctx.fillText(game.toast, this.width / 2, this.height - 64);
      ctx.restore();
    }

    // Controls hint, quiet in the corner.
    ctx.save();
    ctx.font = '500 13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(219,231,255,0.62)';
    ctx.textAlign = 'left';
    ctx.fillText('WASD / arrows move · click a corridor to walk · P pause · M mute · R retry', 18, this.height - 16);
    ctx.restore();
  }

  drawMinimap(game, theme, time) {
    const ctx = this.ctx;
    const size = game.maze.size;
    const mapPx = 168;
    const cell = mapPx / size;
    const x0 = this.width - mapPx - 16;
    const y0 = 14;
    this.panel(x0 - 10, y0 - 8, mapPx + 20, mapPx + 44);
    ctx.save();
    ctx.fillStyle = '#ffe9a3';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`MAP ${Math.round(game.exploredFraction() * 100)}% EXPLORED`, x0, y0 + mapPx + 26);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!game.explored.has(cellKey(x, y))) continue;
        const isWall = game.maze.grid[y * size + x] === 1;
        ctx.fillStyle = isWall ? 'rgba(110,140,190,0.5)' : 'rgba(255,233,163,0.85)';
        ctx.fillRect(x0 + x * cell, y0 + y * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }
    // Keys and portals once discovered.
    for (const key of game.maze.keys) {
      if (key.taken || !game.explored.has(cellKey(key.x, key.y))) continue;
      ctx.fillStyle = '#e3c169';
      ctx.beginPath();
      ctx.arc(x0 + (key.x + 0.5) * cell, y0 + (key.y + 0.5) * cell, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const portal of game.maze.portals) {
      for (const mouth of [{ x: portal.ax, y: portal.ay }, { x: portal.bx, y: portal.by }]) {
        if (!game.explored.has(cellKey(mouth.x, mouth.y))) continue;
        ctx.fillStyle = `hsl(${portal.hue}, 90%, 75%)`;
        ctx.beginPath();
        ctx.arc(x0 + (mouth.x + 0.5) * cell, y0 + (mouth.y + 0.5) * cell, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // The exit beacon always shows: the way out is marked, the route is earned.
    const exit = game.maze.exit;
    const ex = x0 + (exit.x + 0.5) * cell;
    const ey = y0 + (exit.y + 0.5) * cell;
    ctx.strokeStyle = `rgba(255,217,77,${0.55 + 0.45 * Math.sin(time * 4)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ex, ey, 6 + 2 * Math.sin(time * 4), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(ex, ey, 3.6, 0, Math.PI * 2);
    ctx.fill();
    // Player.
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1d3a52';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x0 + (game.player.x + 0.5) * cell, y0 + (game.player.y + 0.5) * cell, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
