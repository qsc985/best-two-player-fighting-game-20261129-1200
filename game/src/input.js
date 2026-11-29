// Ember Clash — keyboard input for two players on one keyboard, plus the menu actions.
// Player 1: A/D move, W jump, S crouch, F jab, G heavy, F+G together special.
// Player 2: arrows move/jump/crouch, K jab, L heavy, K+L together special.
// Holding away from the opponent blocks; holding S / Down crouch-blocks.
// Enter/Space/click confirms, P or Escape pauses, R rematches, M mutes.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_REMATCH = 4;
export const ACTION_MUTE = 8;

const GAME_CODES = new Set([
  'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG',
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyK', 'KeyL',
  'Enter', 'Space', 'KeyP', 'Escape', 'KeyR', 'KeyM',
]);

function blankPlayerInput() {
  return { left: false, right: false, jump: false, crouch: false, jab: false, heavy: false, special: false };
}

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let clicked = false;

  function onKeyDown(event) {
    if (!GAME_CODES.has(event.code)) return;
    event.preventDefault();
    if (!event.repeat) {
      held.add(event.code);
      pressed.add(event.code);
    }
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onClick() {
    clicked = true;
  }
  function onBlur() {
    held.clear();
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onClick);

  // Read one frame of input for both players. Edge-triggered moves (jump, attacks) are
  // true only on the frame the key went down; held moves read the live key state.
  function readPlayers() {
    const p1 = blankPlayerInput();
    p1.left = held.has('KeyA');
    p1.right = held.has('KeyD');
    p1.jump = pressed.has('KeyW');
    p1.crouch = held.has('KeyS');
    p1.jab = pressed.has('KeyF') && !held.has('KeyG');
    p1.heavy = pressed.has('KeyG') && !held.has('KeyF');
    p1.special = (pressed.has('KeyF') && held.has('KeyG')) || (pressed.has('KeyG') && held.has('KeyF'));

    const p2 = blankPlayerInput();
    p2.left = held.has('ArrowLeft');
    p2.right = held.has('ArrowRight');
    p2.jump = pressed.has('ArrowUp');
    p2.crouch = held.has('ArrowDown');
    p2.jab = pressed.has('KeyK') && !held.has('KeyL');
    p2.heavy = pressed.has('KeyL') && !held.has('KeyK');
    p2.special = (pressed.has('KeyK') && held.has('KeyL')) || (pressed.has('KeyL') && held.has('KeyK'));

    pressed.clear();
    return { p1, p2 };
  }

  function takeActions() {
    let actions = 0;
    if (pressed.has('Enter') || pressed.has('Space') || clicked) actions |= ACTION_CONFIRM;
    if (pressed.has('KeyP') || pressed.has('Escape')) actions |= ACTION_PAUSE;
    if (pressed.has('KeyR')) actions |= ACTION_REMATCH;
    if (pressed.has('KeyM')) actions |= ACTION_MUTE;
    pressed.clear();
    clicked = false;
    return actions;
  }

  return { readPlayers, takeActions };
}
