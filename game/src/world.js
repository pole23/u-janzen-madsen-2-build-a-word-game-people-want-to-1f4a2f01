// The game's rules and state, with no drawing and no browser in it: the score,
// the echo chain, the round clock, the words found and what each submit means.
// step() advances one frame and returns what happened as event flags.
import {
  BEST_KEY, CHAIN_CAP, ECHO_BONUS, LETTER_POINTS, MIN_WORD, ROUND_SECONDS,
  SHUFFLES_PER_ROUND, WORDS_PER_ROUND,
} from './config.js';
import {
  createBoard, fillRandom, isWord, pathEchoCount, pathUsesEcho, pathWord,
  plantWord, wordSharingLetter,
} from './board.js';
import { createRandom } from './random.js';

export const EVENT_SUBMIT = 1;
export const EVENT_REJECT = 2;
export const EVENT_OVER = 4;
export const EVENT_SHUFFLE = 8;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export const REJECT_SHORT = 'short';
export const REJECT_NOT_WORD = 'not-word';
export const REJECT_NO_ECHO = 'no-echo';
export const REJECT_REPEAT = 'repeat';

/** Score a word: letter points, +3 per echo tile reused, times the chain. */
export function scoreWord(board, path, chain) {
  const letters = path.reduce((sum, cell) => sum + (LETTER_POINTS[board.letters[cell]] ?? 1), 0);
  const echoes = pathEchoCount(board, path);
  const mult = Math.min(1 + chain, CHAIN_CAP);
  return { points: (letters + ECHO_BONUS * echoes) * mult, echoes, mult };
}

export function createWorld(random) {
  const state = {
    screen: SCREEN_TITLE,
    board: createBoard(random),
    path: [],
    score: 0,
    chain: 0,
    longestChain: 0,
    wordsFound: [],
    bestWord: null,
    timeLeft: ROUND_SECONDS,
    shufflesLeft: SHUFFLES_PER_ROUND,
    best: 0,
    help: false,
    feedback: '',
    feedbackKind: '',
    feedbackUntil: 0,
    elapsed: 0,
  };

  function reset(randomSeed) {
    const rng = randomSeed === undefined ? random : createRandom(randomSeed);
    state.board = createBoard(rng);
    state.path = [];
    state.score = 0;
    state.chain = 0;
    state.longestChain = 0;
    state.wordsFound = [];
    state.bestWord = null;
    state.timeLeft = ROUND_SECONDS;
    state.shufflesLeft = SHUFFLES_PER_ROUND;
    state.feedback = '';
    state.feedbackKind = '';
    state.screen = SCREEN_PLAY;
    state.help = false;
  }

  function wordsLeft() {
    return WORDS_PER_ROUND - state.wordsFound.length;
  }

  /** After a word lands: its tiles echo, the rest are re-dealt, and a word
   *  sharing an echo letter is planted so the chain can always continue. */
  function afterWord(path) {
    const newEcho = state.board.echo.map(() => false);
    for (const cell of path) newEcho[cell] = true;
    state.board.echo = newEcho;
    fillRandom(state.board, random);
    const echoCells = path.slice();
    const used = new Set(state.wordsFound.map((w) => w.word));
    for (let tries = 0; tries < 12; tries += 1) {
      const anchor = echoCells[random.int(echoCells.length)];
      const word = wordSharingLetter(random, state.board.letters[anchor], used);
      if (word && plantWord(state.board, random, word, anchor)) return;
    }
    // Planting failed (rare): re-deal and try once more rather than strand the player.
    fillRandom(state.board, random);
    const anchor = echoCells[random.int(echoCells.length)];
    const word = wordSharingLetter(random, state.board.letters[anchor], used);
    if (word) plantWord(state.board, random, word, anchor);
  }

  /** Try to submit the path the player tapped. Returns an event flag. */
  function submit() {
    const word = pathWord(state.board, state.path);
    if (state.path.length < MIN_WORD) return reject(REJECT_SHORT, 'Too short — words need 3+ letters.');
    if (!isWord(word)) return reject(REJECT_NOT_WORD, `"${word}" is not in the word list.`);
    if (state.wordsFound.some((w) => w.word === word)) {
      return reject(REJECT_REPEAT, `"${word}" is already spelled this round — find a new word!`);
    }
    if (state.wordsFound.length > 0 && !pathUsesEcho(state.board, state.path)) {
      return reject(REJECT_NO_ECHO, 'Echo rule: use a gold echo tile from the last word!');
    }
    const scored = scoreWord(state.board, state.path, state.chain);
    state.score += scored.points;
    state.chain += 1;
    state.longestChain = Math.max(state.longestChain, state.chain);
    const found = { word, points: scored.points, echoes: scored.echoes, mult: scored.mult };
    state.wordsFound.push(found);
    if (!state.bestWord || scored.points > state.bestWord.points) state.bestWord = found;
    state.feedback = `+${scored.points}  ${word}${scored.echoes > 0 ? ` · echo ×${scored.echoes}` : ''}${scored.mult > 1 ? ` · chain ×${scored.mult}` : ''}`;
    state.feedbackKind = 'good';
    state.feedbackUntil = state.elapsed + 2.5;
    const path = state.path.slice();
    state.path = [];
    afterWord(path);
    if (wordsLeft() <= 0) return EVENT_SUBMIT | finish();
    return EVENT_SUBMIT;
  }

  function reject(kind, message) {
    state.feedback = message;
    state.feedbackKind = 'bad';
    state.feedbackUntil = state.elapsed + 2.5;
    state.path = [];
    return EVENT_REJECT;
  }

  function shuffle() {
    if (state.shufflesLeft <= 0 || state.screen !== SCREEN_PLAY) return 0;
    state.shufflesLeft -= 1;
    fillRandom(state.board, random);
    if (state.wordsFound.length > 0) {
      const echoCells = state.board.echo.map((e, i) => (e ? i : -1)).filter((i) => i >= 0);
      const used = new Set(state.wordsFound.map((w) => w.word));
      for (let tries = 0; tries < 12; tries += 1) {
        const anchor = echoCells[random.int(echoCells.length)];
        const word = wordSharingLetter(random, state.board.letters[anchor], used);
        if (word && plantWord(state.board, random, word, anchor)) break;
      }
    }
    state.feedback = 'Board re-dealt — the gold tiles stayed.';
    state.feedbackKind = 'good';
    state.feedbackUntil = state.elapsed + 2;
    return EVENT_SHUFFLE;
  }

  function finish() {
    state.screen = SCREEN_OVER;
    if (state.score > state.best) state.best = state.score;
    return EVENT_OVER;
  }

  function step(dt) {
    state.elapsed += dt;
    if (state.screen !== SCREEN_PLAY) return 0;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      return finish();
    }
    return 0;
  }

  return { state, reset, submit, shuffle, step, wordsLeft };
}
