import { Router } from "express";
import bcrypt from "bcryptjs";
import User, { publicUser } from "../models/User.js";
import { env } from "../config/env.js";
import { signToken } from "../services/tokens.js";
import { requireAuth } from "../middleware/auth.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";
import { validateLogin, validatePreferences, validateRegister } from "../utils/validators.js";

const router = Router();

// Slow down password guessing: 30 attempts per 15 minutes per IP address.
const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: 30,
  message: "Too many attempts. Please wait a few minutes and try again.",
  key: (req) => req.ip,
});

// Used when the email is not found, so "unknown email" and "wrong password" take the same time.
// Otherwise an attacker could measure response times to discover which emails have accounts.
const DUMMY_HASH = bcrypt.hashSync("this-is-not-a-real-password", 10);

const isAdminEmail = (email) => env.adminEmails.includes(email);

// POST /api/auth/register  { name, email, password }
router.post(
  "/register",
  authLimiter,
  asyncHandler(async (req, res) => {
    const { name, email, password } = validateRegister(req.body);

    if (await User.exists({ email })) {
      throw new HttpError(409, "An account with this email already exists.");
    }

    const passwordHash = await bcrypt.hash(password, 10);

    let user;
    try {
      user = await User.create({
        name,
        email,
        passwordHash,
        role: isAdminEmail(email) ? "admin" : "user",
        lastLoginAt: new Date(),
      });
    } catch (err) {
      // Two people registering the same email at the same instant: the unique index catches it.
      if (err?.code === 11000) throw new HttpError(409, "An account with this email already exists.");
      throw err;
    }

    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  })
);

// POST /api/auth/login  { email, password }
router.post(
  "/login",
  authLimiter,
  asyncHandler(async (req, res) => {
    const { email, password } = validateLogin(req.body);

    const user = await User.findOne({ email }).select("+passwordHash");
    const passwordOk = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

    if (!user || !passwordOk) throw new HttpError(401, "Incorrect email or password.");

    // Adding an email to ADMIN_EMAILS makes that existing account an admin on its next login.
    if (isAdminEmail(user.email) && user.role !== "admin") user.role = "admin";
    user.lastLoginAt = new Date();
    await user.save();

    res.json({ token: signToken(user), user: publicUser(user) });
  })
);

// GET /api/auth/me  -> the logged-in user (used to restore the session after a page refresh)
router.get("/me", requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

// PUT /api/auth/preferences  { theme?, botName?, defaultStyle? }
router.put(
  "/preferences",
  requireAuth,
  asyncHandler(async (req, res) => {
    const changes = validatePreferences(req.body);

    const $set = {};
    for (const [key, value] of Object.entries(changes)) $set[`preferences.${key}`] = value;

    const user = await User.findByIdAndUpdate(req.user._id, { $set }, { new: true, runValidators: true }).select(
      "name email role preferences"
    );

    res.json({ user: publicUser(user) });
  })
);

export default router;
