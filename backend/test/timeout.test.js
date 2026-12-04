import { test } from "node:test";
import assert from "node:assert/strict";
import { TimeoutError, withIdleTimeout } from "../src/utils/timeout.js";

async function collect(iterable) {
  const out = [];
  for await (const item of iterable) out.push(item);
  return out;
}

test("passes every piece through when the stream is healthy", async () => {
  async function* healthy() {
    yield "a";
    yield "b";
    yield "c";
  }
  assert.deepEqual(await collect(withIdleTimeout(healthy(), 500)), ["a", "b", "c"]);
});

test("throws a TimeoutError (code AI_TIMEOUT) when the stream goes silent", async () => {
  async function* stalls() {
    yield "first";
    await new Promise(() => {}); // never finishes
  }

  const seen = [];
  await assert.rejects(
    async () => {
      for await (const piece of withIdleTimeout(stalls(), 50)) seen.push(piece);
    },
    (err) => {
      assert.ok(err instanceof TimeoutError);
      assert.equal(err.code, "AI_TIMEOUT");
      return true;
    }
  );
  assert.deepEqual(seen, ["first"]); // what arrived before the silence was still delivered
});

test("times out if the very first piece never arrives", async () => {
  async function* neverStarts() {
    await new Promise(() => {});
    yield "unreachable";
  }
  await assert.rejects(collect(withIdleTimeout(neverStarts(), 50)), { code: "AI_TIMEOUT" });
});

test("errors from the stream itself are passed along unchanged", async () => {
  async function* broken() {
    yield "ok";
    throw new Error("boom");
  }
  await assert.rejects(collect(withIdleTimeout(broken(), 500)), { message: "boom" });
});
