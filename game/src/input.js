// Input: mouse and touch taps on tiles and buttons, plus the keyboard.
// A tap on a tile extends the path when it neighbours the last tile, trims the
// path when it is already in it, and starts a new path otherwise. The world
// never sees a tap, only the path and the actions this file hands it.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { hitButton, hitTile, overButtons, playButtons, titleButtons, helpButton } from './layout.js';
import { neighbours, pathIsLegal } from './board.js';
import { VIEW } from './config.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';

export function createInput(canvas, world, hooks) {
  const state = world.state;
  let down = false;

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = VIEW.width / rect.width;
    const scaleY = VIEW.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function tapTile(cell) {
    if (state.screen !== SCREEN_PLAY || state.help) return;
    const at = state.path.indexOf(cell);
    if (at >= 0) {
      // Tapping a tile already in the path trims back to it.
      state.path = state.path.slice(0, at + 1);
      return;
    }
    if (state.path.length === 0) {
      state.path = [cell];
      return;
    }
    const last = state.path[state.path.length - 1];
    if (neighbours(last).includes(cell)) {
      const next = [...state.path, cell];
      if (pathIsLegal(next)) state.path = next;
    }
  }

  function tap(x, y) {
    if (state.screen === SCREEN_TITLE) {
      if (hitButton(titleButtons(), x, y) === 'start') hooks.start();
      return;
    }
    if (state.screen === SCREEN_OVER) {
      if (hitButton(overButtons(), x, y) === 'again') hooks.start();
      return;
    }
    if (hitButton([helpButton()], x, y) === 'help') {
      state.help = !state.help;
      return;
    }
    if (state.help) {
      // Anywhere else closes the help sheet.
      state.help = false;
      return;
    }
    const button = hitButton(playButtons(state), x, y);
    if (button === 'submit') { world.submit(); return; }
    if (button === 'clear') { state.path = []; return; }
    if (button === 'shuffle') { world.shuffle(); return; }
    const cell = hitTile(x, y);
    if (cell >= 0) tapTile(cell);
  }

  function onPointerDown(event) {
    event.preventDefault();
    down = true;
    const p = toCanvas(event);
    tap(p.x, p.y);
  }

  function onKey(event) {
    if (event.key === 'Enter') {
      if (state.screen === SCREEN_TITLE || state.screen === SCREEN_OVER) hooks.start();
      else if (state.screen === SCREEN_PLAY && !state.help) world.submit();
      event.preventDefault();
    } else if (event.key === 'Backspace') {
      if (state.screen === SCREEN_PLAY) state.path = state.path.slice(0, -1);
      event.preventDefault();
    } else if (event.key === 'Escape') {
      if (state.help) state.help = false;
      else if (state.screen === SCREEN_PLAY) state.path = [];
    } else if (event.key === 'h' || event.key === 'H' || event.key === '?') {
      if (state.screen === SCREEN_PLAY) state.help = !state.help;
    } else if (event.key === 'r' || event.key === 'R') {
      if (state.screen === SCREEN_PLAY && !state.help) world.shuffle();
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', (event) => {
    if (!down) return;
    const p = toCanvas(event);
    const cell = hitTile(p.x, p.y);
    if (cell >= 0) tapTile(cell);
  });
  canvas.addEventListener('pointerup', () => { down = false; });
  canvas.addEventListener('pointercancel', () => { down = false; });
  window.addEventListener('keydown', onKey);

  return { tapTile, tap };
}
