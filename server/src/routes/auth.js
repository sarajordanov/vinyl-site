import { Router } from "express";
import pool from "../db.js";
import {
  authReady, checkPassword, clearSession, dummyHash, hashPassword, optionalAuth, setSession,
} from "../auth.js";

const router = Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanEmail(value) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && emailPattern.test(email) ? email : null;
}

// What a password is missing, as short phrases
function passwordProblems(password) {
  const problems = [];
  if (password.length < 8) problems.push("8 or more characters");
  if (!/\p{Ll}/u.test(password)) problems.push("a lowercase letter");
  if (!/\p{Lu}/u.test(password)) problems.push("an uppercase letter");
  if (!/\p{Nd}/u.test(password)) problems.push("a number");
  if (!/[^\p{L}\p{N}]/u.test(password)) problems.push("a special character");
  return problems;
}

// POST /api/auth/register -> create an account and log in
router.post("/register", async (req, res) => {
  if (!authReady) {
    return res.status(503).json({ error: "Accounts are not set up yet. Add JWT_SECRET to server/.env." });
  }

  const email = cleanEmail(req.body?.email);
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const password = req.body?.password;

  const fields = {};
  if (!email) fields.email = "Enter a valid email address";
  if (!name || name.length > 100) fields.name = "Enter your name";
    if (typeof password !== "string") fields.password = "Enter a password";
  else if (Buffer.byteLength(password) > 72) fields.password = "That password is too long (72 bytes at most)";
  else {
    const problems = passwordProblems(password);
    if (problems.length > 0) fields.password = `Add ${problems.join(", ")}`;
  }
  if (Object.keys(fields).length > 0) {
    return res.status(400).json({ error: "Please check your details", fields });
  }

  try {
    const hash = await hashPassword(password);
    const { rows } = await pool.query(
      `INSERT INTO users (email, name, password_hash)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, email, name, role`,
      [email, name, hash]
    );

    if (rows.length === 0) {
      return res.status(409).json({
        error: "An account with this email already exists",
        fields: { email: "This email is already registered" },
      });
    }

    setSession(res, rows[0].id);
    res.status(201).json({ user: rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not create the account" });
  }
});

// POST /api/auth/login -> log in
router.post("/login", async (req, res) => {
  if (!authReady) {
    return res.status(503).json({ error: "Accounts are not set up yet. Add JWT_SECRET to server/.env." });
  }

  const email = cleanEmail(req.body?.email);
  const password = req.body?.password;
  const wrong = { error: "Wrong email or password" }; // the same message for every failure

  if (!email || typeof password !== "string" || Buffer.byteLength(password) > 72) {
    return res.status(401).json(wrong);
  }

  try {
    const { rows } = await pool.query(
      "SELECT id, email, name, role, password_hash FROM users WHERE email = $1",
      [email]
    );
    const user = rows[0];

    // Always compare something, so the answer takes the same time either way
    const matches = await checkPassword(password, user?.password_hash ?? dummyHash);
    if (!user || !matches) return res.status(401).json(wrong);

    setSession(res, user.id);
    res.json({ user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not log in" });
  }
});

// POST /api/auth/logout
router.post("/logout", (req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

// GET /api/auth/me -> who is logged in (user is null for guests)
router.get("/me", optionalAuth, async (req, res) => {
  if (!req.userId) return res.json({ user: null });

  try {
    const { rows } = await pool.query(
      "SELECT id, email, name, role FROM users WHERE id = $1",
      [req.userId]
    );
    if (rows.length === 0) {
      clearSession(res); // the account no longer exists
      return res.json({ user: null });
    }
    res.json({ user: rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not check the login" });
  }
});

export default router;