import { BOARD_HEIGHT, BOARD_WIDTH, PIECES, TARGET_LINES, createEngine } from "./engine.js";

const COLORS = {
  I: "#42e8ff",
  O: "#ffe45c",
  T: "#b878ff",
  J: "#5d8cff",
  L: "#ff9b42",
  S: "#6cff87",
  Z: "#ff5d7a"
};

const boardCanvas = document.querySelector("#board");
const holdCanvas = document.querySelector("#hold");
const nextCanvas = document.querySelector("#next");
const overlay = document.querySelector("#overlay");
const ui = {
  time: document.querySelector("#time"),
  best: document.querySelector("#best"),
  lines: document.querySelector("#lines"),
  score: document.querySelector("#score"),
  level: document.querySelector("#level")
};

const audio = {
  context: null,
  beep(frequency, duration = 0.04, gain = 0.035) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.context ||= new AudioContext();
    const oscillator = this.context.createOscillator();
    const volume = this.context.createGain();
    oscillator.frequency.value = frequency;
    oscillator.type = "square";
    volume.gain.value = gain;
    oscillator.connect(volume);
    volume.connect(this.context.destination);
    oscillator.start();
    oscillator.stop(this.context.currentTime + duration);
  }
};

const engine = createEngine({ now: () => performance.now() });
let lastEvent = "";
let lastTimestamp = performance.now();
let best = Number(localStorage.getItem("stackline.best") || 0);

function resizeCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(1, Math.round(rect.width * ratio));
  const height = Math.max(1, Math.round(rect.height * ratio));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
}

