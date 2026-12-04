import { Server } from "socket.io";
import { env } from "../config/env.js";
import { authenticate } from "../middleware/auth.js";
import { chatLimiter } from "../middleware/rateLimit.js";
import { processMessage } from "../services/chatService.js";
import { toHttpError } from "../utils/errors.js";

// Real-time chat over WebSockets (Socket.io).
//
//   browser -> server   "chat:send"   { clientId, domain, chatId?, message, style? }
//   server  -> browser  "chat:chunk"  { clientId, text }            (many, as the reply is written)
//   server  -> browser  "chat:done"   { clientId, chat, userMessage, reply }
//   server  -> browser  "chat:error"  { clientId, error }
//
// `clientId` is made up by the browser for each message, so it can match answers to questions.
export function attachSockets(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: env.clientOrigins },
  });

  // Runs once per connection: only logged-in users may connect.
  io.use(async (socket, next) => {
    try {
      socket.data.user = await authenticate(socket.handshake.auth?.token);
      next();
    } catch (err) {
      next(new Error(err.message || "Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    let busy = false; // one reply at a time per connection

    socket.on("chat:send", async (payload) => {
      if (typeof payload !== "object" || payload === null) return;
      const clientId = typeof payload.clientId === "string" ? payload.clientId.slice(0, 64) : "";
      const user = socket.data.user;

      if (busy) {
        return socket.emit("chat:error", { clientId, error: "Please wait for the current reply to finish." });
      }

      const limit = chatLimiter.hit(user.id);
      if (!limit.allowed) {
        return socket.emit("chat:error", {
          clientId,
          error: `You're sending messages too fast. Try again in ${limit.retryAfterSec}s.`,
        });
      }

      busy = true;
      try {
        const result = await processMessage({
          user,
          domainId: payload.domain,
          chatId: payload.chatId,
          message: payload.message,
          styleId: payload.style,
          onChunk: (text) => socket.emit("chat:chunk", { clientId, text }),
        });
        socket.emit("chat:done", { clientId, ...result });
      } catch (err) {
        const httpError = toHttpError(err);
        if (httpError.status >= 500) console.error("Socket chat failed:", err);
        socket.emit("chat:error", { clientId, error: httpError.message });
      } finally {
        busy = false;
      }
    });
  });

  return io;
}
