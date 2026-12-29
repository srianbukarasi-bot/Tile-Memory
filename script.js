const SYMBOLS = [
  "🚀", "🌟", "🎧", "🎨", "🧩", "⚡",
  "🍀", "🎯", "🔥", "🌙", "💎", "🎵",
  "🪐", "🎲", "🦋", "🍓", "🎈", "🏔️"
];

const DIFFICULTIES = {
  "3x3": { cols: 3, rows: 3, label: "Level 1 · Training (3×3)", isTraining: true, maxTraps: 2, trapRatio: 0.4, previewMs: 3000, timeLimit: null, blockerCount: 0, blockerMs: 2000 },
  "4x4": { cols: 4, rows: 4, label: "Level 2 · Easy (4×4)", isTraining: false, trapRatio: 0.62, previewMs: 2200, timeLimit: 45, blockerCount: 1, blockerMs: 1700 },
  "5x4": { cols: 5, rows: 4, label: "Level 3 · Medium (5×4)", isTraining: false, trapRatio: 0.68, previewMs: 1850, timeLimit: 40, blockerCount: 2, blockerMs: 1450 },
  "6x4": { cols: 6, rows: 4, label: "Level 4 · Hard (6×4)", isTraining: false, trapRatio: 0.72, previewMs: 1650, timeLimit: 50, blockerCount: 3, blockerMs: 1250 }
};

const mainMenuEl = document.getElementById("main-menu");
const gameScreenEl = document.getElementById("game-screen");
const playBtn = document.getElementById("play-btn");
const levelsBtn = document.getElementById("levels-btn");
const howToPlayBtn = document.getElementById("how-to-play-btn");
const selectedLevelLabel = document.getElementById("selected-level-label");
const musicToggleBtn = document.getElementById("music-toggle-btn");
const sfxToggleBtn = document.getElementById("sfx-toggle-btn");
const menuBtn = document.getElementById("menu-btn");

const levelsModal = document.getElementById("levels-modal");
const closeLevelsBtn = document.getElementById("close-levels-btn");
const levelOptions = document.querySelectorAll(".level-option");

const howToPlayModal = document.getElementById("how-to-play-modal");
const closeHowBtn = document.getElementById("close-how-btn");

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const boardContainer = document.querySelector(".board-container");
const hudLevelEl = document.getElementById("hud-level");
const hudStatusEl = document.getElementById("hud-status");
const scoreEl = document.getElementById("score");
const movesEl = document.getElementById("moves");
const matchesEl = document.getElementById("matches");
const timerEl = document.getElementById("timer");
const difficultyEl = document.getElementById("difficulty");
const restartBtn = document.getElementById("restart-btn");
const winModal = document.getElementById("win-modal");
const winSummary = document.getElementById("win-summary");
const playAgainBtn = document.getElementById("play-again-btn");
const nextLevelBtn = document.getElementById("next-level-btn");
const winMenuBtn = document.getElementById("win-menu-btn");
const gameOverModal = document.getElementById("game-over-modal");
const gameOverSummary = document.getElementById("game-over-summary");
const retryBtn = document.getElementById("retry-btn");
const gameOverMenuBtn = document.getElementById("game-over-menu-btn");
// Clean, zero-dependency Web Audio engine for gentle puzzle music & SFX
const SoundEngine = (() => {
  let audioCtx = null;
  let musicEnabled = true;
  let sfxEnabled = true;
  let musicTimer = null;
  let noteStep = 0;
  // Soft pentatonic puzzle melody (Hz)
  const melody = [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66];

  function ensureContext() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = "sine", volume = 0.08, delay = 0) {
    const ctxAudio = ensureContext();
    if (!ctxAudio) return;
    const now = ctxAudio.currentTime + delay;
    const osc = ctxAudio.createOscillator();
    const gain = ctxAudio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctxAudio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function startMusic() {
    if (!musicEnabled || musicTimer !== null) return;
    ensureContext();
    musicTimer = setInterval(() => {
      if (!musicEnabled || document.hidden) return;
      const freq = melody[noteStep % melody.length];
      noteStep += 1;
      playTone(freq, 0.55, "sine", 0.025);
    }, 650);
  }

  function stopMusic() {
    if (musicTimer !== null) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function playClick() {
    if (!sfxEnabled) return;
    playTone(520, 0.07, "triangle", 0.06);
  }

  function playSafeMove() {
    if (!sfxEnabled) return;
    playTone(440, 0.1, "sine", 0.065);
    playTone(554.37, 0.12, "sine", 0.05, 0.05);
  }

  function playTrap() {
    if (!sfxEnabled) return;
    playTone(220, 0.22, "sawtooth", 0.06);
    playTone(164.81, 0.3, "sawtooth", 0.055, 0.09);
  }

  function playWin() {
    if (!sfxEnabled) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      playTone(freq, 0.24, "triangle", 0.07, i * 0.1);
    });
  }

  function playLose() {
    if (!sfxEnabled) return;
    [330, 293.66, 246.94, 196].forEach((freq, i) => {
      playTone(freq, 0.22, "sine", 0.065, i * 0.12);
    });
  }

  function toggleMusic() {
    musicEnabled = !musicEnabled;
    if (musicEnabled) startMusic();
    else stopMusic();
    return musicEnabled;
  }

  function toggleSfx() {
    sfxEnabled = !sfxEnabled;
    if (sfxEnabled) playClick();
    return sfxEnabled;
  }

  return { startMusic, stopMusic, playClick, playSafeMove, playTrap, playWin, playLose, toggleMusic, toggleSfx };
})();