function formatTime(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "--:--.---";
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const milli = Math.floor(ms % 1000);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(milli).padStart(3, "0")}`;
}

function drawCell(ctx, x, y, size, type, alpha = 1) {
  const color = COLORS[type] || "#f5f1e8";
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
  ctx.fillRect(x + 1, y + 1, size - 2, Math.max(2, size * 0.16));
  ctx.fillStyle = "rgba(0, 0, 0, 0.24)";
  ctx.fillRect(x + 1, y + size - Math.max(3, size * 0.18), size - 2, Math.max(2, size * 0.14));
  ctx.restore();
}

function drawMini(canvas, type, queueIndex = 0) {
  resizeCanvas(canvas);
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "rgba(255,255,255,0.025)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (!type) return;
  const size = Math.min(canvas.width / 5.5, canvas.height / 4.8);
  const cells = PIECES[type][0];
  const minX = Math.min(...cells.map(([x]) => x));
  const maxX = Math.max(...cells.map(([x]) => x));
  const minY = Math.min(...cells.map(([, y]) => y));
  const maxY = Math.max(...cells.map(([, y]) => y));
  const width = (maxX - minX + 1) * size;
  const height = (maxY - minY + 1) * size;
  const ox = (canvas.width - width) / 2 - minX * size;
  const oy = (canvas.height - height) / 2 - minY * size + queueIndex * 0;
  for (const [x, y] of cells) {
    drawCell(ctx, ox + x * size, oy + y * size, size, type);
  }
}

function drawNext() {
  resizeCanvas(nextCanvas);
  const ctx = nextCanvas.getContext("2d");
  ctx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  ctx.fillStyle = "rgba(255,255,255,0.025)";
  ctx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
  const pieceHeight = nextCanvas.height / 5;
  engine.state.queue.slice(0, 5).forEach((type, index) => {
    const size = Math.min(nextCanvas.width / 6, pieceHeight / 4.5);
    const cells = PIECES[type][0];
    const ox = nextCanvas.width / 2 - 2 * size;
    const oy = index * pieceHeight + pieceHeight / 2 - 2 * size;
    for (const [x, y] of cells) {
      drawCell(ctx, ox + x * size, oy + y * size, size, type, 1 - index * 0.08);
    }
  });
}

function drawBoard() {
  resizeCanvas(boardCanvas);
  const ctx = boardCanvas.getContext("2d");
  const size = Math.min(boardCanvas.width / BOARD_WIDTH, boardCanvas.height / BOARD_HEIGHT);
  const ox = (boardCanvas.width - BOARD_WIDTH * size) / 2;
  const oy = (boardCanvas.height - BOARD_HEIGHT * size) / 2;

  ctx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
  ctx.fillStyle = "#0b0c0f";
  ctx.fillRect(0, 0, boardCanvas.width, boardCanvas.height);
  ctx.strokeStyle = "rgba(245, 241, 232, 0.08)";
  ctx.lineWidth = 1;

  for (let y = 0; y <= BOARD_HEIGHT; y += 1) {
    ctx.beginPath();
    ctx.moveTo(ox, oy + y * size);
    ctx.lineTo(ox + BOARD_WIDTH * size, oy + y * size);
    ctx.stroke();
  }
  for (let x = 0; x <= BOARD_WIDTH; x += 1) {
    ctx.beginPath();
    ctx.moveTo(ox + x * size, oy);
    ctx.lineTo(ox + x * size, oy + BOARD_HEIGHT * size);
    ctx.stroke();
  }

  engine.state.board.forEach((row, y) => {
    row.forEach((type, x) => {
      if (type) drawCell(ctx, ox + x * size, oy + y * size, size, type);
    });
  });

  const ghost = engine.ghost();
  if (ghost) {
    for (const [x, y] of engine.cells(ghost)) {
      if (y >= 0) drawCell(ctx, ox + x * size, oy + y * size, size, ghost.type, 0.2);
    }
  }

  if (engine.state.active) {
    for (const [x, y] of engine.cells()) {
      if (y >= 0) drawCell(ctx, ox + x * size, oy + y * size, size, engine.state.active.type);
    }
  }

  ctx.strokeStyle = "rgba(215, 255, 74, 0.72)";
  ctx.lineWidth = Math.max(2, size * 0.08);
  ctx.strokeRect(ox + 1, oy + 1, BOARD_WIDTH * size - 2, BOARD_HEIGHT * size - 2);
}

function updateUi() {
  ui.time.textContent = formatTime(engine.state.finished ? engine.state.elapsedMs : performance.now() - engine.state.startedAt);
  ui.best.textContent = best ? formatTime(best) : "--:--.---";
  ui.lines.textContent = `${Math.min(engine.state.lines, TARGET_LINES)} / ${TARGET_LINES}`;
  ui.score.textContent = engine.state.score.toLocaleString();
  ui.level.textContent = String(engine.state.level);

  overlay.classList.toggle("visible", engine.state.paused || engine.state.gameOver || engine.state.finished);
  if (engine.state.finished) {
    overlay.querySelector("strong").textContent = "Clear";
    overlay.querySelector("span").textContent = "R restarts the sprint";
  } else if (engine.state.gameOver) {
    overlay.querySelector("strong").textContent = "Top out";
    overlay.querySelector("span").textContent = "R restarts the sprint";
  } else if (engine.state.paused) {
    overlay.querySelector("strong").textContent = "Paused";
    overlay.querySelector("span").textContent = "P resumes";
  }
}

function handleEventSound() {
  if (engine.state.lastEvent === lastEvent) return;
  lastEvent = engine.state.lastEvent;
  if (lastEvent === "hard_drop") audio.beep(180, 0.035, 0.03);
  if (lastEvent.startsWith("clear")) audio.beep(520, 0.06, 0.04);
  if (lastEvent === "quad") audio.beep(720, 0.08, 0.045);
  if (lastEvent === "sprint_complete") audio.beep(960, 0.16, 0.05);
}

function updateBest() {
  if (!engine.state.finished) return;
  if (!best || engine.state.elapsedMs < best) {
    best = engine.state.elapsedMs;
    localStorage.setItem("stackline.best", String(best));
  }
}

function act(action) {
  if (action === "left") engine.move(-1, 0);
  if (action === "right") engine.move(1, 0);
  if (action === "soft") {
    if (engine.move(0, 1)) engine.state.score += 1;
  }
  if (action === "rotate") engine.rotate(1);
  if (action === "rotateBack") engine.rotate(-1);
  if (action === "hard") engine.hardDrop();
  if (action === "hold") engine.holdPiece();
  if (action === "pause") engine.setPaused(!engine.state.paused);
  if (action === "restart") {
    engine.reset();
    overlay.classList.remove("visible");
  }
}

window.addEventListener("keydown", (event) => {
  const keymap = {
    ArrowLeft: "left",
    ArrowRight: "right",
    ArrowDown: "soft",
    ArrowUp: "rotate",
    " ": "hard",
    KeyX: "rotate",
    KeyZ: "rotateBack",
    KeyC: "hold",
    ShiftLeft: "hold",
    ShiftRight: "hold",
    KeyP: "pause",
    KeyR: "restart"
  };
  const action = keymap[event.code];
  if (!action) return;
  event.preventDefault();
  act(action);
});

document.querySelectorAll("[data-action]").forEach((button) => {
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    act(button.dataset.action);
  });
});

function frame(timestamp) {
  if (timestamp - lastTimestamp > 16) {
    engine.tick(timestamp);
    lastTimestamp = timestamp;
  }
  updateBest();
  handleEventSound();
  drawBoard();
  drawMini(holdCanvas, engine.state.hold);
  drawNext();
  updateUi();
  requestAnimationFrame(frame);
}

window.addEventListener("resize", () => {
  drawBoard();
  drawMini(holdCanvas, engine.state.hold);
  drawNext();
});

requestAnimationFrame(frame);
