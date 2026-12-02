// Tunables for WORD ECHO: board size, round shape, scoring and colours.
// One place holds them so the world, the renderer and the screenshots agree.
export const GRID = 5;
export const CELLS = GRID * GRID;
export const WORDS_PER_ROUND = 12;
export const ROUND_SECONDS = 150;
export const SHUFFLES_PER_ROUND = 3;
export const MIN_WORD = 3;
export const MAX_WORD = 7;
export const BEST_KEY = 'word-echo-best';

// Letter points, Scrabble-like: common letters are cheap, rare ones pay.
export const LETTER_POINTS = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};

// Points for each echo tile a word reuses, on top of the letter's own points.
export const ECHO_BONUS = 3;
// Chain multiplier: word points x (1 + chain), capped so one long chain cannot
// run away with the round. The chain grows by one per echo word in a row.
export const CHAIN_CAP = 4;

// Weighted letter bag for filling the board, by English frequency.
export const LETTER_BAG =
  'EEEEEEEEEEEE' + 'AAAAAAAAA' + 'IIIIIIIII' + 'OOOOOOOO' + 'NNNNNNN' +
  'RRRRRRR' + 'TTTTTTT' + 'LLLLLL' + 'SSSSSS' + 'UUUUUU' + 'DDDDD' +
  'GGGG' + 'BBB' + 'CCC' + 'MMM' + 'PPP' + 'FF' + 'HH' + 'VV' + 'WW' +
  'YY' + 'K' + 'J' + 'X' + 'Q' + 'Z';

// Canvas: logical size the renderer scales to the window.
export const VIEW = { width: 980, height: 640 };

// Colours: deep teal board, warm gold echo, cream tiles.
export const COLORS = {
  bg: '#0e2a2b',
  bgSoft: '#123a3c',
  panel: '#f4ead5',
  panelInk: '#22303a',
  tile: '#fbf6e9',
  tileInk: '#1d2b33',
  tileUsed: '#cfe3d8',
  echo: '#e9a13b',
  echoInk: '#3a2503',
  accent: '#e9a13b',
  accentInk: '#3a2503',
  good: '#2e7d4f',
  bad: '#b3372f',
  muted: '#7d8b8f',
  line: '#e9a13b',
};
