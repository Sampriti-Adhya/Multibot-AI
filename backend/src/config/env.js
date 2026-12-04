// Reads settings from environment variables (backend/.env in development).
// index.js imports "dotenv/config" first, so these are filled in by the time this runs.

const list = (value) =>
  (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

export const env = {
  port: Number(process.env.PORT) || 5000,
  isProd: process.env.NODE_ENV === "production",
  mongoUrl: process.env.MONGODB_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  adminEmails: list(process.env.ADMIN_EMAILS).map((email) => email.toLowerCase()),
  geminiKey: process.env.GEMINI_API_KEY,
  geminiModel: process.env.GEMINI_MODEL || "gemini-2.5-flash",
  aiTimeoutMs: Number(process.env.AI_TIMEOUT_MS) || 30_000,
  // Origins have no trailing slash, so "https://app.vercel.app/" is cleaned up to match the browser's Origin header.
  clientOrigins: list(process.env.CLIENT_ORIGIN || "http://localhost:5173").map((o) => o.replace(/\/+$/, "")),
  // Render/Railway sit behind a proxy; this makes req.ip the real visitor instead of the proxy.
  trustProxy: process.env.NODE_ENV === "production",
};

// Returns a list of human-readable problems (empty list = all good).
export function validateEnv() {
  const problems = [];
  if (!env.mongoUrl) problems.push("MONGODB_URL is missing. Add it to backend/.env (see .env.example).");
  if (!env.jwtSecret || env.jwtSecret.length < 16) {
    problems.push("JWT_SECRET is missing or too short (use at least 16 characters; see .env.example for a generator command).");
  }
  return problems;
}
