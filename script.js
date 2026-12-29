const SYMBOLS = [
  "🚀", "🌟", "🎧", "🎨", "🧩", "⚡",
  "🍀", "🎯", "🔥", "🌙", "💎", "🎵",
  "🪐", "🎲", "🦋", "🍓", "🎈", "🏔️"
];

const DIFFICULTIES = {
  "4x4": { cols: 4, rows: 4, label: "Easy (4×4)" },
  "5x4": { cols: 5, rows: 4, label: "Medium (5×4)" },
  "6x4": { cols: 6, rows: 4, label: "Hard (6×4)" }
};

const mainMenuEl = document.getElementById("main-menu");
const gameScreenEl = document.getElementById("game-screen");
const playBtn = document.getElementById("play-btn");
const levelsBtn = document.getElementById("levels-btn");
const howToPlayBtn = document.getElementById("how-to-play-btn");
const selectedLevelLabel = document.getElementById("selected-level-label");
const menuBtn = document.getElementById("menu-btn");

const levelsModal = document.getElementById("levels-modal");
const closeLevelsBtn = document.getElementById("close-levels-btn");
const levelOptions = document.querySelectorAll(".level-option");

const howToPlayModal = document.getElementById("how-to-play-modal");
const closeHowBtn = document.getElementById("close-how-btn");

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const boardContainer = document.querySelector(".board-container");
const movesEl = document.getElementById("moves");
const matchesEl = document.getElementById("matches");
const timerEl = document.getElementById("timer");
const difficultyEl = document.getElementById("difficulty");
const restartBtn = document.getElementById("restart-btn");
const winModal = document.getElementById("win-modal");
const winSummary = document.getElementById("win-summary");
const playAgainBtn = document.getElementById("play-again-btn");
const winMenuBtn = document.getElementById("win-menu-btn");

let tiles = [];
let cols = 4;
let rows = 4;
let tileSize = 80;
let tileGap = 12;
let boardPadding = 14;
let flippedTiles = [];
let lockBoard = false;
let moves = 0;
let matches = 0;
let totalPairs = 8;
let secondsElapsed = 0;
let timerId = null;
let gameStarted = false;
let hoveredIndex = -1;
let focusedIndex = -1;

function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatTime(totalSeconds) {
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function startTimer() {
  if (timerId !== null) return;
  timerId = setInterval(() => {
    secondsElapsed += 1;
    timerEl.textContent = formatTime(secondsElapsed);
  }, 1000);
}

function stopTimer() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}

function updateStats() {
  movesEl.textContent = String(moves);
  matchesEl.textContent = `${matches} / ${totalPairs}`;
  timerEl.textContent = formatTime(secondsElapsed);
}

