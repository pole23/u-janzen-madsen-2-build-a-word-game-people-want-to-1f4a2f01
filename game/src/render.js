// The renderer: everything the player sees, painted on one canvas. Title with
// the how-to-play panel, the board with its gold echo tiles and the path being
// spelled, the side panel with the word, the chain and the history, and the
// round-over screen. Nothing here changes the world, only paints it.
import { COLORS, GRID, LETTER_POINTS, VIEW, WORDS_PER_ROUND } from './config.js';
import { pathWord } from './board.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { BOARD, PANEL, boardRect, helpButton, overButtons, playButtons, tileCenter, tileRect, titleButtons } from './layout.js';

const FONT = (px, weight = 700) => `${weight} ${px}px "Trebuchet MS", "Segoe UI", Verdana, sans-serif`;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = VIEW.width * dpr;
    canvas.height = VIEW.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, px, color, align = 'left', weight = 700) {
    ctx.fillStyle = color;
    ctx.font = FONT(px, weight);
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function button(b, fill, ink) {
    roundRect(b.x, b.y, b.width, b.height, 10);
    ctx.fillStyle = fill;
    ctx.fill();
    text(b.label, b.x + b.width / 2, b.y + b.height / 2 + 1, 16, ink, 'center');
  }

  function drawHeader(state) {
    text('WORD ECHO', 36, 38, 26, COLORS.panel, 'left', 800);
    text('spell · echo · chain', 215, 40, 14, COLORS.muted, 'left', 600);
    const mins = Math.floor(state.timeLeft / 60);
    const secs = Math.ceil(state.timeLeft % 60);
    const clock = `${mins}:${String(secs === 60 ? 0 : secs).padStart(2, '0')}`;
    text(`SCORE  ${state.score}`, 480, 38, 20, COLORS.panel, 'left');
    text(`CHAIN ×${Math.min(1 + state.chain, 4)}`, 615, 38, 20, state.chain > 0 ? COLORS.echo : COLORS.muted, 'left');
    text(`TIME ${clock}`, 735, 38, 17, state.timeLeft < 30 ? '#ff9a8a' : COLORS.panel, 'left');
    const help = helpButton();
    roundRect(help.x, help.y, help.width, help.height, 8);
    ctx.fillStyle = COLORS.bgSoft;
    ctx.fill();
    ctx.strokeStyle = COLORS.echo;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(help.label, help.x + help.width / 2, help.y + help.height / 2 + 1, 14, COLORS.echo, 'center', 600);
    // Words-left pips.
    const left = WORDS_PER_ROUND - state.wordsFound.length;
    for (let i = 0; i < WORDS_PER_ROUND; i += 1) {
      ctx.beginPath();
      ctx.arc(560 + i * 20, 66, 6, 0, Math.PI * 2);
      ctx.fillStyle = i < left ? COLORS.echo : '#2c4a4d';
      ctx.fill();
    }
    text(`${left} words left`, 810, 66, 13, COLORS.muted, 'left', 600);
  }

  function drawTile(state, cell) {
    const r = tileRect(cell);
    const letter = state.board.letters[cell];
    const isEcho = state.board.echo[cell];
    const inPath = state.path.indexOf(cell);
    roundRect(r.x, r.y, r.width, r.height, 12);
    if (inPath >= 0) {
      ctx.fillStyle = COLORS.echo;
      ctx.fill();
    } else if (isEcho) {
      ctx.fillStyle = '#f7c873';
      ctx.fill();
      ctx.strokeStyle = COLORS.echo;
      ctx.lineWidth = 3;
      ctx.stroke();
    } else {
      ctx.fillStyle = COLORS.tile;
      ctx.fill();
    }
    const ink = inPath >= 0 ? COLORS.echoInk : isEcho ? COLORS.echoInk : COLORS.tileInk;
    text(letter, r.x + r.width / 2, r.y + r.height / 2 - 6, 40, ink, 'center', 800);
    text(String(LETTER_POINTS[letter] ?? 1), r.x + r.width - 12, r.y + r.height - 12, 12, ink, 'right', 700);
    if (inPath >= 0) {
      ctx.beginPath();
      ctx.arc(r.x + 14, r.y + 14, 11, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.panel;
      ctx.fill();
      text(String(inPath + 1), r.x + 14, r.y + 15, 12, COLORS.echoInk, 'center', 800);
    }
    if (isEcho && inPath < 0) {
      text('echo', r.x + r.width / 2, r.y + r.height - 11, 10, COLORS.echoInk, 'center', 700);
    }
  }

  function drawPathLine(state) {
    if (state.path.length < 2) return;
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    state.path.forEach((cell, i) => {
      const c = tileCenter(cell);
      if (i === 0) ctx.moveTo(c.x, c.y);
      else ctx.lineTo(c.x, c.y);
    });
    ctx.stroke();
  }

  function drawBoard(state) {
    const r = boardRect();
    roundRect(r.x - 12, r.y - 12, r.width + 24, r.height + 24, 16);
    ctx.fillStyle = COLORS.bgSoft;
    ctx.fill();
    for (let cell = 0; cell < GRID * GRID; cell += 1) drawTile(state, cell);
    drawPathLine(state);
    // Re-paint path tiles over the line so letters stay readable.
    for (const cell of state.path) drawTile(state, cell);
    // Feedback line under the board.
    if (state.feedback && state.elapsed < state.feedbackUntil) {
      text(state.feedback, BOARD.x, r.y + r.height + 26, 16,
        state.feedbackKind === 'good' ? '#9fe6b8' : '#ff9a8a', 'left', 700);
    }
  }

  function drawPanel(state) {
    roundRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height, 16);
    ctx.fillStyle = COLORS.panel;
    ctx.fill();
    const ink = COLORS.panelInk;
    const word = state.path.length > 0 ? pathWord(state.board, state.path) : '';
    text('YOUR WORD', PANEL.x + 20, PANEL.y + 26, 13, '#8a7a5c', 'left', 700);
    text(word || 'tap tiles to spell…', PANEL.x + 20, PANEL.y + 62, 30,
      word ? ink : '#a08e6d', 'left', 800);
    const echoNote = state.wordsFound.length === 0
      ? 'First word: any word, 3+ letters.'
      : 'Echo rule: include a GOLD tile from the last word — each gold tile is +3 and grows your chain.';
    wrapText(echoNote, PANEL.x + 20, PANEL.y + 104, PANEL.width - 40, 14, '#6b5d43', 19);
    ctx.strokeStyle = '#d8c9a3';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PANEL.x + 20, PANEL.y + 150);
    ctx.lineTo(PANEL.x + PANEL.width - 20, PANEL.y + 150);
    ctx.stroke();
    text('WORDS THIS ROUND', PANEL.x + 20, PANEL.y + 172, 13, '#8a7a5c', 'left', 700);
    const rows = state.wordsFound.slice(-7);
    if (rows.length === 0) {
      text('No words yet — your first word starts the echo.', PANEL.x + 20, PANEL.y + 200, 14, '#a08e6d', 'left', 600);
    } else {
      rows.forEach((w, i) => {
        const y = PANEL.y + 198 + i * 26;
        text(`${state.wordsFound.length - rows.length + i + 1}. ${w.word}`, PANEL.x + 20, y, 15, ink, 'left', 700);
        text(`+${w.points}${w.mult > 1 ? `  ×${w.mult}` : ''}`, PANEL.x + PANEL.width - 20, y, 15, COLORS.good, 'right', 700);
      });
    }
    text(`Best score: ${state.best}`, PANEL.x + 20, PANEL.y + PANEL.height - 84, 13, '#8a7a5c', 'left', 600);
    for (const b of playButtons(state)) {
      const fill = b.id === 'submit' ? COLORS.accent : '#e4d7b8';
      const inkColor = b.id === 'submit' ? COLORS.accentInk : COLORS.panelInk;
      button(b, fill, inkColor);
    }
  }

  function wrapText(str, x, y, maxWidth, px, color, lineHeight) {
    ctx.fillStyle = color;
    ctx.font = FONT(px, 600);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const words = str.split(' ');
    let line = '';
    let cy = y;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, cy);
        line = w;
        cy += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, cy);
  }

  function drawHelpSheet() {
    ctx.fillStyle = 'rgba(6, 22, 23, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const x = 190;
    const y = 90;
    const w = 600;
    const h = 460;
    roundRect(x, y, w, h, 18);
    ctx.fillStyle = COLORS.panel;
    ctx.fill();
    text('HOW TO PLAY', x + 30, y + 36, 22, COLORS.panelInk, 'left', 800);
    const lines = [
      '1 · Tap neighbouring tiles (up, down, sideways, diagonal) to spell a word of 3+ letters. Tap a tile again to trim back. Enter submits, Backspace undoes.',
      '2 · THE ECHO: after your first word, its tiles stay GOLD on the board. Your next word must pass through at least one gold echo tile.',
      '3 · Each gold tile you reuse is +3 points, and every echo word in a row raises your chain multiplier — up to ×4.',
      '4 · A round is 12 words or 2½ minutes. Shuffle (R) re-deals the plain tiles 3 times a round; the gold tiles always stay.',
      '5 · No word in sight? The board always plants a word that echoes your last one — look for the gold.',
    ];
    let cy = y + 78;
    for (const line of lines) {
      wrapText(line, x + 30, cy, w - 60, 15, COLORS.panelInk, 21);
      cy += line.split(' ').length > 14 ? 66 : 48;
    }
    text('Click anywhere to close', x + w / 2, y + h - 26, 14, '#8a7a5c', 'center', 600);
  }

  function drawTitle(state) {
    text('WORD ECHO', VIEW.width / 2, 120, 64, COLORS.panel, 'center', 800);
    text('a word game where every word echoes the last', VIEW.width / 2, 168, 18, COLORS.echo, 'center', 600);
    const x = 190;
    const y = 200;
    const w = 600;
    const h = 330;
    roundRect(x, y, w, h, 18);
    ctx.fillStyle = COLORS.panel;
    ctx.fill();
    text('HOW TO PLAY', x + 30, y + 34, 20, COLORS.panelInk, 'left', 800);
    const lines = [
      'Spell words on a 5×5 board by tapping neighbouring tiles.',
      'Your word’s tiles turn GOLD — the echo. Your next word must use a gold tile.',
      'Gold tiles are +3 each, and echo words in a row raise your chain multiplier to ×4.',
      '12 words or 2½ minutes a round. Mouse or keyboard: Enter submits, Backspace undoes, R shuffles.',
    ];
    let cy = y + 72;
    for (const line of lines) {
      wrapText(`•  ${line}`, x + 30, cy, w - 60, 15, COLORS.panelInk, 21);
      cy += 34;
    }
    text('The twist: you never spell alone — every word must answer the one before it.',
      x + 30, y + h - 40, 15, COLORS.good, 'left', 700);
    for (const b of titleButtons()) button(b, COLORS.accent, COLORS.accentInk);
    if (state.best > 0) text(`Best score: ${state.best}`, VIEW.width / 2, 622, 15, COLORS.muted, 'center', 600);
  }

  function drawOver(state) {
    text('ROUND OVER', VIEW.width / 2, 96, 44, COLORS.panel, 'center', 800);
    text(state.wordsFound.length >= WORDS_PER_ROUND ? 'All 12 words spelled — the echo never broke.' : 'Time ran out — the echo fades.',
      VIEW.width / 2, 132, 16, COLORS.echo, 'center', 600);
    const x = 240;
    const y = 168;
    const w = 500;
    const h = 360;
    roundRect(x, y, w, h, 18);
    ctx.fillStyle = COLORS.panel;
    ctx.fill();
    const stats = [
      ['Score', String(state.score)],
      ['Best score', String(Math.max(state.best, state.score))],
      ['Words spelled', `${state.wordsFound.length} / ${WORDS_PER_ROUND}`],
      ['Longest echo chain', `${state.longestChain} word${state.longestChain === 1 ? '' : 's'}`],
      ['Best word', state.bestWord ? `${state.bestWord.word}  (+${state.bestWord.points})` : '—'],
    ];
    stats.forEach(([label, value], i) => {
      const sy = y + 44 + i * 52;
      text(label, x + 30, sy, 16, '#8a7a5c', 'left', 700);
      text(value, x + w - 30, sy, 18, COLORS.panelInk, 'right', 800);
      if (i < stats.length - 1) {
        ctx.strokeStyle = '#e0d3ae';
        ctx.beginPath();
        ctx.moveTo(x + 30, sy + 26);
        ctx.lineTo(x + w - 30, sy + 26);
        ctx.stroke();
      }
    });
    if (state.score >= state.best && state.score > 0) {
      text('★ New best score!', VIEW.width / 2, y + h - 24, 16, COLORS.good, 'center', 800);
    }
    for (const b of overButtons()) button(b, COLORS.accent, COLORS.accentInk);
  }

  function draw(state) {
    fit();
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    if (state.screen === SCREEN_TITLE) {
      drawTitle(state);
    } else if (state.screen === SCREEN_OVER) {
      drawHeader(state);
      drawOver(state);
    } else {
      drawHeader(state);
      drawBoard(state);
      drawPanel(state);
      if (state.help) drawHelpSheet();
    }
  }

  return { draw, fit };
}

export { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE };
