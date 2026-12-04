import { HttpError } from "../utils/httpError.js";

// A tiny in-memory rate limiter (no extra package needed).
// Good enough for one server instance; use Redis or express-rate-limit if you scale out.
export function createLimiter({ windowMs = 60_000, max = 15 } = {}) {
  const hits = new Map();

  // Clean expired entries so the map does not grow forever.
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(key);
    }
  }, windowMs).unref();

  return {
    // Counts one request for `key` and says whether it is still allowed.
    hit(key) {
      const now = Date.now();
      let entry = hits.get(key);

      if (!entry || entry.resetAt <= now) {
        entry = { count: 0, resetAt: now + windowMs };
        hits.set(key, entry);
      }

      entry.count += 1;
      return {
        allowed: entry.count <= max,
        retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
      };
    },
  };
}

// Express middleware. By default it counts per logged-in user (falls back to IP address).
export function rateLimit({
  windowMs = 60_000,
  max = 15,
  limiter = createLimiter({ windowMs, max }),
  message = "You're sending requests too fast. Please wait a moment and try again.",
  key = (req) => req.user?.id ?? req.ip,
} = {}) {
  return (req, res, next) => {
    const result = limiter.hit(key(req));
    if (result.allowed) return next();

    res.set("Retry-After", String(result.retryAfterSec));
    next(new HttpError(429, message));
  };
}

// One shared limiter for chat messages, used by BOTH the REST route and the WebSocket handler,
// so a user cannot double their allowance by mixing the two.
export const chatLimiter = createLimiter({ windowMs: 60_000, max: 15 });