function drawRoundedRect(x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function resizeCanvas() {
  if (!boardContainer) return;
  const availableWidth = boardContainer.clientWidth;
  const availableHeight = boardContainer.clientHeight;
  if (availableWidth === 0 || availableHeight === 0) return;

  boardPadding = Math.max(10, Math.min(18, Math.floor(Math.min(availableWidth, availableHeight) * 0.03)));
  tileGap = Math.max(8, Math.min(14, Math.floor(Math.min(availableWidth, availableHeight) * 0.025)));

  const innerWidth = availableWidth - boardPadding * 2;
  const innerHeight = availableHeight - boardPadding * 2;
  const maxTileW = Math.floor((innerWidth - tileGap * (cols - 1)) / cols);
  const maxTileH = Math.floor((innerHeight - tileGap * (rows - 1)) / rows);
  tileSize = Math.max(40, Math.min(maxTileW, maxTileH, 124));

  const boardWidth = boardPadding * 2 + cols * tileSize + (cols - 1) * tileGap;
  const boardHeight = boardPadding * 2 + rows * tileSize + (rows - 1) * tileGap;

  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${boardWidth}px`;
  canvas.style.height = `${boardHeight}px`;
  canvas.width = Math.floor(boardWidth * dpr);
  canvas.height = Math.floor(boardHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  renderBoard();
}

function renderBoard() {
  const boardWidth = boardPadding * 2 + cols * tileSize + (cols - 1) * tileGap;
  const boardHeight = boardPadding * 2 + rows * tileSize + (rows - 1) * tileGap;
  ctx.clearRect(0, 0, boardWidth, boardHeight);

  // Subtle tray background so the grid and individual tiles stand out cleanly
  ctx.save();
  drawRoundedRect(0, 0, boardWidth, boardHeight, 18);
  ctx.fillStyle = "#e8edf6";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#cbd5e1";
  ctx.stroke();
  ctx.restore();

  const radius = Math.max(8, Math.floor(tileSize * 0.14));

  tiles.forEach((tile, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = boardPadding + col * (tileSize + tileGap);
    const y = boardPadding + row * (tileSize + tileGap);

    tile.x = x;
    tile.y = y;

    ctx.save();
    // Soft tile drop shadow for clear visual separation
    ctx.shadowColor = "rgba(15, 23, 42, 0.12)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;

    drawRoundedRect(x, y, tileSize, tileSize, radius);

    if (tile.matched) {
      ctx.fillStyle = "#ecfdf5";
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#10b981";
      ctx.stroke();
    } else if (tile.flipped) {
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#cbd5e1";
      ctx.stroke();
    } else {
      const grad = ctx.createLinearGradient(x, y, x + tileSize, y + tileSize);
      if (index === hoveredIndex && !lockBoard) {
        grad.addColorStop(0, "#4338ca");
        grad.addColorStop(1, "#6366f1");
      } else {
        grad.addColorStop(0, "#334155");
        grad.addColorStop(1, "#475569");
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
      ctx.stroke();
    }

    // Clear keyboard focus ring around the active tile
    if (index === focusedIndex) {
      drawRoundedRect(x - 3, y - 3, tileSize + 6, tileSize + 6, radius + 3);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#4f46e5";
      ctx.stroke();
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const centerX = x + tileSize / 2;
    const centerY = y + tileSize / 2;

    if (tile.flipped || tile.matched) {
      ctx.font = `${Math.floor(tileSize * 0.5)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.fillText(tile.symbol, centerX, centerY + 2);
    } else {
      ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
      ctx.font = `700 ${Math.floor(tileSize * 0.34)}px system-ui, sans-serif`;
      ctx.fillText("?", centerX, centerY + 1);
    }

    ctx.restore();
  });
}

function getTileIndexAt(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;

  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    if (x >= t.x && x <= t.x + tileSize && y >= t.y && y <= t.y + tileSize) {
      return i;
    }
  }
  return -1;
}

function handleCanvasClick(event) {
  const index = getTileIndexAt(event.clientX, event.clientY);
  if (index === -1) return;
  focusedIndex = index;
  handleTileClick(tiles[index]);
}

function handleCanvasKeyDown(event) {
  if (tiles.length === 0) return;

  const key = event.key;
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", " "].includes(key)) {
    event.preventDefault();
  }

  if (focusedIndex === -1) {
    focusedIndex = 0;
    renderBoard();
    if (key === "Enter" || key === " ") {
      handleTileClick(tiles[focusedIndex]);
    }
    return;
  }

  let row = Math.floor(focusedIndex / cols);
  let col = focusedIndex % cols;

  if (key === "ArrowRight" || key === "d" || key === "D") {
    col = (col + 1) % cols;
  } else if (key === "ArrowLeft" || key === "a" || key === "A") {
    col = (col - 1 + cols) % cols;
  } else if (key === "ArrowDown" || key === "s" || key === "S") {
    row = (row + 1) % rows;
  } else if (key === "ArrowUp" || key === "w" || key === "W") {
    row = (row - 1 + rows) % rows;
  } else if (key === "Enter" || key === " ") {
    handleTileClick(tiles[focusedIndex]);
    return;
  } else {
    return;
  }

  focusedIndex = row * cols + col;
  renderBoard();
}

function handleCanvasMove(event) {
  const index = getTileIndexAt(event.clientX, event.clientY);
  if (index !== hoveredIndex) {
    hoveredIndex = index;
    const tile = tiles[index];
    canvas.style.cursor = tile && !tile.flipped && !tile.matched && !lockBoard ? "pointer" : "default";
    renderBoard();
  }
}

