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

const boardEl = document.getElementById("board");
const movesEl = document.getElementById("moves");
const matchesEl = document.getElementById("matches");
const timerEl = document.getElementById("timer");
const difficultyEl = document.getElementById("difficulty");
const restartBtn = document.getElementById("restart-btn");
const winModal = document.getElementById("win-modal");
const winSummary = document.getElementById("win-summary");
const playAgainBtn = document.getElementById("play-again-btn");
const winMenuBtn = document.getElementById("win-menu-btn");

let flippedTiles = [];
let lockBoard = false;
let moves = 0;
let matches = 0;
let totalPairs = 8;
let secondsElapsed = 0;
let timerId = null;
let gameStarted = false;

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

function createTileElement(symbol, index) {
  const tile = document.createElement("button");
  tile.type = "button";
  tile.className = "tile";
  tile.dataset.symbol = symbol;
  tile.dataset.index = String(index);
  tile.setAttribute("aria-label", "Hidden tile");

  tile.innerHTML = `
    <span class="tile-inner">
      <span class="tile-face tile-back" aria-hidden="true"></span>
      <span class="tile-face tile-front" aria-hidden="true">${symbol}</span>
    </span>
  `;

  tile.addEventListener("click", () => handleTileClick(tile));
  return tile;
}

function handleTileClick(tile) {
  if (lockBoard) return;
  if (tile.classList.contains("flipped") || tile.classList.contains("matched")) return;

  if (!gameStarted) {
    gameStarted = true;
    startTimer();
  }

  tile.classList.add("flipped");
  tile.setAttribute("aria-label", `Tile ${tile.dataset.symbol}`);
  flippedTiles.push(tile);

  if (flippedTiles.length < 2) return;

  moves += 1;
  updateStats();
  checkForMatch();
}

function checkForMatch() {
  const [first, second] = flippedTiles;
  const isMatch = first.dataset.symbol === second.dataset.symbol;

  if (isMatch) {
    first.classList.add("matched");
    second.classList.add("matched");
    first.disabled = true;
    second.disabled = true;
    flippedTiles = [];
    matches += 1;
    updateStats();

    if (matches === totalPairs) {
      handleWin();
    }
    return;
  }

  lockBoard = true;
  setTimeout(() => {
    first.classList.remove("flipped");
    second.classList.remove("flipped");
    first.setAttribute("aria-label", "Hidden tile");
    second.setAttribute("aria-label", "Hidden tile");
    flippedTiles = [];
    lockBoard = false;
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
  moves = 0;
  matches = 0;
  secondsElapsed = 0;
  gameStarted = false;
  winModal.classList.add("hidden");

  const { cols, rows } = DIFFICULTIES[difficultyEl.value] || DIFFICULTIES["4x4"];
  totalPairs = (cols * rows) / 2;
  boardEl.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;

  const selectedSymbols = shuffle(SYMBOLS).slice(0, totalPairs);
  const deck = shuffle([...selectedSymbols, ...selectedSymbols]);

  boardEl.innerHTML = "";
  deck.forEach((symbol, index) => {
    boardEl.appendChild(createTileElement(symbol, index));
  });

  updateStats();
}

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
