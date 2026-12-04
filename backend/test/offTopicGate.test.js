import { test } from "node:test";
import assert from "node:assert/strict";
import { createOffTopicGate } from "../src/utils/offTopicGate.js";

const MARKER = "[[OFF_TOPIC]]";

// Feed pieces through a gate, like the chat service does, and report what the user would see.
function run(pieces) {
  const gate = createOffTopicGate(MARKER);
  let shown = "";
  for (const piece of pieces) {
    shown += gate.push(piece);
    if (gate.blocked) break;
  }
  shown += gate.end();
  return { shown, blocked: gate.blocked };
}

test("normal text passes through unchanged", () => {
  assert.deepEqual(run(["Hel", "lo wor", "ld"]), { shown: "Hello world", blocked: false });
});

test("the marker in one piece is blocked", () => {
  assert.deepEqual(run(["[[OFF_TOPIC]]"]), { shown: "", blocked: true });
});

test("the marker split across pieces is blocked and nothing leaks", () => {
  assert.deepEqual(run(["[[OFF", "_TOP", "IC]]"]), { shown: "", blocked: true });
});

test("the marker followed by extra text is still blocked", () => {
  assert.deepEqual(run(["[[OFF_TOPIC]] sorry, wrong topic"]), { shown: "", blocked: true });
});

test("leading whitespace before the marker is tolerated", () => {
  assert.deepEqual(run(["\n ", "[[OFF_TOPIC]]"]), { shown: "", blocked: true });
});

test("text that merely starts with a bracket is not blocked", () => {
  assert.deepEqual(run(["[1] Inception, ", "2010"]), { shown: "[1] Inception, 2010", blocked: false });
});

test("a short reply that is only the start of the marker is released at the end", () => {
  assert.deepEqual(run(["[["]), { shown: "[[", blocked: false });
});

test("a stream with no pieces shows nothing and is not blocked", () => {
  assert.deepEqual(run([]), { shown: "", blocked: false });
});
