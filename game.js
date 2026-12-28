'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

// Retro palette. Every palette in SKINS follows the same index order as PIECES.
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
const overlayMenu = document.getElementById('overlay-menu');
const controlsView = document.getElementById('controls-view');
const resumeBtn = document.getElementById('resume-btn');
const restartBtn = document.getElementById('restart-btn');
const controlsBtn = document.getElementById('controls-btn');
const backBtn = document.getElementById('back-btn');
const levelField = document.getElementById('level-field');
const startLevelSelect = document.getElementById('start-level');
const themeBtn = document.getElementById('theme-toggle');
const skinPicker = document.getElementById('skin-picker');
const THEME_KEY = 'tetris-theme';
const SKIN_KEY = 'tetris-skin';
const DEFAULT_SKIN = 'retro';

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
const STATS_KEY = 'tetris-stats';

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let combo; // consecutive pieces that cleared lines

// Keys whose current press started during play; only these may auto-repeat.
const activeKeys = new Set();
let startLevel; // level the current game started at, set by init()
let selectedLevel = 1; // choice for the next game: a preference, init() must not reset it

function dropIntervalFor(lvl) {
  return Math.max(100, 1000 - (lvl - 1) * 90);
}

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
    level = startLevel + Math.floor(lines / 10);
    dropInterval = dropIntervalFor(level);
    updateHUD();
    combo++;
    recordStats();
  } else {
    combo = 0;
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

// All-time records are not game state: init() must not reset them.
let stats = loadStats();

function loadStats() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(STATS_KEY)); } catch (e) { /* corrupt or unavailable */ }
  const valid = v => (Number.isSafeInteger(v) && v >= 0 ? v : 0);
  return { bestCombo: valid(saved?.bestCombo), maxLines: valid(saved?.maxLines) };
}

function setStats(bestCombo, maxLines) {
  stats = { bestCombo, maxLines };
  try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch (e) { /* keep them in memory */ }
  renderStats();
}

function recordStats() {
  if (combo > stats.bestCombo || lines > stats.maxLines)
    setStats(Math.max(combo, stats.bestCombo), Math.max(lines, stats.maxLines));
}

// The side panel and the records block of the overlay each show the stats.
function renderStats() {
  document.querySelectorAll('.best-combo').forEach(el => { el.textContent = stats.bestCombo; });
  document.querySelectorAll('.max-lines').forEach(el => { el.textContent = stats.maxLines; });
}

// Skins: `colors` is indexed like PIECES, `paint` draws one block at pixel (px, py).
// `cached` skins are painted once per color into a sprite (see getSprite), and
// `forcedTheme` overrides the user's light / dark preference. CSS variables for
// each skin live in style.css under [data-skin="..."].
const SKINS = {
  retro: { colors: COLORS, ghostAlpha: 0.2, paint: paintRetro },
  neon: {
    colors: [null, '#00f0ff', '#fff200', '#c44dff', '#39ff14', '#ff2a4d', '#3d6bff', '#ff8c00', '#e6e6f0'],
    ghostAlpha: 0.4,
    paint: paintNeon,
    cached: true,
    forcedTheme: 'dark',
  },
  pastel: {
    colors: [null, '#9fe3e0', '#fbe996', '#d6b3ee', '#b2e2a4', '#f7a3ae', '#a3bdf5', '#fcc393', '#c4c2c8'],
    ghostAlpha: 0.35,
    paint: paintPastel,
    cached: true,
  },
  pixel: {
    colors: [null, '#00c8d8', '#f8d000', '#a848e0', '#38b048', '#e03028', '#3c64f0', '#f88018', '#9098a0'],
    ghostAlpha: 0.35,
    paint: paintPixel,
    cached: true,
  },
};

// 6x6 texture for the pixel art skin: + light, - dark, . base color
const PIXEL_TEXTURE = [
  '+++++-',
  '+.+..-',
  '++.+.-',
  '+.+.--',
  '+..-.-',
  '------',
];

const SPRITE_PAD = 12; // room for the neon glow around the block
const sprites = new Map();

// Theme and skin are not game state: init() must not reset them.
let themePref = loadTheme();
let skin = SKINS[DEFAULT_SKIN];
let themeColors = { grid: '#22222e', edge: 'transparent' };

