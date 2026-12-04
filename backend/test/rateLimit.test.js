import { test } from "node:test";
import assert from "node:assert/strict";
import { createLimiter, rateLimit } from "../src/middleware/rateLimit.js";

test("allows up to max requests, then blocks", () => {
  const limiter = createLimiter({ windowMs: 60_000, max: 3 });
  assert.equal(limiter.hit("u1").allowed, true);
  assert.equal(limiter.hit("u1").allowed, true);
  assert.equal(limiter.hit("u1").allowed, true);
  const fourth = limiter.hit("u1");
  assert.equal(fourth.allowed, false);
  assert.ok(fourth.retryAfterSec >= 1 && fourth.retryAfterSec <= 60);
});

test("each user has their own allowance", () => {
  const limiter = createLimiter({ windowMs: 60_000, max: 1 });
  assert.equal(limiter.hit("alice").allowed, true);
  assert.equal(limiter.hit("alice").allowed, false);
  assert.equal(limiter.hit("bob").allowed, true);
});

test("the allowance resets after the window", async () => {
  const limiter = createLimiter({ windowMs: 40, max: 1 });
  assert.equal(limiter.hit("u").allowed, true);
  assert.equal(limiter.hit("u").allowed, false);
  await new Promise((resolve) => setTimeout(resolve, 70));
  assert.equal(limiter.hit("u").allowed, true);
});

test("the middleware passes an HttpError 429 and sets Retry-After", () => {
  const mw = rateLimit({ max: 1, windowMs: 60_000, key: () => "same" });
  const headers = {};
  const res = { set: (name, value) => (headers[name] = value) };

  let first;
  mw({}, res, (err) => (first = err));
  assert.equal(first, undefined); // allowed: next() called with no error

  let second;
  mw({}, res, (err) => (second = err));
  assert.equal(second.status, 429);
  assert.ok(Number(headers["Retry-After"]) >= 1);
});
