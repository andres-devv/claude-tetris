'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#90caf9', // J - pale blue
  '#ffb74d', // L - orange
  '#9e9e9e', // Nut - steel gray
];

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
  [[8,8,8],[8,0,8],[8,8,8]],                  // Nut (hollow center)
];

const LINE_SCORES = [0, 100, 300, 500, 800];

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const themeBtn = document.getElementById('theme-toggle');
const THEME_KEY = 'tetris-theme';

const recordsEl = document.getElementById('records');
const recordsBody = document.getElementById('records-body');
const recordsEmpty = document.getElementById('records-empty');
const recordsResetBtn = document.getElementById('records-reset');
const recordsConfirm = document.getElementById('records-confirm');
const recordsConfirmYes = document.getElementById('records-confirm-yes');
const recordsConfirmNo = document.getElementById('records-confirm-no');
const recordForm = document.getElementById('record-form');
const recordName = document.getElementById('record-name');
const RECORDS_KEY = 'tetris-records';
const MAX_RECORDS = 5;
const MAX_NAME_LENGTH = 12;
const DEFAULT_NAME = 'Jugador';
const NAME_FOCUS_DELAY = 600; // ms

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * (PIECES.length - 1)) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    updateHUD();
  }
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  merge();
  clearLines();
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

// Theme is not game state: init() must not reset it.
let themeColors = { grid: '#22222e', edge: 'transparent' };

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const style = getComputedStyle(document.documentElement);
  themeColors = {
    grid: style.getPropertyValue('--grid').trim(),
    edge: style.getPropertyValue('--block-edge').trim(),
  };
  const light = theme === 'light';
  themeBtn.textContent = light ? '☾' : '☀';
  themeBtn.setAttribute('aria-checked', String(light));
  themeBtn.setAttribute('aria-label', light ? 'Modo oscuro' : 'Modo claro');
  // The loop is stopped while paused / game over, so redraw explicitly.
  // On the start screen there is a board but no pieces yet.
  if (board) draw();
  if (next) drawNext();
}

function loadTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
  } catch (e) {
    return 'dark';
  }
}

function toggleTheme() {
  const theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* storage unavailable */ }
  applyTheme(theme);
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const color = COLORS[colorIndex];
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  if (themeColors.edge !== 'transparent') {
    context.strokeStyle = themeColors.edge;
    context.lineWidth = 1;
    context.strokeRect(x * size + 1.5, y * size + 1.5, size - 3, size - 3);
  }
  // highlight
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  context.globalAlpha = 1;
}

function drawGrid() {
  ctx.strokeStyle = themeColors.grid;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // The piece that triggered game over overlaps the stack: don't draw it.
  if (gameOver) return;

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
}

// Records are not game state: init() must not reset them.
let records = [];
let recordsStorageOk = true; // once storage fails, keep records in memory only
// Whether the finished game still has to be saved (guarantees a single save).
let recordPending = false;
let nameFocusTimer;

function cleanName(name) {
  return [...name.trim()].slice(0, MAX_NAME_LENGTH).join('').trim() || DEFAULT_NAME;
}

