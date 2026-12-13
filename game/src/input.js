// Input: WASD / arrow keys steer the lantern-bearer, clicking a corridor
// pathfinds there, and single keys pause, mute, and retry. Buttons on the
// overlay screens are hit-tested against the geometry screens.js drew.

const KEY_DIRECTIONS = {
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowRight: { x: 1, y: 0 },
  KeyD: { x: 1, y: 0 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
};

export class Input {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks; // {onDirection, onWalkTo, onAction, onAnyGesture}
    this.buttons = [];
    this.held = new Set();

    window.addEventListener('keydown', (event) => {
      this.hooks.onAnyGesture();
      const dir = KEY_DIRECTIONS[event.code];
      if (dir) {
        event.preventDefault();
        this.held.add(event.code);
        this.hooks.onDirection(dir);
        return;
      }
      if (event.code === 'Space' || event.code === 'KeyF') {
        event.preventDefault();
        if (!event.repeat) this.hooks.onAction('flare');
      } else if (event.code === 'Enter') {
        event.preventDefault();
        this.hooks.onAction('confirm');
      } else if (event.code === 'KeyP' || event.code === 'Escape') {
        this.hooks.onAction('pause');
      } else if (event.code === 'KeyM') {
        this.hooks.onAction('mute');
      } else if (event.code === 'KeyR') {
        this.hooks.onAction('retry');
      }
    });

    window.addEventListener('keyup', (event) => {
      this.held.delete(event.code);
      // Keep walking in the most recently held direction still down.
      const remaining = [...this.held].map((code) => KEY_DIRECTIONS[code]).filter(Boolean);
      if (remaining.length > 0) this.hooks.onDirection(remaining[remaining.length - 1]);
    });

    canvas.addEventListener('pointerdown', (event) => {
      this.hooks.onAnyGesture();
      const x = event.clientX;
      const y = event.clientY;
      const hit = this.buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
      if (hit) {
        this.hooks.onAction(hit.action);
      } else {
        this.hooks.onWalkTo(x, y);
      }
    });
  }

  setButtons(buttons) {
    this.buttons = buttons || [];
  }
}
