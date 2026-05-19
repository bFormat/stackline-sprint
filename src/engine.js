export const BOARD_WIDTH = 10;
export const BOARD_HEIGHT = 20;
export const TARGET_LINES = 40;

export const PIECES = {
  I: [
    [[0, 1], [1, 1], [2, 1], [3, 1]],
    [[2, 0], [2, 1], [2, 2], [2, 3]],
    [[0, 2], [1, 2], [2, 2], [3, 2]],
    [[1, 0], [1, 1], [1, 2], [1, 3]]
  ],
  O: [
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]]
  ],
  T: [
    [[1, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [1, 1], [2, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [1, 2]],
    [[1, 0], [0, 1], [1, 1], [1, 2]]
  ],
  J: [
    [[0, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [2, 2]],
    [[1, 0], [1, 1], [0, 2], [1, 2]]
  ],
  L: [
    [[2, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [1, 1], [1, 2], [2, 2]],
    [[0, 1], [1, 1], [2, 1], [0, 2]],
    [[0, 0], [1, 0], [1, 1], [1, 2]]
  ],
  S: [
    [[1, 0], [2, 0], [0, 1], [1, 1]],
    [[1, 0], [1, 1], [2, 1], [2, 2]],
    [[1, 1], [2, 1], [0, 2], [1, 2]],
    [[0, 0], [0, 1], [1, 1], [1, 2]]
  ],
  Z: [
    [[0, 0], [1, 0], [1, 1], [2, 1]],
    [[2, 0], [1, 1], [2, 1], [1, 2]],
    [[0, 1], [1, 1], [1, 2], [2, 2]],
    [[1, 0], [0, 1], [1, 1], [0, 2]]
  ]
};

const BAG = Object.keys(PIECES);
const KICKS = [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0]];
const LINE_SCORE = [0, 100, 300, 500, 800];

function emptyBoard() {
  return Array.from({ length: BOARD_HEIGHT }, () => Array(BOARD_WIDTH).fill(null));
}

function shuffle(values, random) {
  const items = [...values];
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function clonePiece(piece) {
  return piece ? { ...piece } : null;
}

export function createEngine(options = {}) {
  const random = options.random || Math.random;
  const now = options.now || (() => 0);
  const state = {
    board: emptyBoard(),
    active: null,
    queue: [],
    hold: null,
    canHold: true,
    score: 0,
    lines: 0,
    level: 1,
    combo: -1,
    pieces: 0,
    gameOver: false,
    finished: false,
    paused: false,
    startedAt: now(),
    elapsedMs: 0,
    lastFallAt: now(),
    groundedAt: null,
    lastEvent: "ready"
  };

  function refillQueue() {
    while (state.queue.length < 7) {
      state.queue.push(...shuffle(BAG, random));
    }
  }

  function makePiece(type) {
    return { type, x: type === "O" ? 3 : 3, y: -2, rotation: 0 };
  }

  function cells(piece = state.active) {
    if (!piece) return [];
    return PIECES[piece.type][piece.rotation].map(([x, y]) => [
      piece.x + x,
      piece.y + y
    ]);
  }

  function collides(piece) {
    return cells(piece).some(([x, y]) => {
      if (x < 0 || x >= BOARD_WIDTH || y >= BOARD_HEIGHT) return true;
      if (y < 0) return false;
      return Boolean(state.board[y][x]);
    });
  }

  function spawn(type = null) {
    refillQueue();
    const nextType = type || state.queue.shift();
    refillQueue();
    state.active = makePiece(nextType);
    state.canHold = true;
    state.groundedAt = null;
    state.lastFallAt = now();
    if (collides(state.active)) {
      state.gameOver = true;
      state.lastEvent = "top_out";
      return false;
    }
    state.lastEvent = "spawn";
    return true;
  }

  function reset() {
    state.board = emptyBoard();
    state.active = null;
    state.queue = [];
    state.hold = null;
    state.canHold = true;
    state.score = 0;
    state.lines = 0;
    state.level = 1;
    state.combo = -1;
    state.pieces = 0;
    state.gameOver = false;
    state.finished = false;
    state.paused = false;
    state.startedAt = now();
    state.elapsedMs = 0;
    state.lastFallAt = now();
    state.groundedAt = null;
    state.lastEvent = "ready";
    spawn();
  }

  function move(dx, dy) {
    if (!state.active || state.paused || state.gameOver || state.finished) return false;
    const moved = { ...state.active, x: state.active.x + dx, y: state.active.y + dy };
    if (collides(moved)) return false;
    state.active = moved;
    if (dy > 0 || dx !== 0) state.groundedAt = null;
    state.lastEvent = dy > 0 ? "soft_drop" : "move";
    return true;
  }

  function rotate(direction = 1) {
    if (!state.active || state.paused || state.gameOver || state.finished) return false;
    const rotation = (state.active.rotation + direction + 4) % 4;
    for (const [kx, ky] of KICKS) {
      const rotated = {
        ...state.active,
        x: state.active.x + kx,
        y: state.active.y + ky,
        rotation
      };
      if (!collides(rotated)) {
        state.active = rotated;
        state.groundedAt = null;
        state.lastEvent = "rotate";
        return true;
      }
    }
    return false;
  }

  function ghost() {
    if (!state.active) return null;
    const piece = clonePiece(state.active);
    while (!collides({ ...piece, y: piece.y + 1 })) {
      piece.y += 1;
    }
    return piece;
  }

  function clearLines() {
    let cleared = 0;
    for (let y = BOARD_HEIGHT - 1; y >= 0; y -= 1) {
      if (state.board[y].every(Boolean)) {
        state.board.splice(y, 1);
        state.board.unshift(Array(BOARD_WIDTH).fill(null));
        cleared += 1;
        y += 1;
      }
    }
    if (cleared) {
      state.lines += cleared;
      state.combo += 1;
      state.level = Math.floor(state.lines / 10) + 1;
      state.score += LINE_SCORE[cleared] * state.level + Math.max(0, state.combo) * 50;
      state.lastEvent = cleared === 4 ? "quad" : `clear_${cleared}`;
    } else {
      state.combo = -1;
      state.lastEvent = "lock";
    }
    if (state.lines >= TARGET_LINES) {
      state.finished = true;
      state.elapsedMs = now() - state.startedAt;
      state.lastEvent = "sprint_complete";
    }
    return cleared;
  }

  function lock() {
    if (!state.active) return 0;
    for (const [x, y] of cells()) {
      if (y < 0) {
        state.gameOver = true;
        state.lastEvent = "top_out";
        return 0;
      }
      state.board[y][x] = state.active.type;
    }
    state.pieces += 1;
    state.active = null;
    const cleared = clearLines();
    if (!state.finished && !state.gameOver) spawn();
    return cleared;
  }

  function hardDrop() {
    if (!state.active || state.paused || state.gameOver || state.finished) return 0;
    let distance = 0;
    while (move(0, 1)) distance += 1;
    state.score += distance * 2;
    state.lastEvent = "hard_drop";
    lock();
    return distance;
  }

  function holdPiece() {
    if (!state.active || !state.canHold || state.paused || state.gameOver || state.finished) {
      return false;
    }
    const current = state.active.type;
    if (state.hold) {
      const held = state.hold;
      state.hold = current;
      state.active = makePiece(held);
      if (collides(state.active)) state.gameOver = true;
    } else {
      state.hold = current;
      spawn();
    }
    state.canHold = false;
    state.groundedAt = null;
    state.lastEvent = "hold";
    return true;
  }

  function gravityInterval() {
    return Math.max(55, 850 - (state.level - 1) * 65);
  }

  function tick(timestamp = now()) {
    if (state.paused || state.gameOver || state.finished) return;
    state.elapsedMs = timestamp - state.startedAt;
    const interval = gravityInterval();
    if (timestamp - state.lastFallAt < interval) return;
    state.lastFallAt = timestamp;
    if (move(0, 1)) return;
    if (state.groundedAt === null) {
      state.groundedAt = timestamp;
      return;
    }
    if (timestamp - state.groundedAt >= 450) {
      lock();
    }
  }

  function setPaused(value) {
    if (state.gameOver || state.finished) return;
    state.paused = value;
    state.lastEvent = value ? "pause" : "resume";
  }

  reset();

  return {
    state,
    cells,
    collides,
    move,
    rotate,
    hardDrop,
    holdPiece,
    ghost,
    lock,
    tick,
    reset,
    setPaused,
    gravityInterval
  };
}
