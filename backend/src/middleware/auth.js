import User from "../models/User.js";
import { verifyToken } from "../services/tokens.js";
import { HttpError } from "../utils/httpError.js";
import { isObjectId } from "../utils/validators.js";

// Shared by the REST middleware and the Socket.io handshake.
// The user is loaded from the database on every call, so a deleted account or a changed
// role takes effect immediately instead of waiting for the token to expire.
export async function authenticate(token) {
  if (!token || typeof token !== "string") throw new HttpError(401, "Please log in.");

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw new HttpError(401, "Your session expired. Please log in again.");
  }

  if (!isObjectId(payload.sub)) throw new HttpError(401, "Please log in again.");

  const user = await User.findById(payload.sub).select("name email role preferences");
  if (!user) throw new HttpError(401, "Account not found. Please log in again.");
  return user;
}

// Express middleware: expects the header  Authorization: Bearer <token>
export async function requireAuth(req, res, next) {
  try {
    const [scheme, token] = (req.headers.authorization ?? "").split(" ");
    req.user = await authenticate(scheme === "Bearer" ? token : null);
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") return next(new HttpError(403, "Admins only."));
  next();
}
