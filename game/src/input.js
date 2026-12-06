// Verge Prospector — keyboard, mouse and wheel.
//
// Held keys live in `keys`, keys pressed since the last frame in `pressed`
// (cleared by endFrame, so a tap is seen exactly once). A canvas click is
// converted to world coordinates through the camera and stored in `clicked`
// for the main loop to turn into a nav target. The wheel accumulates a zoom
// delta the same way.
const GAME_CODES = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'KeyE', 'KeyF', 'KeyT', 'KeyP', 'KeyM', 'KeyR', 'Enter',
]);

export function createInput(canvas, camera) {
  const input = {
    keys: new Set(),
    pressed: new Set(),
    mouseX: 0,
    mouseY: 0,
    clicked: null,
    wheel: 0,
  };

  window.addEventListener('keydown', (e) => {
    if (!GAME_CODES.has(e.code)) return;
    e.preventDefault();
    if (!e.repeat) {
      input.keys.add(e.code);
      input.pressed.add(e.code);
    }
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
  });

  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    // The canvas is drawn at a fixed logical size; scale CSS pixels to it.
    const kx = canvas.width / r.width;
    const ky = canvas.height / r.height;
    const lx = (e.clientX - r.left) * kx;
    const ly = (e.clientY - r.top) * ky;
    input.clicked = {
      x: (lx - canvas.width / 2) / camera.zoom + camera.x,
      y: (ly - canvas.height / 2) / camera.zoom + camera.y,
    };
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.wheel += e.deltaY;
  }, { passive: false });

  return input;
}

export function keyDown(input, code) {
  return input.keys.has(code);
}

export function keyPressed(input, code) {
  return input.pressed.has(code);
}

export function thrustVector(input) {
  let dx = 0;
  let dy = 0;
  if (keyDown(input, 'KeyW') || keyDown(input, 'ArrowUp')) dy -= 1;
  if (keyDown(input, 'KeyS') || keyDown(input, 'ArrowDown')) dy += 1;
  if (keyDown(input, 'KeyA') || keyDown(input, 'ArrowLeft')) dx -= 1;
  if (keyDown(input, 'KeyD') || keyDown(input, 'ArrowRight')) dx += 1;
  return { dx, dy };
}

export function endFrame(input) {
  input.pressed.clear();
  input.clicked = null;
  input.wheel = 0;
}
