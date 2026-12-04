import express from "express";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import { env } from "./config/env.js";
import authRoutes from "./routes/auth.js";
import chatRoutes from "./routes/chats.js";
import adminRoutes from "./routes/admin.js";
import { toHttpError } from "./utils/errors.js";

// Builds the Express app (without starting it), which keeps it easy to test.
export function createApp() {
  const app = express();

  // Behind Render/Railway, req.ip would otherwise be the proxy's address for every visitor.
  if (env.trustProxy) app.set("trust proxy", 1);

  // Security headers (hides "X-Powered-By", stops MIME sniffing, and more).
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

  // CORS: only our own frontend address(es) may call the API from a browser.
  app.use(cors({ origin: env.clientOrigins }));

  // Reject huge request bodies.
  app.use(express.json({ limit: "10kb" }));

  // API answers are personal and change often, so browsers and proxies must not cache them.
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  app.get("/", (req, res) => res.send("API running"));

  // Used by hosting platforms (Render) to check the server is alive.
  app.get("/health", (req, res) => {
    res.json({ ok: true, db: mongoose.connection.readyState === 1 });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api", chatRoutes);

  // Unknown route
  app.use((req, res) => res.status(404).json({ error: "Not found." }));

  // The ONE place where errors become responses: details are logged here, never sent to the browser.
  app.use((err, req, res, next) => {
    const httpError = toHttpError(err);
    if (httpError.status >= 500) console.error(err);
    res.status(httpError.status).json({ error: httpError.message });
  });

  return app;
}
