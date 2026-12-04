import mongoose from "mongoose";
import Chat from "../models/Chat.js";
import { OFF_TOPIC, getDomain, getStyle } from "../config/domains.js";
import { env } from "../config/env.js";
import { checkMessage } from "../middleware/guardrails.js";
import { streamReply } from "./gemini.js";
import { makeCacheKey, replyCache } from "./cache.js";
import { createOffTopicGate } from "../utils/offTopicGate.js";
import { withIdleTimeout } from "../utils/timeout.js";
import { HttpError } from "../utils/httpError.js";
import { isObjectId } from "../utils/validators.js";

const HISTORY_LIMIT = 12; // how many earlier messages are sent to the AI
const MAX_MESSAGES_PER_CHAT = 200;

const makeTitle = (text) => (text.length > 40 ? `${text.slice(0, 40).trim()}…` : text);

// The shape of a message as sent to the browser.
const toClient = (m) => ({
  _id: String(m._id),
  role: m.role,
  content: m.content,
  blocked: m.blocked,
  cached: m.cached ?? false,
  rating: m.rating ?? 0,
  createdAt: m.createdAt,
});

/**
 * The whole "user sends a message, assistant replies" flow.
 * Used by BOTH the REST route (POST /api/chat) and the WebSocket handler (chat:send),
 * so the two always behave the same.
 *
 * @param {object}   user      the logged-in user (a Mongoose document)
 * @param {string}   domainId  which assistant, e.g. "film"
 * @param {string?}  chatId    an existing chat, or empty to start a new one
 * @param {string}   message   the user's text
 * @param {string?}  styleId   chat category (casual, professional...)
 * @param {Function?} onChunk  called with each piece of the reply as it arrives (for live streaming)
 */
export async function processMessage({ user, domainId, chatId, message, styleId, onChunk }) {
  const startedAt = Date.now();

  const domain = getDomain(domainId);
  if (!domain) throw new HttpError(400, "Unknown assistant.");

  const style = getStyle(styleId ?? user.preferences?.defaultStyle);

  const check = checkMessage(message);
  if (!check.ok) throw new HttpError(check.status, check.error);

  // 1. Load the existing chat. We only fetch what we need: the title, the message count and the
  //    last few messages ($slice), not the whole conversation.
  let chat = null;
  if (chatId) {
    if (!isObjectId(chatId)) throw new HttpError(400, "Invalid chat id.");
    chat = await Chat.findOne({ _id: chatId, userId: user._id, domain: domain.id })
      .select({ title: 1, messageCount: 1, messages: { $slice: -HISTORY_LIMIT * 2 } })
      .lean();
    if (!chat) throw new HttpError(404, "Chat not found.");
    if ((chat.messageCount ?? 0) >= MAX_MESSAGES_PER_CHAT) {
      throw new HttpError(400, "This chat is full. Please start a new chat.");
    }
  }

  // Refused messages are left out of the history so they don't confuse the AI.
  const history = (chat?.messages ?? [])
    .filter((m) => !m.blocked)
    .slice(-HISTORY_LIMIT)
    .map(({ role, content }) => ({ role, content }));
  while (history[0]?.role === "model") history.shift();

  // 2. Get the reply text.
  let text = "";
  let blocked = check.blocked;
  let cached = false;

  // Only the FIRST message of a chat is cached (later ones depend on the conversation),
  // and only for assistants that don't use live search (their answers don't go stale).
  const cacheKey = !domain.useSearch && history.length === 0 ? makeCacheKey(domain.id, style.id, check.message) : null;

  if (check.blocked) {
    // Guardrail layer 1: obvious injection attempt, refused without calling the AI.
    text = domain.injectionReply;
    onChunk?.(text);
  } else {
    const hit = cacheKey ? replyCache.get(cacheKey) : undefined;

    if (hit) {
      text = hit;
      cached = true;
      onChunk?.(text);
    } else {
      const gate = createOffTopicGate(OFF_TOPIC);
      const pieces = withIdleTimeout(
        streamReply({ domain, style, history, message: check.message }),
        env.aiTimeoutMs
      );

      for await (const piece of pieces) {
        const out = gate.push(piece);
        if (out) {
          text += out;
          onChunk?.(out);
        }
        if (gate.blocked) break; // no need to read the rest of a refusal
      }

      const rest = gate.end();
      if (rest) {
        text += rest;
        onChunk?.(rest);
      }

      if (gate.blocked) {
        // Guardrail layer 2: the assistant itself said the question is outside its specialty.
        blocked = true;
        text = domain.refusal;
      } else if (!text.trim()) {
        throw Object.assign(new Error("Gemini returned an empty response"), { code: "AI_EMPTY" });
      } else if (cacheKey) {
        replyCache.set(cacheKey, text);
      }
    }
  }

  // 3. Save both messages only now, so a failed reply never leaves a half-finished pair behind.
  const now = Date.now();
  const userMessage = {
    _id: new mongoose.Types.ObjectId(),
    role: "user",
    content: check.message,
    blocked,
    createdAt: new Date(now),
  };
  const replyMessage = {
    _id: new mongoose.Types.ObjectId(),
    role: "model",
    content: text,
    blocked,
    cached,
    latencyMs: now - startedAt,
    rating: 0,
    createdAt: new Date(now + 1),
  };

  let chatOut;
  if (chat) {
    // One small atomic update instead of load-modify-save: faster, and safe if two messages arrive together.
    await Chat.updateOne(
      { _id: chat._id },
      {
        $push: { messages: { $each: [userMessage, replyMessage] } },
        $inc: { messageCount: 2 },
        $set: { style: style.id },
      }
    );
    chatOut = { id: String(chat._id), title: chat.title };
  } else {
    const created = await Chat.create({
      userId: user._id,
      domain: domain.id,
      style: style.id,
      title: makeTitle(check.message),
      messages: [userMessage, replyMessage],
      messageCount: 2,
    });
    chatOut = { id: created.id, title: created.title };
  }

  return { chat: chatOut, userMessage: toClient(userMessage), reply: toClient(replyMessage) };
}