// Refreshes `records` from storage, dropping anything malformed.
function loadRecords() {
  if (!recordsStorageOk) return;
  let raw;
  try {
    raw = localStorage.getItem(RECORDS_KEY);
  } catch (e) {
    recordsStorageOk = false;
    return;
  }
  let data;
  try { data = JSON.parse(raw); } catch (e) { /* corrupt JSON */ }
  records = (Array.isArray(data) ? data : [])
    .filter(r => r && typeof r.name === 'string' && Number.isSafeInteger(r.score) && r.score > 0)
    .map(r => ({ name: cleanName(r.name), score: r.score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_RECORDS);
}

function storeRecords() {
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  } catch (e) {
    recordsStorageOk = false;
  }
}

function isRecord(value) {
  return value > 0 && (records.length < MAX_RECORDS || value > records[records.length - 1].score);
}

function renderRecords(highlighted) {
  recordsBody.replaceChildren(...records.map((record, i) => {
    const row = document.createElement('tr');
    if (record === highlighted) row.className = 'highlight';
    for (const text of [i + 1, record.name, record.score.toLocaleString()]) {
      const cell = document.createElement('td');
      cell.textContent = text;
      row.append(cell);
    }
    return row;
  }));
  recordsEmpty.hidden = records.length > 0;
  recordsConfirm.hidden = true;
  recordsResetBtn.hidden = records.length === 0;
}

function showRecords() {
  loadRecords();
  renderRecords();
  recordsEl.hidden = false;
}

function askRecordName() {
  recordPending = isRecord(score);
  recordForm.hidden = !recordPending;
  if (!recordPending) return;
  recordName.value = '';
  // Late focus: the player may still be hitting game keys when the game ends.
  nameFocusTimer = setTimeout(() => {
    if (document.activeElement === document.body) recordName.focus();
  }, NAME_FOCUS_DELAY);
}

function saveRecord() {
  if (!recordPending) return;
  recordPending = false;
  clearTimeout(nameFocusTimer);
  recordForm.hidden = true;
  loadRecords(); // another tab may have changed them
  const entry = { name: cleanName(recordName.value), score };
  // On a tie the older record stays above.
  const pos = records.findIndex(r => r.score < score);
  records.splice(pos === -1 ? records.length : pos, 0, entry);
  records = records.slice(0, MAX_RECORDS);
  storeRecords();
  renderRecords(entry);
}

function resetRecords() {
  records = [];
  storeRecords();
  renderRecords();
}

function showStartScreen() {
  board = createBoard();
  gameOver = true; // no game running: blocks game keys and pause until init()
  draw();
  overlayTitle.textContent = 'TETRIS';
  overlayScore.textContent = '';
  restartBtn.textContent = 'Jugar';
  showRecords();
  overlay.classList.add('start');
  overlay.classList.remove('hidden');
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  draw(); // final board, since the loop stops here
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  showRecords();
  askRecordName();
  overlay.classList.remove('hidden');
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    overlayTitle.textContent = 'PAUSA';
    overlayScore.textContent = '';
    overlay.classList.remove('hidden');
  }
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
      // endGame() cannot cancel the frame requested below, so stop here.
      if (gameOver) return;
    }
  }
  draw();
  animId = requestAnimationFrame(loop);
}

function init() {
  saveRecord(); // restarting without saving keeps the record, before score is reset
  // Pause shares the overlay and must not show these.
  recordsEl.hidden = true;
  recordForm.hidden = true;
  overlay.classList.remove('start');
  restartBtn.textContent = 'Reiniciar';
  document.activeElement?.blur(); // game keys must not reach a hidden control
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  paused = false;
  gameOver = false;
  dropInterval = 1000;
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP') { togglePause(); return; }
  if (paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

// Bubbles through here before reaching the document listener above.
overlay.addEventListener('keydown', e => {
  if (e.target.matches('input')) e.stopPropagation(); // typing is not playing
  // A key held since before the overlay appeared must not type or press buttons.
  if (e.repeat && ['Space', 'Enter', 'KeyX', 'KeyP'].includes(e.code)) e.preventDefault();
});

recordForm.addEventListener('submit', e => {
  e.preventDefault();
  saveRecord();
});
recordsResetBtn.addEventListener('click', () => {
  recordsResetBtn.hidden = true;
  recordsConfirm.hidden = false;
  recordsConfirmNo.focus();
});
recordsConfirmNo.addEventListener('click', () => {
  recordsConfirm.hidden = true;
  recordsResetBtn.hidden = false;
});
recordsConfirmYes.addEventListener('click', resetRecords);

restartBtn.addEventListener('click', init);
themeBtn.addEventListener('click', () => {
  toggleTheme();
  themeBtn.blur(); // keep Space / P from re-triggering the button
});

applyTheme(loadTheme());
showStartScreen();