function updateAudioButtons() {
  if (musicToggleBtn) musicToggleBtn.textContent = musicToggleBtn.textContent.startsWith("Music") ? `Music: ${musicToggleBtn.dataset.muted === "true" ? "Off" : "On"}` : "Music: On";
}

if (musicToggleBtn) {
  musicToggleBtn.addEventListener("click", () => {
    const enabled = SoundEngine.toggleMusic();
    musicToggleBtn.textContent = `Music: ${enabled ? "On" : "Off"}`;
  });
}

if (sfxToggleBtn) {
  sfxToggleBtn.addEventListener("click", () => {
    const enabled = SoundEngine.toggleSfx();
    sfxToggleBtn.textContent = `SFX: ${enabled ? "On" : "Off"}`;
  });
}

// Play a subtle click sound for UI buttons without overlapping music
document.addEventListener("click", (event) => {
  const btn = event.target.closest("button");
  if (!btn || btn === sfxToggleBtn || btn === musicToggleBtn) return;
  SoundEngine.startMusic();
  SoundEngine.playClick();
});

const LEVEL_ORDER = ["3x3", "4x4", "5x4", "6x4"];
const STORAGE_KEY = "tile_memory_unlocked_level";
let unlockedLevelIndex = loadUnlockedLevelIndex();

function loadUnlockedLevelIndex() {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    if (Number.isInteger(saved) && saved >= 0 && saved < LEVEL_ORDER.length) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 0; // Only Level 1 (index 0) unlocked by default
}

function saveUnlockedLevelIndex(index) {
  unlockedLevelIndex = Math.max(unlockedLevelIndex, Math.min(index, LEVEL_ORDER.length - 1));
  try {
    localStorage.setItem(STORAGE_KEY, String(unlockedLevelIndex));
  } catch {
    // Ignore storage errors
  }
}

function updateLevelLocks() {
  levelOptions.forEach((btn) => {
    const idx = LEVEL_ORDER.indexOf(btn.dataset.level);
    const locked = idx > unlockedLevelIndex;
    btn.disabled = locked;
    const meta = btn.querySelector(".level-meta");
    if (meta) {
      const baseText = meta.dataset.baseText || meta.textContent;
      meta.dataset.baseText = baseText;
      meta.textContent = locked ? "Locked" : baseText;
    }
  });

  Array.from(difficultyEl.options).forEach((option) => {
    const idx = LEVEL_ORDER.indexOf(option.value);
    option.disabled = idx > unlockedLevelIndex;
  });
}

