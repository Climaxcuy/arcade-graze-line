// input.js — GRAZE LINE. One job: keyboard + mouse, nothing else.
// The game reads this, never the DOM directly. Keys are tracked as a
// held set plus a pressed-this-frame set (edge detection), so a tap of
// SPACE fires exactly one cash-in and holding it does not machine-gun.
// Mouse position is canvas-space; a click is also an edge event.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set();
    this.pressed = new Set();
    this.mouse = { x: canvas.width / 2, y: canvas.height - 140, active: false, down: false };
    this.clicked = false;
    this.anyKey = false;
    this._onKeyDown = (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (!this.held.has(code)) this.pressed.add(code);
      this.held.add(code);
      this.anyKey = true;
    };
    this._onKeyUp = (e) => {
      this.held.delete(e.code);
    };
    this._onMouseMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const sx = this.canvas.width / rect.width;
      const sy = this.canvas.height / rect.height;
      this.mouse.x = (e.clientX - rect.left) * sx;
      this.mouse.y = (e.clientY - rect.top) * sy;
      this.mouse.active = true;
    };
    this._onMouseDown = (e) => {
      this._onMouseMove(e);
      this.mouse.down = true;
      this.clicked = true;
    };
    this._onMouseUp = () => {
      this.mouse.down = false;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
  }

  // Call once per frame after the game has read inputs.
  endFrame() {
    this.pressed.clear();
    this.clicked = false;
    this.anyKey = false;
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  isHeld(code) {
    return this.held.has(code);
  }

  // Movement axis from WASD or arrows, normalised.
  axis() {
    let x = 0;
    let y = 0;
    if (this.isHeld('ArrowLeft') || this.isHeld('KeyA')) x -= 1;
    if (this.isHeld('ArrowRight') || this.isHeld('KeyD')) x += 1;
    if (this.isHeld('ArrowUp') || this.isHeld('KeyW')) y -= 1;
    if (this.isHeld('ArrowDown') || this.isHeld('KeyS')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  hasKeys() {
    return (
      this.isHeld('ArrowLeft') || this.isHeld('ArrowRight')
      || this.isHeld('ArrowUp') || this.isHeld('ArrowDown')
      || this.isHeld('KeyA') || this.isHeld('KeyD')
      || this.isHeld('KeyW') || this.isHeld('KeyS')
    );
  }
}

// Convenience predicates the game uses every frame, kept here so the
// game file reads like a sentence: input.cashIn(), input.confirm().
Input.prototype.cashIn = function cashIn() {
  return this.wasPressed('Space') || this.clicked;
};

Input.prototype.confirm = function confirm() {
  return (
    this.wasPressed('Enter') || this.wasPressed('Space') || this.clicked
  );
};

Input.prototype.restart = function restart() {
  return this.wasPressed('Enter') || this.wasPressed('KeyR') || this.clicked;
};