function applyTheme(preferred) {
  themePref = preferred;
  const theme = skin.forcedTheme ?? preferred;
  document.documentElement.dataset.theme = theme;
  const style = getComputedStyle(document.documentElement);
  themeColors = {
    grid: style.getPropertyValue('--grid').trim(),
    edge: style.getPropertyValue('--block-edge').trim(),
  };
  sprites.clear(); // sprites depend on the palette and on themeColors
  const light = theme === 'light';
  themeBtn.disabled = Boolean(skin.forcedTheme);
  themeBtn.title = skin.forcedTheme ? 'Esta skin usa siempre fondo negro' : 'Cambiar tema';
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
  const theme = themePref === 'light' ? 'dark' : 'light';
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* storage unavailable */ }
  applyTheme(theme);
}

function applySkin(id) {
  skin = SKINS[id];
  document.documentElement.dataset.skin = id;
  for (const btn of skinPicker.children)
    btn.setAttribute('aria-pressed', String(btn.value === id));
  applyTheme(themePref); // refreshes colors and redraws
}

function loadSkin() {
  try {
    const id = localStorage.getItem(SKIN_KEY);
    return Object.hasOwn(SKINS, id) ? id : DEFAULT_SKIN;
  } catch (e) {
    return DEFAULT_SKIN;
  }
}

function selectSkin(id) {
  try { localStorage.setItem(SKIN_KEY, id); } catch (e) { /* storage unavailable */ }
  applySkin(id);
}

function paintRetro(context, px, py, size, color) {
  context.fillStyle = color;
  context.fillRect(px + 1, py + 1, size - 2, size - 2);
  if (themeColors.edge !== 'transparent') {
    context.strokeStyle = themeColors.edge;
    context.lineWidth = 1;
    context.strokeRect(px + 1.5, py + 1.5, size - 3, size - 3);
  }
  // highlight
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(px + 1, py + 1, size - 2, 4);
}

function paintNeon(context, px, py, size, color) {
  context.save();
  context.globalAlpha = 0.4;
  context.fillStyle = color;
  context.fillRect(px + 3, py + 3, size - 6, size - 6);
  context.globalAlpha = 1;
  context.shadowColor = color;
  context.shadowBlur = 14;
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.strokeRect(px + 3, py + 3, size - 6, size - 6);
  context.restore();
}

function roundedPath(context, x, y, size, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + size, y, x + size, y + size, radius);
  context.arcTo(x + size, y + size, x, y + size, radius);
  context.arcTo(x, y + size, x, y, radius);
  context.arcTo(x, y, x + size, y, radius);
  context.closePath();
}

function paintPastel(context, px, py, size, color) {
  roundedPath(context, px + 1, py + 1, size - 2, 8);
  context.fillStyle = color;
  context.fill();
  roundedPath(context, px + 1.5, py + 1.5, size - 3, 7.5);
  context.strokeStyle = themeColors.edge;
  context.lineWidth = 1;
  context.stroke();
  // soft shine
  context.fillStyle = 'rgba(255,255,255,0.45)';
  context.beginPath();
  context.arc(px + 9, py + 9, 3, 0, Math.PI * 2);
  context.fill();
}

function paintPixel(context, px, py, size, color) {
  context.fillStyle = color;
  context.fillRect(px, py, size, size);
  const unit = size / PIXEL_TEXTURE.length;
  PIXEL_TEXTURE.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] === '.') continue;
      context.fillStyle = row[c] === '+' ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.35)';
      context.fillRect(px + c * unit, py + r * unit, unit, unit);
    }
  });
}

// shadowBlur is too slow to run for 200 cells per frame, so blocks are painted once.
function getSprite(colorIndex, size) {
  const key = `${colorIndex}:${size}`;
  let sprite = sprites.get(key);
  if (!sprite) {
    sprite = document.createElement('canvas');
    sprite.width = sprite.height = size + SPRITE_PAD * 2;
    skin.paint(sprite.getContext('2d'), SPRITE_PAD, SPRITE_PAD, size, skin.colors[colorIndex]);
    sprites.set(key, sprite);
  }
  return sprite;
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  context.globalAlpha = alpha ?? 1;
  if (skin.cached)
    context.drawImage(getSprite(colorIndex, size), x * size - SPRITE_PAD, y * size - SPRITE_PAD);
  else
    skin.paint(context, x * size, y * size, size, skin.colors[colorIndex]);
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
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, skin.ghostAlpha);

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
  recordsResetBtn.hidden = !records.length && !stats.bestCombo && !stats.maxLines;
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