let tiles = [];
let cols = 4;
let rows = 4;
let tileSize = 80;
let tileGap = 12;
let boardPadding = 14;
let flippedTiles = [];
let lockBoard = false;
let moves = 0;
let score = 0;
let matches = 0;
let totalPairs = 8;
let secondsElapsed = 0;
let timerId = null;
let gameStarted = false;
let hoveredIndex = -1;
let focusedIndex = -1;
let startIndex = 0;
let destIndex = 0;
let playerIndex = 0;
let playerDrawX = null;
let playerDrawY = null;
let playerAnimFrameId = null;
let isPreviewing = false;
let previewTimerId = null;
let trapResetTimerId = null;
let pendingEntryIndex = -1;
let isHandlingTrap = false;
let isTrainingMode = true;
let blockers = [];
let blockerIntervalId = null;
let blockerAnimFrameId = null;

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
  if (isTrainingMode || timerId !== null) return;
  timerId = setInterval(() => {
    if (secondsElapsed > 0) {
      secondsElapsed -= 1;
      timerEl.textContent = formatTime(secondsElapsed);
    }
    if (secondsElapsed <= 0) {
      stopTimer();
      handleGameOver("Time's up! You ran out of time before reaching the GOAL.");
    }
  }, 1000);
}

function stopTimer() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}

function setHudStatus(text) {
  if (hudStatusEl) hudStatusEl.textContent = text;
}

