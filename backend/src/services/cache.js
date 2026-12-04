import crypto from "node:crypto";

// A small in-memory cache with two limits:
//   - ttlMs: an entry expires after this long
//   - max:   when full, the least recently used entry is dropped (LRU)
// It lives in the server's memory, so it is cleared when the server restarts.
export function createCache({ max = 200, ttlMs = 10 * 60_000 } = {}) {
  const map = new Map();
  let hits = 0;
  let misses = 0;

  return {
    get(key) {
      const entry = map.get(key);
      if (!entry || entry.expiresAt <= Date.now()) {
        if (entry) map.delete(key);
        misses += 1;
        return undefined;
      }
      // Re-insert so this key becomes the "most recently used"
      map.delete(key);
      map.set(key, entry);
      hits += 1;
      return entry.value;
    },

    set(key, value) {
      map.delete(key);
      map.set(key, { value, expiresAt: Date.now() + ttlMs });
      while (map.size > max) map.delete(map.keys().next().value); // oldest first
    },

    clear() {
      map.clear();
      hits = 0;
      misses = 0;
    },

    stats() {
      return { size: map.size, hits, misses };
    },
  };
}

// Same question + same assistant + same style = same key (case and extra spaces are ignored).
export function makeCacheKey(domainId, styleId, message) {
  const normalized = message.trim().toLowerCase().replace(/\s+/g, " ");
  return crypto.createHash("sha256").update(`${domainId}\u0000${styleId}\u0000${normalized}`).digest("hex");
}

export const replyCache = createCache({ max: 200, ttlMs: 10 * 60_000 });
