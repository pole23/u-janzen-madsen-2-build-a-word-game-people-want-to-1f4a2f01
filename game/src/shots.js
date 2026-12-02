// Staged scenes for screenshots: ?shot=start|play|chain|end with &seed=N paints
// one fixed scene instead of running the loop, twice, then sets
// window.__shotReady so a screenshot catches the finished frame. Each scene is
// a real state of the game, built by playing it, never a mock.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { WORD_SET, WORDS } from './words.js';
import { neighbours } from './board.js';

// Every prefix of every word, so the search below can stop walking a path
// the moment it can no longer become a word.
const PREFIXES = new Set();
for (const w of WORDS) {
  for (let i = 1; i < w.length; i += 1) PREFIXES.add(w.slice(0, i));
}

/**
 * Find a real word spelled by neighbouring tiles on the board. When
 * `needEcho` is set, the path must pass through a gold echo tile. `used`
 * holds words already spelled this round, which never come back. Returns the
 * longest such word found, or null when the board holds none.
 */
export function findWordOnBoard(board, needEcho, used) {
  let best = null;
  function walk(cell, path, word) {
    const lower = word.toLowerCase();
    if (lower.length >= 3 && WORD_SET.has(lower) && !(used && used.has(lower))) {
      const usesEcho = path.some((c) => board.echo[c]);
      if (!needEcho || usesEcho) {
        if (!best || lower.length > best.word.length) best = { path: path.slice(), word: lower };
      }
    }
    if (lower.length >= 7 || !PREFIXES.has(lower)) return;
    for (const n of neighbours(cell)) {
      if (path.includes(n)) continue;
      walk(n, [...path, n], word + board.letters[n]);
    }
  }
  for (let start = 0; start < 25; start += 1) walk(start, [start], board.letters[start]);
  return best;
}

export function stageShot(name, world) {
  const state = world.state;
  if (name === 'start') {
    state.screen = SCREEN_TITLE;
    state.best = 128;
    return { screen: SCREEN_TITLE, best: state.best };
  }
  if (name === 'play' || name === 'chain') {
    world.reset();
    state.screen = SCREEN_PLAY;
    state.timeLeft = name === 'chain' ? 62 : 118;
    // Play a few real words first so the board shows echo tiles and history.
    const rounds = name === 'chain' ? 4 : 2;
    for (let r = 0; r < rounds; r += 1) {
      const used = new Set(state.wordsFound.map((w) => w.word.toLowerCase()));
      const found = findWordOnBoard(state.board, r > 0, used);
      if (!found) break;
      state.path = found.path;
      world.submit();
    }
    // Then leave a word half-spelled on the board for the shot.
    const usedNow = new Set(state.wordsFound.map((w) => w.word.toLowerCase()));
    const next = findWordOnBoard(state.board, true, usedNow);
    if (next) state.path = next.path.slice(0, Math.max(3, next.path.length - 1));
    if (name === 'chain') {
      const last = state.wordsFound[state.wordsFound.length - 1];
      state.feedback = last ? `+${last.points}  ${last.word} · echo ×${last.echoes} · chain ×${last.mult}` : state.feedback;
      state.feedbackKind = 'good';
      state.feedbackUntil = state.elapsed + 30;
    }
    return { screen: SCREEN_PLAY, best: state.best };
  }
  if (name === 'end') {
    world.reset();
    state.screen = SCREEN_PLAY;
    state.timeLeft = 41;
    for (let r = 0; r < 9; r += 1) {
      const used = new Set(state.wordsFound.map((w) => w.word.toLowerCase()));
      const found = findWordOnBoard(state.board, r > 0, used);
      if (!found) break;
      state.path = found.path;
      world.submit();
    }
    state.screen = SCREEN_OVER;
    state.score = state.wordsFound.reduce((s, w) => s + w.points, 0);
    state.best = Math.max(state.best, state.score);
    return { screen: SCREEN_OVER, best: state.best };
  }
  state.screen = SCREEN_TITLE;
  return { screen: SCREEN_TITLE, best: state.best };
}