function updateStats() {
  const currentIdx = LEVEL_ORDER.indexOf(difficultyEl.value);
  if (hudLevelEl) hudLevelEl.textContent = String(currentIdx >= 0 ? currentIdx + 1 : 1);
  if (scoreEl) scoreEl.textContent = String(score);
  if (movesEl) movesEl.textContent = String(moves);
  if (matchesEl) matchesEl.textContent = `${matches} / ${totalPairs}`;
  if (timerEl) timerEl.textContent = isTrainingMode ? "Relaxed" : formatTime(secondsElapsed);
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

function getPlayerTargetPosition(index) {
  const tile = tiles[index];
  if (!tile) return { x: 0, y: 0 };
  const pr = Math.max(9, Math.floor(tileSize * 0.17));
  const centerX = tile.x + tileSize / 2;
  const centerY = tile.y + tileSize / 2;
  const isLandmark = index === startIndex || index === destIndex;
  return {
    x: isLandmark ? tile.x + tileSize - pr - 6 : centerX,
    y: isLandmark ? tile.y + pr + 6 : centerY - (tile.flipped || tile.matched ? tileSize * 0.22 : 0)
  };
}

function clearTrapResetTimer() {
  if (trapResetTimerId !== null) {
    clearTimeout(trapResetTimerId);
    trapResetTimerId = null;
  }
}

function onPlayerEnterTile(index) {
  if (isPreviewing || isHandlingTrap) return;
  const tile = tiles[index];
  if (!tile) return;

  if (tile.kind === "trap") {
    isHandlingTrap = true;
    tile.flipped = true;
    stopTimer();
    setHudStatus("Trap!");
    SoundEngine.playTrap();
    renderBoard();

    trapResetTimerId = setTimeout(() => {
      trapResetTimerId = null;
      handleGameOver();
    }, 550);
    return;
  }

  // Safe tile entered — reward first-time progress on each safe tile
  if (!tile.visited) {
    tile.visited = true;
    score += 10;
    updateStats();
    SoundEngine.playSafeMove();
  }
  renderBoard();

  if (index === destIndex) {
    handleWin();
  }
}

function animatePlayerToTarget() {
  if (playerAnimFrameId !== null) return;

  function step() {
    const target = getPlayerTargetPosition(playerIndex);
    if (playerDrawX === null || playerDrawY === null) {
      playerDrawX = target.x;
      playerDrawY = target.y;
    }

    const dx = target.x - playerDrawX;
    const dy = target.y - playerDrawY;
    const dist = Math.hypot(dx, dy);

    if (dist < 0.75) {
      playerDrawX = target.x;
      playerDrawY = target.y;
      playerAnimFrameId = null;
      renderBoard();

      if (pendingEntryIndex === playerIndex) {
        const entered = pendingEntryIndex;
        pendingEntryIndex = -1;
        onPlayerEnterTile(entered);
      }
      return;
    }

    playerDrawX += dx * 0.28;
    playerDrawY += dy * 0.28;
    renderBoard();
    playerAnimFrameId = requestAnimationFrame(step);
  }

  playerAnimFrameId = requestAnimationFrame(step);
}

function stopPlayerAnimation() {
  if (playerAnimFrameId !== null) {
    cancelAnimationFrame(playerAnimFrameId);
    playerAnimFrameId = null;
  }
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

    const showReveal = isPreviewing || tile.flipped || tile.matched;

    if (tile.matched) {
      ctx.fillStyle = tile.kind === "trap" ? "#fef2f2" : "#ecfdf5";
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = tile.kind === "trap" ? "#ef4444" : "#10b981";
      ctx.stroke();
    } else if (isPreviewing) {
      ctx.fillStyle = tile.kind === "trap" ? "#ffe4e6" : "#d1fae5";
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = 2;
      ctx.strokeStyle = tile.kind === "trap" ? "#f43f5e" : "#10b981";
      ctx.stroke();
    } else if (tile.flipped) {
      ctx.fillStyle = tile.kind === "trap" ? "#fff1f2" : "#ffffff";
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = 2;
      ctx.strokeStyle = tile.kind === "trap" ? "#f43f5e" : "#cbd5e1";
      ctx.stroke();
    } else if (tile.visited && tile.kind === "safe") {
      ctx.fillStyle = "#d1fae5";
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#10b981";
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

    // Subtle Start / Goal tile tint & border so both landmarks are clearly visible
    if (index === startIndex) {
      drawRoundedRect(x, y, tileSize, tileSize, radius);
      ctx.fillStyle = tile.flipped || tile.matched ? "rgba(56, 189, 248, 0.14)" : "rgba(56, 189, 248, 0.18)";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#0ea5e9";
      ctx.stroke();
    } else if (index === destIndex) {
      drawRoundedRect(x, y, tileSize, tileSize, radius);
      ctx.fillStyle = tile.flipped || tile.matched ? "rgba(245, 158, 11, 0.16)" : "rgba(245, 158, 11, 0.2)";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#f59e0b";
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
      ctx.font = `${Math.floor(tileSize * 0.46)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      const showBadge = index === startIndex || index === destIndex || tile.kind === "trap";
      ctx.fillText(tile.symbol, centerX, centerY - (showBadge ? tileSize * 0.08 : 0));
    } else if (isPreviewing && index !== startIndex && index !== destIndex) {
      ctx.font = `${Math.floor(tileSize * 0.36)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.fillText(tile.kind === "trap" ? "⚠️" : "✓", centerX, centerY - tileSize * 0.09);
    } else if (index === destIndex) {
      ctx.font = `${Math.floor(tileSize * 0.42)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.fillText("🏁", centerX, centerY - tileSize * 0.07);
    } else if (tile.visited && tile.kind === "safe" && index !== playerIndex) {
      ctx.fillStyle = "#059669";
      ctx.font = `800 ${Math.floor(tileSize * 0.38)}px system-ui, sans-serif`;
      ctx.fillText("✓", centerX, centerY + 1);
    } else if (index !== playerIndex) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
      ctx.font = `700 ${Math.floor(tileSize * 0.34)}px system-ui, sans-serif`;
      ctx.fillText("?", centerX, centerY + 1);
    }

    // Small corner checkmark badge for crossed safe tiles even when flipped or occupied
    if (!isPreviewing && tile.visited && tile.kind === "safe" && index !== startIndex && index !== destIndex && (tile.flipped || tile.matched || index === playerIndex)) {
      const checkR = Math.max(8, Math.floor(tileSize * 0.12));
      const cx = x + checkR + 5;
      const cy = y + checkR + 5;
      ctx.beginPath();
      ctx.arc(cx, cy, checkR, 0, Math.PI * 2);
      ctx.fillStyle = "#059669";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 ${Math.max(9, Math.floor(checkR * 1.25))}px system-ui, sans-serif`;
      ctx.fillText("✓", cx, cy + 0.5);
    }

    // Aligned bottom badge for Start, Goal, revealed Trap tiles, and Preview phase
    if (index === startIndex || index === destIndex || (showReveal && tile.kind === "trap") || isPreviewing) {
      const isTrap = tile.kind === "trap";
      const label = index === startIndex ? "START" : index === destIndex ? "GOAL" : isTrap ? "TRAP" : "SAFE";
      const badgeW = Math.min(tileSize - 12, Math.max(38, Math.floor(tileSize * 0.62)));
      const badgeH = Math.max(14, Math.floor(tileSize * 0.2));
      const badgeX = centerX - badgeW / 2;
      const badgeY = y + tileSize - badgeH - 5;

      drawRoundedRect(badgeX, badgeY, badgeW, badgeH, Math.floor(badgeH / 2));
      ctx.fillStyle = isTrap ? "#e11d48" : index === startIndex ? "#0284c7" : index === destIndex ? "#d97706" : "#059669";
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${Math.max(8, Math.floor(badgeH * 0.62))}px system-ui, sans-serif`;
      ctx.fillText(label, centerX, badgeY + badgeH / 2 + 0.5);
    }

    ctx.restore();
  });

  // Draw moving blockers smoothly above tiles
  if (blockers.length > 0 && !isPreviewing) {
    const bSize = Math.max(22, Math.floor(tileSize * 0.56));
    const bRadius = Math.max(6, Math.floor(bSize * 0.22));
    blockers.forEach((b) => {
      const target = getTileCenter(b.index);
      if (typeof b.drawX !== "number" || typeof b.drawY !== "number") {
        b.drawX = target.x;
        b.drawY = target.y;
      }
      const bx = b.drawX - bSize / 2;
      const by = b.drawY - bSize / 2;
      ctx.save();
      ctx.shadowColor = "rgba(15, 23, 42, 0.22)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;
      drawRoundedRect(bx, by, bSize, bSize, bRadius);
      ctx.fillStyle = "#f97316";
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${Math.floor(bSize * 0.5)}px system-ui, sans-serif`;
      ctx.fillText("✕", b.drawX, b.drawY + 1);
      ctx.restore();
    });
  }

  // Draw the player character last so it smoothly glides above tiles
  if (tiles[playerIndex]) {
    const target = getPlayerTargetPosition(playerIndex);
    if (playerDrawX === null || playerDrawY === null) {
      playerDrawX = target.x;
      playerDrawY = target.y;
    }

    const pr = Math.max(9, Math.floor(tileSize * 0.17));
    const px = playerDrawX;
    const py = playerDrawY;

    ctx.save();
    // Character shadow
    ctx.beginPath();
    ctx.ellipse(px, py + pr * 0.85, pr * 0.72, pr * 0.28, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(15, 23, 42, 0.25)";
    ctx.fill();

    // Character body
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fillStyle = "#4f46e5";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();

    // Friendly eyes
    const eyeOffsetX = pr * 0.32;
    const eyeOffsetY = -pr * 0.12;
    const eyeR = Math.max(1.5, pr * 0.15);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(px - eyeOffsetX, py + eyeOffsetY, eyeR, 0, Math.PI * 2);
    ctx.arc(px + eyeOffsetX, py + eyeOffsetY, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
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
  if (isPreviewing || isHandlingTrap) return;
  const index = getTileIndexAt(event.clientX, event.clientY);
  if (index === -1 || isBlocked(index)) return;
  focusedIndex = index;
  if (index !== playerIndex) {
    playerIndex = index;
    pendingEntryIndex = index;
    animatePlayerToTarget();
  }
  handleTileClick(tiles[index]);
}

function handleCanvasKeyDown(event) {
  if (tiles.length === 0 || isPreviewing || isHandlingTrap) return;

  const key = event.key;
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", " "].includes(key)) {
    event.preventDefault();
  }

  if (focusedIndex === -1) {
    focusedIndex = 0;
    playerIndex = 0;
    animatePlayerToTarget();
    if (key === "Enter" || key === " ") {
      handleTileClick(tiles[focusedIndex]);
    }
    return;
  }

  let row = Math.floor(playerIndex / cols);
  let col = playerIndex % cols;

  if (key === "ArrowRight" || key === "d" || key === "D") {
    col = Math.min(cols - 1, col + 1);
  } else if (key === "ArrowLeft" || key === "a" || key === "A") {
    col = Math.max(0, col - 1);
  } else if (key === "ArrowDown" || key === "s" || key === "S") {
    row = Math.min(rows - 1, row + 1);
  } else if (key === "ArrowUp" || key === "w" || key === "W") {
    row = Math.max(0, row - 1);
  } else if (key === "Enter" || key === " ") {
    handleTileClick(tiles[playerIndex]);
    return;
  } else {
    return;
  }

  const nextIndex = row * cols + col;
  if (nextIndex !== playerIndex && !isBlocked(nextIndex)) {
    playerIndex = nextIndex;
    focusedIndex = nextIndex;
    pendingEntryIndex = nextIndex;
    animatePlayerToTarget();
  }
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
  const currentIdx = LEVEL_ORDER.indexOf(difficultyEl.value);
  const hasNextLevel = currentIdx !== -1 && currentIdx < LEVEL_ORDER.length - 1;

  // Level completion bonus + time bonus on timed levels
  const levelBonus = 100 + Math.max(0, currentIdx) * 50;
  const timeBonus = isTrainingMode ? 0 : secondsElapsed * 2;
  score += levelBonus + timeBonus;
  updateStats();
  setHudStatus("Victory!");
  SoundEngine.playWin();

  if (hasNextLevel) {
    saveUnlockedLevelIndex(currentIdx + 1);
    updateLevelLocks();
  }

  nextLevelBtn.classList.toggle("hidden", !hasNextLevel);

  if (isTrainingMode) {
    winSummary.textContent = `Great job completing Level 1 in ${moves} moves! Score: ${score}. Level 2 is now unlocked.`;
  } else if (hasNextLevel) {
    winSummary.textContent = `You reached the goal in ${moves} moves with ${formatTime(secondsElapsed)} left. Score: ${score}. Next level unlocked!`;
  } else {
    winSummary.textContent = `Congratulations! You beat the final level in ${moves} moves with ${formatTime(secondsElapsed)} left. Score: ${score}!`;
  }
  winModal.classList.remove("hidden");
}

function getNeighbors(index, gridCols, gridRows) {
  const r = Math.floor(index / gridCols);
  const c = index % gridCols;
  const neighbors = [];
  if (r > 0) neighbors.push((r - 1) * gridCols + c);
  if (r < gridRows - 1) neighbors.push((r + 1) * gridCols + c);
  if (c > 0) neighbors.push(r * gridCols + (c - 1));
  if (c < gridCols - 1) neighbors.push(r * gridCols + (c + 1));
  return neighbors;
}

function generateSafePath(gridCols, gridRows) {
  const path = new Set();
  let r = 0;
  let c = 0;
  path.add(0);

  while (r < gridRows - 1 || c < gridCols - 1) {
    const canRight = c < gridCols - 1;
    const canDown = r < gridRows - 1;
    if (canRight && canDown) {
      if (Math.random() < 0.5) c += 1;
      else r += 1;
    } else if (canRight) {
      c += 1;
    } else {
      r += 1;
    }
    path.add(r * gridCols + c);
  }

  return path;
}

function hasValidPath(tileList, gridCols, gridRows, start, goal) {
  const queue = [start];
  const visited = new Set([start]);

  while (queue.length > 0) {
    const current = queue.shift();
    if (current === goal) return true;

    for (const next of getNeighbors(current, gridCols, gridRows)) {
      if (!visited.has(next) && tileList[next].kind !== "trap") {
        visited.add(next);
        queue.push(next);
      }
    }
  }

  return false;
}

function assignSafeAndTrapTiles(tileList, gridCols, gridRows, start, goal, maxTraps, trapRatio = 0.45) {
  const guaranteedPath = generateSafePath(gridCols, gridRows);
  const candidates = [];

  for (let i = 0; i < tileList.length; i++) {
    tileList[i].kind = "safe";
    if (i !== start && i !== goal && !guaranteedPath.has(i)) {
      candidates.push(i);
    }
  }

  const computedTraps = Math.max(2, Math.floor(candidates.length * trapRatio));
  const targetTraps = typeof maxTraps === "number" ? Math.min(maxTraps, computedTraps) : computedTraps;
  const shuffledCandidates = shuffle(candidates);

  for (let i = 0; i < targetTraps && i < shuffledCandidates.length; i++) {
    const idx = shuffledCandidates[i];
    tileList[idx].kind = "trap";
    if (!hasValidPath(tileList, gridCols, gridRows, start, goal)) {
      tileList[idx].kind = "safe";
    }
  }
}

function clearPreviewTimer() {
  if (previewTimerId !== null) {
    clearTimeout(previewTimerId);
    previewTimerId = null;
  }
}

function handleGameOver(customMessage) {
  stopTimer();
  clearBlockerTimers();
  isHandlingTrap = true;
  if (customMessage) {
    setHudStatus("Time's Up");
    gameOverSummary.textContent = customMessage;
  } else {
    setHudStatus("Game Over");
    const safeSteps = tiles.filter((t) => t.visited && t.kind === "safe").length;
    gameOverSummary.textContent = `You stepped on a trap after reaching ${safeSteps} safe tile${safeSteps === 1 ? "" : "s"}. Watch the preview carefully and try again!`;
  }
  SoundEngine.playLose();
  gameOverModal.classList.remove("hidden");
}

function isBlocked(index) {
  return blockers.some((b) => b.index === index);
}

function getTileCenter(index) {
  const tile = tiles[index];
  if (!tile) return { x: 0, y: 0 };
  return { x: tile.x + tileSize / 2, y: tile.y + tileSize / 2 };
}

function clearBlockerTimers() {
  if (blockerIntervalId !== null) {
    clearInterval(blockerIntervalId);
    blockerIntervalId = null;
  }
  if (blockerAnimFrameId !== null) {
    cancelAnimationFrame(blockerAnimFrameId);
    blockerAnimFrameId = null;
  }
}

function hasValidPathWithBlockers(tileList, gridCols, gridRows, start, goal, blockedSet) {
  const queue = [start];
  const visited = new Set([start]);

  while (queue.length > 0) {
    const current = queue.shift();
    if (current === goal) return true;

    for (const next of getNeighbors(current, gridCols, gridRows)) {
      if (!visited.has(next) && tileList[next].kind !== "trap" && !blockedSet.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }

  return false;
}

function spawnBlockers(count) {
  blockers = [];
  if (count <= 0) return;

  const candidates = shuffle(
    tiles
      .map((_, i) => i)
      .filter((i) => i !== startIndex && i !== destIndex && tiles[i].kind !== "trap")
  );

  for (const idx of candidates) {
    if (blockers.length >= count) break;
    const nextBlocked = new Set(blockers.map((b) => b.index));
    nextBlocked.add(idx);
    if (hasValidPathWithBlockers(tiles, cols, rows, startIndex, destIndex, nextBlocked)) {
      const center = getTileCenter(idx);
      blockers.push({ index: idx, drawX: center.x, drawY: center.y });
    }
  }
}

function animateBlockers() {
  if (blockerAnimFrameId !== null) return;

  function step() {
    let stillMoving = false;

    blockers.forEach((b) => {
      const target = getTileCenter(b.index);
      const dx = target.x - b.drawX;
      const dy = target.y - b.drawY;
      if (Math.hypot(dx, dy) > 0.75) {
        b.drawX += dx * 0.2;
        b.drawY += dy * 0.2;
        stillMoving = true;
      } else {
        b.drawX = target.x;
        b.drawY = target.y;
      }
    });

    renderBoard();

    if (stillMoving) {
      blockerAnimFrameId = requestAnimationFrame(step);
    } else {
      blockerAnimFrameId = null;
    }
  }

  blockerAnimFrameId = requestAnimationFrame(step);
}

function stepBlockers() {
  if (isPreviewing || isHandlingTrap || blockers.length === 0) return;

  let moved = false;
  for (const blocker of blockers) {
    const neighbors = shuffle(getNeighbors(blocker.index, cols, rows));
    for (const next of neighbors) {
      if (
        next === startIndex ||
        next === destIndex ||
        next === playerIndex ||
        tiles[next].kind === "trap" ||
        isBlocked(next)
      ) {
        continue;
      }

      const testBlocked = new Set(blockers.map((b) => (b === blocker ? next : b.index)));
      if (hasValidPathWithBlockers(tiles, cols, rows, startIndex, destIndex, testBlocked)) {
        blocker.index = next;
        moved = true;
        break;
      }
    }
  }

  if (moved) {
    animateBlockers();
  }
}

function startBlockerMovement(intervalMs = 1600) {
  clearBlockerTimers();
  if (blockers.length === 0) return;
  blockerIntervalId = setInterval(stepBlockers, intervalMs);
}

function initGame() {
  stopTimer();
  clearPreviewTimer();
  clearTrapResetTimer();
  clearBlockerTimers();
  stopPlayerAnimation();
  flippedTiles = [];
  isPreviewing = true;
  isHandlingTrap = false;
  pendingEntryIndex = -1;
  lockBoard = true;
  hoveredIndex = -1;
  focusedIndex = 0;
  playerDrawX = null;
  playerDrawY = null;
  moves = 0;
  score = 0;
  matches = 0;
  secondsElapsed = 0;
  gameStarted = false;
  winModal.classList.add("hidden");
  gameOverModal.classList.add("hidden");

  const config = DIFFICULTIES[difficultyEl.value] || DIFFICULTIES["3x3"];
  cols = config.cols;
  rows = config.rows;
  isTrainingMode = Boolean(config.isTraining);
  secondsElapsed = isTrainingMode ? 0 : config.timeLimit || 45;
  totalPairs = Math.floor((cols * rows) / 2);

  const selectedSymbols = shuffle(SYMBOLS).slice(0, totalPairs);
  const deck = shuffle([...selectedSymbols, ...selectedSymbols]);
  while (deck.length < cols * rows) {
    deck.push("⭐");
  }

  tiles = deck.map((symbol) => ({
    symbol,
    kind: "safe",
    visited: false,
    flipped: false,
    matched: false,
    x: 0,
    y: 0
  }));

  startIndex = 0;
  destIndex = tiles.length - 1;
  playerIndex = startIndex;
  tiles[startIndex].visited = true;
  assignSafeAndTrapTiles(tiles, cols, rows, startIndex, destIndex, config.maxTraps, config.trapRatio);

  updateStats();
  setHudStatus("Memorize...");
  resizeCanvas();

  const blockerCount = typeof config.blockerCount === "number" ? config.blockerCount : 0;
  spawnBlockers(blockerCount);

  // Briefly reveal safe and trap tiles, then hide them so the player relies on memory
  previewTimerId = setTimeout(() => {
    isPreviewing = false;
    lockBoard = false;
    previewTimerId = null;
    startBlockerMovement(config.blockerMs || 1600);
    if (!isTrainingMode) {
      gameStarted = true;
      startTimer();
    }
    setHudStatus("Active");
    renderBoard();
    canvas.focus({ preventScroll: true });
  }, config.previewMs || 2500);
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
  const idx = LEVEL_ORDER.indexOf(level);
  if (!DIFFICULTIES[level] || idx > unlockedLevelIndex) return;
  difficultyEl.value = level;
  selectedLevelLabel.textContent = DIFFICULTIES[level].label;
  levelOptions.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.level === level);
  });
}

function closeAllModals() {
  levelsModal.classList.add("hidden");
  howToPlayModal.classList.add("hidden");
  winModal.classList.add("hidden");
  gameOverModal.classList.add("hidden");
}

function showGame() {
  closeAllModals();
  mainMenuEl.classList.add("hidden");
  gameScreenEl.classList.remove("hidden");
  initGame();
}

function showMenu() {
  stopTimer();
  clearPreviewTimer();
  clearTrapResetTimer();
  clearBlockerTimers();
  stopPlayerAnimation();
  isPreviewing = false;
  isHandlingTrap = false;
  pendingEntryIndex = -1;
  closeAllModals();
  updateLevelLocks();
  gameScreenEl.classList.add("hidden");
  mainMenuEl.classList.remove("hidden");
}

playBtn.addEventListener("click", showGame);
menuBtn.addEventListener("click", showMenu);
winMenuBtn.addEventListener("click", showMenu);
gameOverMenuBtn.addEventListener("click", showMenu);
retryBtn.addEventListener("click", initGame);

levelsBtn.addEventListener("click", () => {
  closeAllModals();
  updateLevelLocks();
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
nextLevelBtn.addEventListener("click", () => {
  const currentIdx = LEVEL_ORDER.indexOf(difficultyEl.value);
  if (currentIdx !== -1 && currentIdx < LEVEL_ORDER.length - 1) {
    setLevel(LEVEL_ORDER[currentIdx + 1]);
    initGame();
  }
});

updateLevelLocks();
setLevel("3x3");
