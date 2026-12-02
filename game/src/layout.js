// Where everything sits on the 980x640 canvas, shared by the renderer and the
// input: the board, the side panel and every button, so a click and a paint
// always agree about what is where.
import { GRID, VIEW } from './config.js';

export const BOARD = { x: 36, y: 118, cell: 84, gap: 8 };
export const PANEL = { x: 540, y: 118, width: 404, height: 486 };

export function boardRect() {
  const size = GRID * BOARD.cell + (GRID - 1) * BOARD.gap;
  return { x: BOARD.x, y: BOARD.y, width: size, height: size };
}

export function tileRect(cell) {
  const row = Math.floor(cell / GRID);
  const col = cell % GRID;
  return {
    x: BOARD.x + col * (BOARD.cell + BOARD.gap),
    y: BOARD.y + row * (BOARD.cell + BOARD.gap),
    width: BOARD.cell,
    height: BOARD.cell,
  };
}

export function tileCenter(cell) {
  const r = tileRect(cell);
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}

/** The clickable buttons of the play screen, in canvas coordinates. */
export function playButtons(state) {
  const y = 560;
  return [
    { id: 'submit', label: 'Submit  Enter', x: PANEL.x, y, width: 140, height: 44 },
    { id: 'clear', label: 'Clear', x: PANEL.x + 152, y, width: 100, height: 44 },
    { id: 'shuffle', label: `Shuffle (${state.shufflesLeft})  R`, x: PANEL.x + 264, y, width: 140, height: 44 },
  ];
}

export function titleButtons() {
  return [
    { id: 'start', label: '▶  Start playing', x: 340, y: 556, width: 300, height: 52 },
  ];
}

export function overButtons() {
  return [
    { id: 'again', label: '↻  Play again', x: 340, y: 556, width: 300, height: 52 },
  ];
}

export function helpButton() {
  return { id: 'help', label: '? Help', x: VIEW.width - 144, y: 16, width: 108, height: 36 };
}

export function hitButton(buttons, x, y) {
  for (const b of buttons) {
    if (x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height) return b.id;
  }
  return null;
}

export function hitTile(x, y) {
  const r = boardRect();
  if (x < r.x || y < r.y || x > r.x + r.width || y > r.y + r.height) return -1;
  const col = Math.floor((x - r.x) / (BOARD.cell + BOARD.gap));
  const row = Math.floor((y - r.y) / (BOARD.cell + BOARD.gap));
  if (col < 0 || col >= GRID || row < 0 || row >= GRID) return -1;
  const cell = row * GRID + col;
  const t = tileRect(cell);
  if (x > t.x + t.width || y > t.y + t.height) return -1;
  return cell;
}
