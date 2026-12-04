import mongoose from "mongoose";
import { DEFAULT_STYLE, STYLE_IDS } from "../config/domains.js";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    // `unique: true` also creates the index that makes login lookups fast.
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    // select: false means the hash is NEVER returned unless a query asks for it with .select("+passwordHash")
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    preferences: {
      theme: { type: String, enum: ["light", "dark", "system"], default: "system" },
      botName: { type: String, trim: true, maxlength: 24, default: "" },
      defaultStyle: { type: String, enum: STYLE_IDS, default: DEFAULT_STYLE },
    },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.index({ createdAt: -1 });

// The only shape of a user that is ever sent to the browser.
export function publicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    preferences: {
      theme: user.preferences?.theme ?? "system",
      botName: user.preferences?.botName ?? "",
      defaultStyle: user.preferences?.defaultStyle ?? DEFAULT_STYLE,
    },
  };
}

export default mongoose.model("User", userSchema);