function handleTileClick(tile) {
  if (lockBoard || tile.flipped || tile.matched) return;

  if (!gameStarted) {
    gameStarted = true;
    startTimer();
  }

  tile.flipped = true;
  flippedTiles.push(tile);
  renderBoard();

  if (flippedTiles.length < 2) return;

  moves += 1;
  updateStats();
  checkForMatch();
}

function checkForMatch() {
  const [first, second] = flippedTiles;
  const isMatch = first.symbol === second.symbol;

  if (isMatch) {
    first.matched = true;
    second.matched = true;
    flippedTiles = [];
    matches += 1;
    updateStats();
    renderBoard();

    if (matches === totalPairs) {
      handleWin();
    }
    return;
  }

  lockBoard = true;
  setTimeout(() => {
    first.flipped = false;
    second.flipped = false;
    flippedTiles = [];
    lockBoard = false;
    renderBoard();
  }, 750);
}

function handleWin() {
  stopTimer();
  winSummary.textContent = `You matched all ${totalPairs} pairs in ${moves} moves and ${formatTime(secondsElapsed)}.`;
  winModal.classList.remove("hidden");
}

function initGame() {
  stopTimer();
  flippedTiles = [];
  lockBoard = false;
  hoveredIndex = -1;
  focusedIndex = 0;
  moves = 0;
  matches = 0;
  secondsElapsed = 0;
  gameStarted = false;
  winModal.classList.add("hidden");

  const config = DIFFICULTIES[difficultyEl.value] || DIFFICULTIES["4x4"];
  cols = config.cols;
  rows = config.rows;
  totalPairs = (cols * rows) / 2;

  const selectedSymbols = shuffle(SYMBOLS).slice(0, totalPairs);
  const deck = shuffle([...selectedSymbols, ...selectedSymbols]);

  tiles = deck.map((symbol) => ({
    symbol,
    flipped: false,
    matched: false,
    x: 0,
    y: 0
  }));

  updateStats();
  resizeCanvas();
}

canvas.addEventListener("click", handleCanvasClick);
canvas.addEventListener("mousemove", handleCanvasMove);
canvas.addEventListener("keydown", handleCanvasKeyDown);
canvas.addEventListener("mouseleave", () => {
  if (hoveredIndex !== -1) {
    hoveredIndex = -1;
    renderBoard();
  }
});
window.addEventListener("resize", () => {
  if (!gameScreenEl.classList.contains("hidden")) {
    resizeCanvas();
  }
});

function setLevel(level) {
  if (!DIFFICULTIES[level]) return;
  difficultyEl.value = level;
  selectedLevelLabel.textContent = DIFFICULTIES[level].label;
  levelOptions.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.level === level);
  });
}

function showGame() {
  mainMenuEl.classList.add("hidden");
  gameScreenEl.classList.remove("hidden");
  initGame();
}

function showMenu() {
  stopTimer();
  winModal.classList.add("hidden");
  gameScreenEl.classList.add("hidden");
  mainMenuEl.classList.remove("hidden");
}

playBtn.addEventListener("click", showGame);
menuBtn.addEventListener("click", showMenu);
winMenuBtn.addEventListener("click", showMenu);

levelsBtn.addEventListener("click", () => {
  levelsModal.classList.remove("hidden");
});

closeLevelsBtn.addEventListener("click", () => {
  levelsModal.classList.add("hidden");
});

levelOptions.forEach((btn) => {
  btn.addEventListener("click", () => {
    setLevel(btn.dataset.level);
    levelsModal.classList.add("hidden");
  });
});

howToPlayBtn.addEventListener("click", () => {
  howToPlayModal.classList.remove("hidden");
});

closeHowBtn.addEventListener("click", () => {
  howToPlayModal.classList.add("hidden");
});

difficultyEl.addEventListener("change", () => {
  setLevel(difficultyEl.value);
  initGame();
});
restartBtn.addEventListener("click", initGame);
playAgainBtn.addEventListener("click", initGame);

setLevel("4x4");
