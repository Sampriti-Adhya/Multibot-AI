import { HttpError } from "./httpError.js";

// Turn ANY error (database, Gemini, bad JSON, timeout...) into a safe status + message for the browser.
// Internal details are never sent to the client; they are only logged on the server.
export function toHttpError(err) {
  if (err instanceof HttpError) return err;

  // Body-parser (express.json) problems
  if (err?.type === "entity.parse.failed") return new HttpError(400, "Invalid JSON.");
  if (err?.type === "entity.too.large") return new HttpError(413, "Request too large.");

  // Gemini problems
  if (err?.code === "AI_TIMEOUT") {
    return new HttpError(504, "The AI took too long to answer. Please try again.");
  }
  if (err?.code === "AI_EMPTY") {
    return new HttpError(502, "The AI returned an empty answer. Try rephrasing your question.");
  }
  const message = String(err?.message ?? "");
  if (err?.status === 429) {
    return new HttpError(503, "The AI is getting too many requests right now. Try again in a minute.");
  }
  if (/GEMINI_API_KEY/.test(message) || /API key/i.test(message) || err?.status === 401 || err?.status === 403) {
    return new HttpError(500, "The server's Gemini API key is missing or invalid.");
  }
  if (err?.status === 404) {
    return new HttpError(500, "The Gemini model name was not found. Check GEMINI_MODEL in the backend .env.");
  }
  if (typeof err?.status === "number" || message === "fetch failed") {
    return new HttpError(502, "The AI service didn't respond. Please try again.");
  }

  return new HttpError(500, "Something went wrong on the server.");
}
