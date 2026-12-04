import { Router } from "express";
import mongoose from "mongoose";
import Chat from "../models/Chat.js";
import { getDomain, publicDomains, publicStyles } from "../config/domains.js";
import { requireAuth } from "../middleware/auth.js";
import { chatLimiter, rateLimit } from "../middleware/rateLimit.js";
import { processMessage } from "../services/chatService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";
import { isObjectId, validateRating } from "../utils/validators.js";

const router = Router();

// GET /api/config -> the assistants and chat styles the user can choose from
router.get("/config", requireAuth, (req, res) => {
  res.json({ domains: publicDomains(), styles: publicStyles() });
});

// GET /api/chats?domain=film -> the chat list for the sidebar (no messages, so it stays fast)
router.get(
  "/chats",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { domain } = req.query;
    if (typeof domain !== "string" || !getDomain(domain)) throw new HttpError(400, "Unknown assistant.");

    const chats = await Chat.find({ userId: req.user._id, domain })
      .select("title domain style updatedAt")
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    res.json(chats);
  })
);

// GET /api/chats/:id -> one full chat with its messages
router.get(
  "/chats/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isObjectId(req.params.id)) throw new HttpError(400, "Invalid chat id.");

    const chat = await Chat.findOne({ _id: req.params.id, userId: req.user._id })
      .select("title domain style messages")
      .lean();
    if (!chat) throw new HttpError(404, "Chat not found.");

    res.json(chat);
  })
);

// DELETE /api/chats/:id
router.delete(
  "/chats/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isObjectId(req.params.id)) throw new HttpError(400, "Invalid chat id.");

    const result = await Chat.deleteOne({ _id: req.params.id, userId: req.user._id });
    if (result.deletedCount === 0) throw new HttpError(404, "Chat not found.");

    res.json({ ok: true });
  })
);

// POST /api/chat  { domain, chatId?, message, style? }
// The plain-HTTP way to chat. The website normally uses WebSockets (see sockets/index.js),
// and falls back to this route when the socket is not connected. Postman uses this one too.
router.post(
  "/chat",
  requireAuth,
  rateLimit({
    limiter: chatLimiter,
    message: "You're sending messages too fast. Please wait a moment and try again.",
  }),
  asyncHandler(async (req, res) => {
    const { domain, chatId, message, style } = req.body ?? {};
    const result = await processMessage({
      user: req.user,
      domainId: domain,
      chatId,
      message,
      styleId: style,
    });
    res.json(result);
  })
);

// PUT /api/chats/:chatId/messages/:messageId/rating  { rating: 1 | 0 | -1 }
router.put(
  "/chats/:chatId/messages/:messageId/rating",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { chatId, messageId } = req.params;
    if (!isObjectId(chatId) || !isObjectId(messageId)) throw new HttpError(400, "Invalid id.");
    const rating = validateRating(req.body);

    // Only the owner's chat, and only an assistant reply, can be rated.
    // `messages.$` points at the element matched by $elemMatch. timestamps:false keeps the chat's position in the sidebar.
    const result = await Chat.updateOne(
      {
        _id: chatId,
        userId: req.user._id,
        messages: { $elemMatch: { _id: new mongoose.Types.ObjectId(messageId), role: "model" } },
      },
      { $set: { "messages.$.rating": rating } },
      { timestamps: false }
    );

    if (result.matchedCount === 0) throw new HttpError(404, "Message not found.");
    res.json({ ok: true, rating });
  })
);

export default router;
