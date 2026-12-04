import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DOMAINS,
  OFF_TOPIC,
  STYLES,
  buildSystemPrompt,
  getDomain,
  getStyle,
  publicDomains,
  publicStyles,
} from "../src/config/domains.js";
import { toHttpError } from "../src/utils/errors.js";
import { HttpError } from "../src/utils/httpError.js";

test("every assistant has everything the app needs", () => {
  assert.ok(DOMAINS.length >= 5);
  const ids = new Set();
  for (const d of DOMAINS) {
    for (const field of ["id", "name", "emoji", "color", "tagline", "prompt", "refusal", "injectionReply"]) {
      assert.ok(d[field], `${d.id} is missing ${field}`);
    }
    assert.ok(Array.isArray(d.suggestions) && d.suggestions.length > 0, `${d.id} needs suggestions`);
    assert.ok(!ids.has(d.id), `duplicate id ${d.id}`);
    ids.add(d.id);
  }
});

test("the public lists never expose system prompts", () => {
  const json = JSON.stringify([publicDomains(), publicStyles()]);
  assert.ok(!json.includes("Your specialty"));
  assert.ok(!json.includes("Writing style"));
  assert.ok(!json.includes(OFF_TOPIC));
});

test("the system prompt contains the guardrail marker, the specialty and the chosen style", () => {
  const film = getDomain("film");
  const prompt = buildSystemPrompt(film, getStyle("professional"));
  assert.ok(prompt.includes(OFF_TOPIC));
  assert.ok(prompt.includes("films, TV series"));
  assert.ok(prompt.includes(STYLES.find((s) => s.id === "professional").prompt));
});

test("unknown assistants and styles are handled safely", () => {
  assert.equal(getDomain("nope"), null);
  assert.equal(getDomain(undefined), null);
  assert.equal(getStyle("nope").id, "casual"); // falls back to the default
  assert.equal(getStyle(undefined).id, "casual");
});

test("toHttpError maps failures to safe messages", () => {
  assert.equal(toHttpError(new HttpError(404, "x")).status, 404);
  assert.equal(toHttpError({ code: "AI_TIMEOUT" }).status, 504);
  assert.equal(toHttpError({ code: "AI_EMPTY" }).status, 502);
  assert.equal(toHttpError({ status: 429, message: "quota" }).status, 503);
  assert.equal(toHttpError({ status: 403, message: "denied" }).status, 500);
  assert.equal(toHttpError({ status: 503, message: "overloaded" }).status, 502);
  assert.equal(toHttpError({ type: "entity.parse.failed" }).status, 400);
  assert.equal(toHttpError({ type: "entity.too.large" }).status, 413);
  assert.equal(toHttpError(new Error("MongoNetworkError: secret host details")).status, 500);
});

test("internal error details are never copied into the message", () => {
  const safe = toHttpError(new Error("connect ECONNREFUSED 10.0.0.5:27017"));
  assert.ok(!safe.message.includes("10.0.0.5"));
});
