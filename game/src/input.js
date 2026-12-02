// input.js — keyboard + mouse input, shared by the menu, the race and the HUD buttons.
// Keys are tracked as a held set so holding Up keeps accelerating; mouse clicks
// are exposed as named button hits the screens can poll each frame.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered: consumed by the game each frame
  let mouse = { x: 0, y: 0, clicked: false, down: false };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'boost', // space = confirm / handbrake in race
    Enter: 'confirm',
    KeyP: 'pause', Escape: 'pause',
    KeyM: 'mute',
    KeyR: 'restart',
  };

  function onKeyDown(event) {
    const action = KEYMAP[event.code];
    if (!action) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!keys.has(action)) pressed.add(action);
    keys.add(action);
  }

  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action) keys.delete(action);
  }

  function toCanvasCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onMouseMove(event) {
    const p = toCanvasCoords(event);
    mouse.x = p.x;
    mouse.y = p.y;
  }

  function onMouseDown(event) {
    const p = toCanvasCoords(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
  }

  function onMouseUp() {
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    held(action) {
      return keys.has(action);
    },
    // True once per key press; the game calls this to consume the edge.
    wasPressed(action) {
      return pressed.has(action);
    },
    // True once per click anywhere on the canvas.
    mouseClicked() {
      return mouse.clicked;
    },
    mousePosition() {
      return { x: mouse.x, y: mouse.y };
    },
    mouseDown() {
      return mouse.down;
    },
    // Call at the end of every frame: edges live exactly one frame.
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
    // Test / staging helper: pretend a key is held.
    setHeld(action, value) {
      if (value) keys.add(action);
      else keys.delete(action);
    },
  };
}
