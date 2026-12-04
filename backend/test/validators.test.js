import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isObjectId,
  validateLogin,
  validatePreferences,
  validateRating,
  validateRegister,
} from "../src/utils/validators.js";

const rejects400 = (fn) => assert.throws(fn, { status: 400 });

test("register: accepts good input and cleans it up", () => {
  const result = validateRegister({ name: "  Asha  ", email: "  Asha@Example.COM ", password: "longenough1" });
  assert.deepEqual(result, { name: "Asha", email: "asha@example.com", password: "longenough1" });
});

test("register: rejects bad name, email and password", () => {
  rejects400(() => validateRegister({ name: "A", email: "a@b.co", password: "longenough1" }));
  rejects400(() => validateRegister({ name: "Asha", email: "not-an-email", password: "longenough1" }));
  rejects400(() => validateRegister({ name: "Asha", email: "a@b.co", password: "short" }));
  rejects400(() => validateRegister({ name: "Asha", email: "a@b.co", password: "x".repeat(73) }));
  rejects400(() => validateRegister(undefined));
});

test("NoSQL injection payloads are rejected because the type is checked", () => {
  rejects400(() => validateLogin({ email: { $gt: "" }, password: "whatever1" }));
  rejects400(() => validateLogin({ email: "a@b.co", password: { $ne: "" } }));
  rejects400(() => validateRegister({ name: { $gt: "" }, email: "a@b.co", password: "longenough1" }));
});

test("login: accepts a normal email and password", () => {
  assert.deepEqual(validateLogin({ email: "A@B.co", password: "pw" }), { email: "a@b.co", password: "pw" });
});

test("preferences: only provided fields are returned", () => {
  assert.deepEqual(validatePreferences({ theme: "dark" }), { theme: "dark" });
  assert.deepEqual(validatePreferences({ botName: "  Jarvis " }), { botName: "Jarvis" });
  assert.deepEqual(validatePreferences({ defaultStyle: "creative", theme: "light" }), {
    defaultStyle: "creative",
    theme: "light",
  });
  assert.deepEqual(validatePreferences({ botName: "" }), { botName: "" }); // clearing the name is allowed
});

test("preferences: rejects invalid values", () => {
  rejects400(() => validatePreferences({ theme: "neon" }));
  rejects400(() => validatePreferences({ defaultStyle: "angry" }));
  rejects400(() => validatePreferences({ botName: "x".repeat(25) }));
  rejects400(() => validatePreferences({ botName: "<script>" }));
  rejects400(() => validatePreferences({ botName: 42 }));
  rejects400(() => validatePreferences({}));
});

test("rating: only 1, 0 and -1 are valid", () => {
  assert.equal(validateRating({ rating: 1 }), 1);
  assert.equal(validateRating({ rating: -1 }), -1);
  assert.equal(validateRating({ rating: 0 }), 0);
  rejects400(() => validateRating({ rating: 5 }));
  rejects400(() => validateRating({ rating: "1" }));
  rejects400(() => validateRating({}));
});

test("isObjectId recognises 24-character hex ids only", () => {
  assert.equal(isObjectId("507f1f77bcf86cd799439011"), true);
  assert.equal(isObjectId("507f1f77bcf86cd79943901"), false);
  assert.equal(isObjectId({ $ne: null }), false);
  assert.equal(isObjectId(undefined), false);
});
