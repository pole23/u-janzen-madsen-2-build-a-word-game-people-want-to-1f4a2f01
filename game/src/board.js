// The letter board: a 5x5 grid of tiles, the words planted on it, and the rules
// for spelling a word by tapping neighbouring tiles. Nothing here draws or
// knows about screens: it answers what a tap may do and what a path spells.
import { CELLS, GRID, LETTER_BAG, MAX_WORD } from './config.js';
import { WORD_SET, WORDS } from './words.js';

/** The eight neighbours of a cell (up, down, left, right and diagonals). */
export function neighbours(cell) {
  const row = Math.floor(cell / GRID);
  const col = cell % GRID;
  const out = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < GRID && c >= 0 && c < GRID) out.push(r * GRID + c);
    }
  }
  return out;
}

/** A fresh board: every cell a letter, none echoing yet. */
export function createBoard(random) {
  const letters = new Array(CELLS).fill('A');
  const echo = new Array(CELLS).fill(false);
  const board = { letters, echo };
  fillRandom(board, random);
  // Plant three words so the opening board always has something to spell.
  for (let n = 0; n < 3; n += 1) {
    const word = random.pick(WORDS.filter((w) => w.length >= 4 && w.length <= 6));
    plantWord(board, random, word, null);
  }
  return board;
}

/** Deal a weighted random letter into every non-echo cell. */
export function fillRandom(board, random) {
  for (let i = 0; i < CELLS; i += 1) {
    if (!board.echo[i]) board.letters[i] = LETTER_BAG[random.int(LETTER_BAG.length)];
  }
}

/**
 * Lay `word` along a path of neighbouring cells. When `anchor` is a cell, the
 * word must pass through it with its matching letter; otherwise the path may
 * start anywhere. Cells already echoing keep their letter and are only used
 * where the word's letter matches. Returns the path, or null when no path
 * could be laid after the caller's retries.
 */
export function plantWord(board, random, word, anchor) {
  const upper = word.toUpperCase();
  for (let attempt = 0; attempt < 60; attempt += 1) {
    let anchorIndex = -1;
    let anchorCell = -1;
    if (anchor !== null && anchor !== undefined) {
      const spots = [];
      for (let i = 0; i < upper.length; i += 1) {
        if (board.letters[anchor] === upper[i]) spots.push(i);
      }
      if (spots.length === 0) return null;
      anchorIndex = spots[random.int(spots.length)];
      anchorCell = anchor;
    } else {
      anchorIndex = random.int(upper.length);
      anchorCell = random.int(CELLS);
      if (board.echo[anchorCell] && board.letters[anchorCell] !== upper[anchorIndex]) continue;
    }
    const path = [anchorCell];
    const used = new Set([anchorCell]);
    // Walk forward from the anchor for the letters after it.
    let ok = true;
    for (let i = anchorIndex + 1; i < upper.length; i += 1) {
      const next = stepFrom(board, random, path[path.length - 1], upper[i], used);
      if (next === -1) { ok = false; break; }
      path.push(next);
      used.add(next);
    }
    // Then walk backward for the letters before it.
    if (ok) {
      for (let i = anchorIndex - 1; i >= 0; i -= 1) {
        const next = stepFrom(board, random, path[0], upper[i], used);
        if (next === -1) { ok = false; break; }
        path.unshift(next);
        used.add(next);
      }
    }
    if (!ok) continue;
    for (let i = 0; i < path.length; i += 1) board.letters[path[i]] = upper[i];
    return path;
  }
  return null;
}

/** One step of a planted path: a neighbour the word's letter can sit on. */
function stepFrom(board, random, from, letter, used) {
  const free = neighbours(from).filter((cell) => {
    if (used.has(cell)) return false;
    if (board.echo[cell]) return board.letters[cell] === letter;
    return true;
  });
  if (free.length === 0) return -1;
  return free[random.int(free.length)];
}

/** The word a path of cells spells, as the player tapped it. */
export function pathWord(board, path) {
  return path.map((cell) => board.letters[cell]).join('');
}

/** Is this path a legal next step: neighbours only, no cell twice? */
export function pathIsLegal(path) {
  const seen = new Set();
  for (let i = 0; i < path.length; i += 1) {
    if (seen.has(path[i])) return false;
    seen.add(path[i]);
    if (i > 0 && !neighbours(path[i - 1]).includes(path[i])) return false;
  }
  return true;
}

/** The rule the game is named for: a word after the first must reuse an echo tile. */
export function pathUsesEcho(board, path) {
  return path.some((cell) => board.echo[cell]);
}

/** How many echo tiles a path reuses, for the bonus. */
export function pathEchoCount(board, path) {
  return path.reduce((n, cell) => n + (board.echo[cell] ? 1 : 0), 0);
}

export function isWord(text) {
  return text.length >= 3 && text.length <= MAX_WORD && WORD_SET.has(text.toLowerCase());
}

/** A word from the list that shares a letter with `letter`, for planting.
 *  `exclude` holds words already spelled this round, so the board never plants
 *  a word the player can no longer use. */
export function wordSharingLetter(random, letter, exclude) {
  const upper = letter.toUpperCase();
  const pool = WORDS.filter((w) => w.length >= 3 && w.length <= 6 && w.toUpperCase().includes(upper)
    && !(exclude && exclude.has(w.toUpperCase())));
  if (pool.length === 0) return null;
  return random.pick(pool);
}
