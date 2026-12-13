// A small particle system: lantern sparks, star bursts, portal motes, gate
// embers, and the confetti that falls when a level is cleared. Particles live
// in world pixels and are drawn additively over the maze.

export class Particles {
  constructor() {
    this.list = [];
    this.texts = [];
  }

  // Floating feedback text (+150, +KEY...) that rises and fades.
  floatText(x, y, text, colour = '#ffe9a3') {
    this.texts.push({ x, y, text, colour, age: 0, life: 1.15 });
  }

  spawn(x, y, options = {}) {
    const {
      count = 12,
      colour = '#ffd97a',
      speed = 90,
      life = 0.8,
      size = 3,
      gravity = 0,
      drag = 2.2,
      spread = Math.PI * 2,
      angle = -Math.PI / 2,
    } = options;
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const v = speed * (0.35 + Math.random() * 0.85);
      this.list.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: life * (0.6 + Math.random() * 0.7),
        age: 0,
        size: size * (0.6 + Math.random() * 0.9),
        colour,
        gravity,
        drag,
      });
    }
  }

  burst(x, y, colour) {
    this.spawn(x, y, { count: 26, colour, speed: 170, life: 0.9, size: 3.4 });
    this.spawn(x, y, { count: 10, colour: '#ffffff', speed: 70, life: 0.5, size: 2 });
  }

  confetti(x, y, width) {
    const colours = ['#ffd97a', '#9ff0e0', '#e6c8ff', '#ffb3c8', '#bfe9ff'];
    for (let i = 0; i < 90; i++) {
      this.list.push({
        x: x + (Math.random() - 0.5) * width,
        y: y - Math.random() * 60,
        vx: (Math.random() - 0.5) * 60,
        vy: 40 + Math.random() * 90,
        life: 1.6 + Math.random(),
        age: 0,
        size: 3 + Math.random() * 3,
        colour: colours[i % colours.length],
        gravity: 55,
        drag: 0.7,
      });
    }
  }

  update(dt) {
    for (const p of this.list) {
      p.age += dt;
      p.vy += p.gravity * dt;
      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp;
      p.vy *= p.gravity > 0 ? Math.max(0, 1 - 0.4 * dt) : damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.list = this.list.filter((p) => p.age < p.life);
    for (const t of this.texts) {
      t.age += dt;
      t.y -= 42 * dt;
    }
    this.texts = this.texts.filter((t) => t.age < t.life);
  }

  draw(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.list) {
      const fade = 1 - p.age / p.life;
      ctx.globalAlpha = Math.min(1, fade * 1.4);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + fade * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '800 19px system-ui, sans-serif';
    for (const t of this.texts) {
      const fade = 1 - t.age / t.life;
      ctx.globalAlpha = Math.min(1, fade * 1.6);
      ctx.fillStyle = t.colour;
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 6;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }

  clear() {
    this.list.length = 0;
    this.texts.length = 0;
  }
}
