import assert from "node:assert/strict";
import { BOARD_HEIGHT, BOARD_WIDTH, TARGET_LINES, createEngine } from "../src/engine.js";

let cursor = 0;
const randomValues = [0.01, 0.21, 0.41, 0.61, 0.81, 0.31, 0.51, 0.71, 0.91];
const engine = createEngine({
  random: () => randomValues[cursor++ % randomValues.length],
  now: () => 0
});

assert.equal(engine.state.board.length, BOARD_HEIGHT);
assert.equal(engine.state.board[0].length, BOARD_WIDTH);
assert.ok(engine.state.active);
assert.ok(engine.state.queue.length >= 6);

const originalX = engine.state.active.x;
engine.move(1, 0);
assert.equal(engine.state.active.x, originalX + 1);

const originalRotation = engine.state.active.rotation;
engine.rotate(1);
assert.equal(engine.state.active.rotation, (originalRotation + 1) % 4);

const held = engine.state.active.type;
assert.equal(engine.holdPiece(), true);
assert.equal(engine.state.hold, held);
assert.equal(engine.holdPiece(), false);

engine.reset();
engine.state.active = { type: "I", x: 3, y: 16, rotation: 0 };
for (let x = 0; x < BOARD_WIDTH; x += 1) {
  if (x < 3 || x > 6) engine.state.board[17][x] = "O";
}
engine.lock();
assert.equal(engine.state.lines, 1);

engine.reset();
engine.state.lines = TARGET_LINES - 1;
engine.state.active = { type: "I", x: 3, y: 16, rotation: 0 };
for (let x = 0; x < BOARD_WIDTH; x += 1) {
  if (x < 3 || x > 6) engine.state.board[17][x] = "O";
}
engine.lock();
assert.equal(engine.state.finished, true);
assert.equal(engine.state.lines, TARGET_LINES);

console.log("engine smoke tests passed");
