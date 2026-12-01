// Keyboard + mouse input for GRAZE LINE.
// One frame of input is a plain object the game loop reads: no input
// handling lives inside the game logic itself.

// Keys the game cares about, in plain English names.
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'charge', KeyZ: 'charge', KeyX: 'charge',
  ShiftLeft: 'focus', ShiftRight: 'focus',
  Enter: 'confirm', KeyR: 'restart', KeyM: 'mute', KeyP: 'pause',
  Digit1: 'pick1', Digit2: 'pick2', Digit3: 'pick3',
  Escape: 'back',
};

export function createInput(canvas) {
  const state = {
    held: new Set(),       // logical keys currently down
    pressed: new Set(),    // logical keys pressed since last poll
    mouseX: 480, mouseY: 560, mouseDown: false,
    mousePressed: false,   // mouse click since last poll
    usingMouse: false,
  };

  function logicalKey(e) { return KEYMAP[e.code] || null; }

  window.addEventListener('keydown', (e) => {
    const k = logicalKey(e);
    if (k) {
      e.preventDefault();
      if (!state.held.has(k)) state.pressed.add(k);
      state.held.add(k);
    }
  });
  window.addEventListener('keyup', (e) => {
    const k = logicalKey(e);
    if (k) state.held.delete(k);
  });
  window.addEventListener('blur', () => { state.held.clear(); });

  function canvasPos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  }
  canvas.addEventListener('mousemove', (e) => {
    const p = canvasPos(e);
    state.mouseX = p.x; state.mouseY = p.y; state.usingMouse = true;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = canvasPos(e);
    state.mouseX = p.x; state.mouseY = p.y;
    state.mouseDown = true; state.mousePressed = true; state.usingMouse = true;
    e.preventDefault();
  });
  window.addEventListener('mouseup', () => { state.mouseDown = false; });

  // Consume the edge-triggered presses; call once per frame.
  state.poll = function poll() {
    const out = {
      held: state.held,
      pressed: state.pressed,
      mouseX: state.mouseX, mouseY: state.mouseY,
      mouseDown: state.mouseDown, mousePressed: state.mousePressed,
      usingMouse: state.usingMouse,
    };
    state.pressed = new Set();
    state.mousePressed = false;
    return out;
  };
  return state;
}
