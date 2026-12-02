// input.js — keyboard and mouse controls: arrows/WASD drive, Space drifts,
// holding the mouse button accelerates and steers toward the pointer.

export function makeInputState() {
  return {
    steer: 0,
    throttle: 0,
    brake: 0,
    handbrake: false,
    restartPressed: false,
    startPressed: false,
  };
}

export function attachKeyboardAndMouse(canvas, state) {
  const keys = new Set();
  let pointerDown = false;
  let pointerX = 0;

  function refresh() {
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    const up = keys.has('ArrowUp') || keys.has('KeyW');
    const down = keys.has('ArrowDown') || keys.has('KeyS');
    state.steer = (right ? 1 : 0) - (left ? 1 : 0);
    state.throttle = up ? 1 : 0;
    state.brake = down ? 1 : 0;
    state.handbrake = keys.has('Space');
    if (pointerDown) {
      state.throttle = 1;
      const rect = canvas.getBoundingClientRect();
      const rel = (pointerX - rect.left) / rect.width - 0.5;
      state.steer = Math.max(-1, Math.min(1, rel * 3));
    }
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === 'KeyR') state.restartPressed = true;
    if (event.code === 'Enter') state.startPressed = true;
    keys.add(event.code);
    refresh();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    refresh();
  });
  canvas.addEventListener('pointerdown', (event) => {
    pointerDown = true;
    pointerX = event.clientX;
    state.startPressed = true;
    refresh();
  });
  canvas.addEventListener('pointermove', (event) => {
    pointerX = event.clientX;
    if (pointerDown) refresh();
  });
  window.addEventListener('pointerup', () => {
    pointerDown = false;
    refresh();
  });
}
