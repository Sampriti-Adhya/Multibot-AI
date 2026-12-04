import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

// A JWT is a signed note that says "this request comes from user X".
// The server can verify the signature, so it does not need to remember sessions.
export function signToken(user) {
  return jwt.sign({ sub: String(user._id) }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

// Throws if the token is forged, tampered with, or expired.
export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret);
}
