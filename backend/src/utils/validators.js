import { HttpError } from "./httpError.js";
import { STYLE_IDS } from "../config/domains.js";

// All user input is checked here before it reaches the database.
// Every check also confirms the TYPE (string, number...), which blocks NoSQL injection
// such as {"email": {"$gt": ""}} being sent instead of a plain text email.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BOT_NAME_RE = /^[\p{L}\p{N} _.'-]*$/u;
const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

export const THEMES = ["light", "dark", "system"];

export const isObjectId = (value) => typeof value === "string" && OBJECT_ID_RE.test(value);

export function normalizeEmail(email) {
  if (typeof email !== "string") return null;
  const clean = email.trim().toLowerCase();
  return clean.length <= 254 && EMAIL_RE.test(clean) ? clean : null;
}

export function validateRegister(body) {
  const { name, email, password } = body ?? {};

  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 60) {
    throw new HttpError(400, "Please enter your name (2 to 60 characters).");
  }
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail) throw new HttpError(400, "Please enter a valid email address.");

  // bcrypt only uses the first 72 bytes, so longer passwords are rejected instead of silently cut.
  if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password) > 72) {
    throw new HttpError(400, "Password must be at least 8 characters (and at most 72 bytes).");
  }

  return { name: name.trim(), email: cleanEmail, password };
}

export function validateLogin(body) {
  const { email, password } = body ?? {};
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail || typeof password !== "string" || !password || Buffer.byteLength(password) > 72) {
    throw new HttpError(400, "Please enter your email and password.");
  }
  return { email: cleanEmail, password };
}

// Returns only the fields that were provided, already checked.
export function validatePreferences(body) {
  const { theme, botName, defaultStyle } = body ?? {};
  const result = {};

  if (theme !== undefined) {
    if (!THEMES.includes(theme)) throw new HttpError(400, "Theme must be light, dark or system.");
    result.theme = theme;
  }

  if (botName !== undefined) {
    if (typeof botName !== "string") throw new HttpError(400, "Bot name must be text.");
    const clean = botName.trim();
    if (clean.length > 24) throw new HttpError(400, "Bot name can be at most 24 characters.");
    if (!BOT_NAME_RE.test(clean)) {
      throw new HttpError(400, "Bot name can only use letters, numbers, spaces and - _ . '");
    }
    result.botName = clean;
  }

  if (defaultStyle !== undefined) {
    if (!STYLE_IDS.includes(defaultStyle)) throw new HttpError(400, "Unknown chat style.");
    result.defaultStyle = defaultStyle;
  }

  if (Object.keys(result).length === 0) throw new HttpError(400, "Nothing to update.");
  return result;
}

// 1 = thumbs up, -1 = thumbs down, 0 = remove rating
export function validateRating(body) {
  const rating = body?.rating;
  if (![1, 0, -1].includes(rating)) throw new HttpError(400, "Rating must be 1, 0 or -1.");
  return rating;
}
