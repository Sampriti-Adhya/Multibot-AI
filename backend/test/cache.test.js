import { test } from "node:test";
import assert from "node:assert/strict";
import { createCache, makeCacheKey } from "../src/services/cache.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test("stores and returns a value, and counts hits and misses", () => {
  const cache = createCache();
  cache.set("k", "value");
  assert.equal(cache.get("k"), "value");
  assert.equal(cache.get("missing"), undefined);
  assert.deepEqual(cache.stats(), { size: 1, hits: 1, misses: 1 });
});

test("entries expire after the TTL", async () => {
  const cache = createCache({ ttlMs: 30 });
  cache.set("k", "value");
  await sleep(60);
  assert.equal(cache.get("k"), undefined);
  assert.equal(cache.stats().size, 0);
});

test("the least recently used entry is dropped when the cache is full", () => {
  const cache = createCache({ max: 2 });
  cache.set("a", 1);
  cache.set("b", 2);
  cache.get("a"); // "a" is now more recent than "b"
  cache.set("c", 3); // pushes out "b"
  assert.equal(cache.get("b"), undefined);
  assert.equal(cache.get("a"), 1);
  assert.equal(cache.get("c"), 3);
});

test("cache keys ignore case and extra spaces, but not the assistant or style", () => {
  const base = makeCacheKey("fitness", "casual", "How do I   improve push-ups?");
  assert.equal(base, makeCacheKey("fitness", "casual", "  how do i improve PUSH-UPS? "));
  assert.notEqual(base, makeCacheKey("study", "casual", "how do i improve push-ups?"));
  assert.notEqual(base, makeCacheKey("fitness", "brief", "how do i improve push-ups?"));
});
