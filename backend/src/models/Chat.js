import mongoose from "mongoose";
import { DEFAULT_STYLE } from "../config/domains.js";

// Messages keep their own _id so a single reply can be rated later.
const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ["user", "model"], required: true },
  content: { type: String, required: true },
  // true when the guardrails refused the message (off-topic or injection attempt)
  blocked: { type: Boolean, default: false },
  // true when the reply came from the in-memory cache instead of Gemini
  cached: { type: Boolean, default: false },
  // how long the reply took, in milliseconds (used by the admin dashboard)
  latencyMs: { type: Number },
  // 1 = thumbs up, -1 = thumbs down, 0 = not rated
  rating: { type: Number, enum: [-1, 0, 1], default: 0 },
  createdAt: { type: Date, default: Date.now },
});

const chatSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    domain: { type: String, required: true },
    style: { type: String, default: DEFAULT_STYLE },
    title: { type: String, default: "New chat" },
    messages: { type: [messageSchema], default: [] },
    // Kept in sync with $inc, so we never have to load every message just to count them.
    messageCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Sidebar query: "my chats for this assistant, newest first". This index serves it without a sort in memory.
chatSchema.index({ userId: 1, domain: 1, updatedAt: -1 });
// Admin dashboard: "what happened in the last 7 days"
chatSchema.index({ updatedAt: -1 });

export default mongoose.model("Chat", chatSchema);