// Clears the top 5 and the all-time stats.
function resetRecords() {
  records = [];
  storeRecords();
  setStats(0, 0);
  renderRecords();
}

// view: 'start' | 'pause' | 'controls' | 'gameover'
function showOverlay(view) {
  const controls = view === 'controls';
  const showsRecords = view === 'start' || view === 'gameover'; // never while paused
  overlayTitle.textContent = { start: 'TETRIS', pause: 'PAUSA', controls: 'CONTROLES', gameover: 'GAME OVER' }[view];
  overlayScore.textContent = view === 'gameover' ? `Puntuación: ${score.toLocaleString()}` : '';
  overlayMenu.hidden = controls;
  controlsView.hidden = !controls;
  levelField.hidden = controls;
  resumeBtn.hidden = controlsBtn.hidden = view !== 'pause';
  restartBtn.textContent = view === 'start' ? 'Jugar' : 'Reiniciar';
  recordForm.hidden = true; // askRecordName() shows it when needed
  recordsEl.hidden = !showsRecords;
  if (showsRecords) {
    loadRecords();
    renderRecords();
  }
  overlay.classList.toggle('start', view === 'start');
  overlay.classList.remove('hidden');
}

function hideOverlay() {
  overlay.classList.add('hidden');
  document.activeElement?.blur(); // no button may catch Space / Enter during play
  activeKeys.clear();
}

function openControls() {
  showOverlay('controls');
  backBtn.focus();
}

function closeControls() {
  showOverlay('pause');
  controlsBtn.focus();
}

function showStartScreen() {
  board = createBoard();
  gameOver = true; // no game running: blocks game keys and pause until init()
  draw();
  showOverlay('start');
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  draw(); // final board, since the loop stops here
  showOverlay('gameover');
  askRecordName();
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    hideOverlay();
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    showOverlay('pause');
    resumeBtn.focus();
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
  board = createBoard();
  score = 0;
  lines = 0;
  combo = 0;
  startLevel = selectedLevel;
  level = startLevel;
  paused = false;
  gameOver = false;
  dropInterval = dropIntervalFor(level);
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  hideOverlay();
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (e.repeat) return;
    if (e.code === 'Escape' && paused && !controlsView.hidden) closeControls();
    else togglePause();
    return;
  }
  if (paused || gameOver) {
    // A held key must not activate the overlay buttons it did not start on.
    if (e.repeat && ['Space', 'Enter', 'NumpadEnter'].includes(e.code)) e.preventDefault();
    return;
  }
  if (!e.repeat) {
    activeKeys.add(e.code);
  } else if (!activeKeys.has(e.code)) {
    e.preventDefault(); // held since before resuming / restarting
    return;
  }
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

resumeBtn.addEventListener('click', togglePause);
restartBtn.addEventListener('click', init);
controlsBtn.addEventListener('click', openControls);
backBtn.addEventListener('click', closeControls);

// Keys typed in the selector must not reach the game. After a mouse choice it
// drops focus, so P works right away; keyboard users leave with Tab or Escape.
let levelPickedByPointer = false;
startLevelSelect.addEventListener('pointerdown', () => { levelPickedByPointer = true; });
startLevelSelect.addEventListener('keydown', e => {
  levelPickedByPointer = false;
  e.stopPropagation();
  if (e.code === 'Escape') startLevelSelect.blur();
});
startLevelSelect.addEventListener('change', () => {
  selectedLevel = Number(startLevelSelect.value);
  if (levelPickedByPointer) startLevelSelect.blur();
});

themeBtn.addEventListener('click', () => {
  toggleTheme();
  themeBtn.blur(); // keep Space / P from re-triggering the button
});
skinPicker.addEventListener('click', e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  selectSkin(btn.value);
  btn.blur();
});
// A press released outside the button fires no click, so never take focus from the mouse.
skinPicker.addEventListener('mousedown', e => e.preventDefault());
// Keys used on the picker must not reach the game (Space also has to activate the button).
skinPicker.addEventListener('keydown', e => e.stopPropagation());

// Follow changes made in other tabs, so stale values never overwrite them.
window.addEventListener('storage', e => {
  if (e.key !== STATS_KEY && e.key !== null) return;
  stats = loadStats();
  renderStats();
});

renderStats();
applySkin(loadSkin()); // also applies the theme
showStartScreen();
