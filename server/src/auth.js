import "dotenv/config";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const testing = process.env.NODE_ENV === "test";
const secret = process.env.JWT_SECRET || (testing ? "test-secret-not-for-production" : null);

// False when JWT_SECRET is missing
export const authReady = Boolean(secret);

const COOKIE = "token";
const WEEK = 7 * 24 * 60 * 60 * 1000;
const cookieOptions = {
  httpOnly: true, // JavaScript on the page cannot read this cookie
  sameSite: "lax", // other websites cannot send it along with their requests
  secure: process.env.NODE_ENV === "production", // HTTPS only, once the site is online
  path: "/",
};

// Log the user in: put a signed token in the cookie
export function setSession(res, userId) {
  const token = jwt.sign({ sub: userId }, secret, { algorithm: "HS256", expiresIn: "7d" });
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: WEEK });
}

export function clearSession(res) {
  res.clearCookie(COOKIE, cookieOptions);
}

// Read the user id from the cookie, or null if there is no valid login
function readUserId(req) {
  const token = req.cookies?.[COOKIE];
  if (!token || !secret) return null;
  try {
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
    return Number.isInteger(payload.sub) ? payload.sub : null;
  } catch {
    return null; // expired or tampered with
  }
}

// Sets req.userId when someone is logged in, and lets everyone through
export function optionalAuth(req, res, next) {
  req.userId = readUserId(req);
  next();
}

// Only lets logged-in users through
export function requireAuth(req, res, next) {
  req.userId = readUserId(req);
  if (!req.userId) return res.status(401).json({ error: "Please log in" });
  next();
}

export const hashPassword = (password) => bcrypt.hash(password, 12);
export const checkPassword = (password, hash) => bcrypt.compare(password, hash);

// A fake hash to compare against when the email is unknown,
// so a wrong email takes as long as a wrong password
export const dummyHash = bcrypt.hashSync("not-a-real-password", 12);