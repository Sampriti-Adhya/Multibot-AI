import { Router } from "express";
import Chat from "../models/Chat.js";
import User from "../models/User.js";
import { DOMAINS } from "../config/domains.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { replyCache } from "../services/cache.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

const DAY_MS = 24 * 60 * 60 * 1000;

// Counts messages that match a condition inside a $group stage.
const countIf = (condition) => ({ $sum: { $cond: [condition, 1, 0] } });

const isReply = { $eq: ["$messages.role", "model"] };
const isQuestion = { $eq: ["$messages.role", "user"] };
// A "real" AI reply: written by the model, not refused, not served from the cache.
const isRealAiReply = {
  $and: [
    isReply,
    { $not: ["$messages.blocked"] },
    { $not: ["$messages.cached"] },
    { $gt: [{ $ifNull: ["$messages.latencyMs", 0] }, 0] },
  ],
};

// Statistics per assistant: how many questions, refusals, cache hits, ratings and how fast the replies were.
const perDomainPipeline = [
  { $unwind: "$messages" },
  {
    $group: {
      _id: "$domain",
      questions: countIf(isQuestion),
      replies: countIf(isReply),
      blocked: countIf({ $and: [isReply, "$messages.blocked"] }),
      cached: countIf({ $and: [isReply, "$messages.cached"] }),
      up: countIf({ $eq: ["$messages.rating", 1] }),
      down: countIf({ $eq: ["$messages.rating", -1] }),
      latencyCount: countIf(isRealAiReply),
      latencyTotal: { $sum: { $cond: [isRealAiReply, { $ifNull: ["$messages.latencyMs", 0] }, 0] } },
    },
  },
];

// Questions asked per day over the last 7 days (days are in UTC).
const dailyPipeline = (since) => [
  { $match: { updatedAt: { $gte: since } } }, // skips old chats before the expensive $unwind
  { $unwind: "$messages" },
  { $match: { "messages.role": "user", "messages.createdAt": { $gte: since } } },
  {
    $group: {
      _id: { $dateToString: { format: "%Y-%m-%d", date: "$messages.createdAt" } },
      messages: { $sum: 1 },
    },
  },
];

// The most recent attempts that the guardrails refused.
const blockedPipeline = [
  { $match: { "messages.blocked": true } },
  { $unwind: "$messages" },
  { $match: { "messages.blocked": true, "messages.role": "user" } },
  { $sort: { "messages.createdAt": -1 } },
  { $limit: 10 },
  { $project: { _id: 0, domain: 1, text: "$messages.content", at: "$messages.createdAt" } },
];

const average = (total, count) => (count > 0 ? Math.round(total / count) : 0);

// GET /api/admin/overview -> everything the dashboard shows, in one request
router.get(
  "/overview",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const since = new Date(Date.now() - 7 * DAY_MS);

    // These queries don't depend on each other, so they run at the same time.
    const [totalUsers, totalChats, newUsers7d, activeUserIds, perDomainRows, dailyRows, blockedRows, recentUsers] =
      await Promise.all([
        User.countDocuments(),
        Chat.countDocuments(),
        User.countDocuments({ createdAt: { $gte: since } }),
        Chat.distinct("userId", { updatedAt: { $gte: since } }),
        Chat.aggregate(perDomainPipeline),
        Chat.aggregate(dailyPipeline(since)),
        Chat.aggregate(blockedPipeline),
        User.find().sort({ createdAt: -1 }).limit(8).select("name email role createdAt lastLoginAt").lean(),
      ]);

    // Chat counts for the recent users (one extra query for all 8 at once)
    const userStats = await Chat.aggregate([
      { $match: { userId: { $in: recentUsers.map((u) => u._id) } } },
      { $group: { _id: "$userId", chats: { $sum: 1 }, messages: { $sum: "$messageCount" } } },
    ]);
    const statsByUser = new Map(userStats.map((s) => [String(s._id), s]));

    // Per assistant (every assistant appears, even with zero activity)
    const rowByDomain = new Map(perDomainRows.map((r) => [r._id, r]));
    const perDomain = DOMAINS.map((d) => {
      const r = rowByDomain.get(d.id) ?? {};
      return {
        id: d.id,
        name: d.name,
        emoji: d.emoji,
        color: d.color,
        questions: r.questions ?? 0,
        blocked: r.blocked ?? 0,
        cached: r.cached ?? 0,
        up: r.up ?? 0,
        down: r.down ?? 0,
        avgLatencyMs: average(r.latencyTotal ?? 0, r.latencyCount ?? 0),
        _latencyTotal: r.latencyTotal ?? 0,
        _latencyCount: r.latencyCount ?? 0,
      };
    });

    const sum = (key) => perDomain.reduce((total, d) => total + d[key], 0);

    // Last 7 days, oldest first, with zeros for quiet days
    const dailyByDate = new Map(dailyRows.map((r) => [r._id, r.messages]));
    const daily = Array.from({ length: 7 }, (_, i) => {
      const date = new Date(Date.now() - (6 - i) * DAY_MS).toISOString().slice(0, 10);
      return { date, messages: dailyByDate.get(date) ?? 0 };
    });

    res.json({
      generatedAt: new Date().toISOString(),
      totals: {
        users: totalUsers,
        chats: totalChats,
        questions: sum("questions"),
        blocked: sum("blocked"),
        cachedReplies: sum("cached"),
        thumbsUp: sum("up"),
        thumbsDown: sum("down"),
        avgLatencyMs: average(sum("_latencyTotal"), sum("_latencyCount")),
        newUsers7d,
        activeUsers7d: activeUserIds.length,
      },
      perDomain: perDomain.map(({ _latencyTotal, _latencyCount, ...rest }) => rest),
      daily,
      blockedAttempts: blockedRows.map((b) => ({
        domain: b.domain,
        text: String(b.text).slice(0, 120),
        at: b.at,
      })),
      recentUsers: recentUsers.map((u) => {
        const stats = statsByUser.get(String(u._id));
        return {
          id: String(u._id),
          name: u.name,
          email: u.email,
          role: u.role,
          joinedAt: u.createdAt,
          lastLoginAt: u.lastLoginAt ?? null,
          chats: stats?.chats ?? 0,
          messages: stats?.messages ?? 0,
        };
      }),
      cache: replyCache.stats(),
    });
  })
);

export default router;
