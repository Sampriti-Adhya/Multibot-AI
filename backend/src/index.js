import "dotenv/config"; // must stay first: loads backend/.env before anything reads process.env
import http from "node:http";
import mongoose from "mongoose";
import { env, validateEnv } from "./config/env.js";
import { createApp } from "./app.js";
import { attachSockets } from "./sockets/index.js";

async function start() {
  const problems = validateEnv();
  if (problems.length > 0) {
    problems.forEach((problem) => console.error("Config error:", problem));
    process.exit(1);
  }

  try {
    await mongoose.connect(env.mongoUrl, { serverSelectionTimeoutMS: 8000 });
    console.log("MongoDB connected");
  } catch (err) {
    console.error("MongoDB error:", err.message);
    console.error("Check Atlas Network Access (is your current IP added?) and the URL in .env.");
    process.exit(1);
  }

  if (!env.geminiKey) {
    console.warn("Warning: GEMINI_API_KEY is not set. Chat replies will fail until you add it.");
  }

  // Express and Socket.io share one HTTP server, so they share one port.
  const server = http.createServer(createApp());
  attachSockets(server);

  server.listen(env.port, () => console.log(`Server started on http://localhost:${env.port}`));

  // Hosting platforms send SIGTERM before restarting: finish current requests, then exit.
  process.on("SIGTERM", () => {
    console.log("Shutting down...");
    server.close(() => mongoose.connection.close().finally(() => process.exit(0)));
  });
}

process.on("unhandledRejection", (reason) => console.error("Unhandled rejection:", reason));

start();
