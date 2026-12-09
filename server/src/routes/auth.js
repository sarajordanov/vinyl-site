import { Router } from "express";
import pool from "../db.js";
import {
  authReady, checkPassword, clearSession, dummyHash, hashPassword, optionalAuth, setSession,
} from "../auth.js";
import { USER_FIELDS, passwordProblems } from "../users.js";
import { createToken, useToken } from "../tokens.js";
import { appUrl, sendMail } from "../mailer.js";

const router = Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanEmail(value) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && emailPattern.test(email) ? email : null;
}

// Send the "confirm your email" message. Errors are logged, never shown to the user.
async function sendVerificationEmail(user) {
  try {
    const token = await createToken(user.id, "verify_email");
    await sendMail({
      to: user.email,
      subject: "Confirm your email for VINYL.",
      text:
        `Hi ${user.name},\n\n` +
        `Welcome to VINYL. Please confirm your email address:\n\n` +
        `${appUrl()}/verify-email?token=${token}\n\n` +
        `This link works for 24 hours. If you did not create an account, you can ignore this email.`,
    });
  } catch (error) {
    console.error("Could not send the confirmation email:", error);
  }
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
       RETURNING ${USER_FIELDS}`,
      [email, name, hash]
    );

    if (rows.length === 0) {
      return res.status(409).json({
        error: "An account with this email already exists",
        fields: { email: "This email is already registered" },
      });
    }

        setSession(res, rows[0].id);
    sendVerificationEmail(rows[0]); // runs in the background, signup does not wait for it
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
      `SELECT ${USER_FIELDS}, password_hash FROM users WHERE email = $1`,
      [email]
    );
    const user = rows[0];

    // Always compare something, so the answer takes the same time either way
    const matches = await checkPassword(password, user?.password_hash ?? dummyHash);
    if (!user || !matches) return res.status(401).json(wrong);

    const { password_hash, ...safe } = user; // the hash never leaves the server
    setSession(res, user.id);
    res.json({ user: safe });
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
    const { rows } = await pool.query(`SELECT ${USER_FIELDS} FROM users WHERE id = $1`, [req.userId]);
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



// POST /api/auth/forgot-password -> email a reset link
router.post("/forgot-password", async (req, res) => {
  // The same answer whether the email exists or not, so nobody can check who has an account
  const answer = { ok: true, message: "If an account with that email exists, we sent a link to reset the password." };

  const email = cleanEmail(req.body?.email);
  if (!email) return res.json(answer);

  try {
    const { rows } = await pool.query("SELECT id, name, email FROM users WHERE email = $1", [email]);
    const user = rows[0];
    if (user) {
      const token = await createToken(user.id, "reset_password");
      await sendMail({
        to: user.email,
        subject: "Reset your VINYL. password",
        text:
          `Hi ${user.name},\n\n` +
          `Someone asked to reset the password for this account. To choose a new one, open:\n\n` +
          `${appUrl()}/reset-password?token=${token}\n\n` +
          `This link works for 1 hour and only once. If it was not you, you can ignore this email.`,
      });
    }
  } catch (error) {
    console.error("Forgot password failed:", error); // logged, but the answer stays the same
  }
  res.json(answer);
});

// POST /api/auth/reset-password -> set a new password with the emailed token
router.post("/reset-password", async (req, res) => {
  const { token, password } = req.body ?? {};

  // Check the password first, so a weak one does not use up the link
  if (typeof password !== "string") {
    return res.status(400).json({ error: "Enter a password", fields: { password: "Enter a password" } });
  }
  if (Buffer.byteLength(password) > 72) {
    return res.status(400).json({ error: "That password is too long", fields: { password: "That password is too long (72 bytes at most)" } });
  }
  const problems = passwordProblems(password);
  if (problems.length > 0) {
    const message = `Add ${problems.join(", ")}`;
    return res.status(400).json({ error: message, fields: { password: message } });
  }

  try {
    const userId = await useToken(token, "reset_password");
    if (!userId) {
      return res.status(400).json({ error: "This link is invalid or has expired. Please ask for a new one." });
    }

    const hash = await hashPassword(password);
    // They proved they own the inbox, so the email counts as confirmed too
    await pool.query(
      "UPDATE users SET password_hash = $1, email_verified_at = COALESCE(email_verified_at, now()) WHERE id = $2",
      [hash, userId]
    );
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not reset the password" });
  }
});

// POST /api/auth/verify-email -> confirm the email with the emailed token
router.post("/verify-email", async (req, res) => {
  try {
    const userId = await useToken(req.body?.token, "verify_email");
    if (!userId) {
      return res.status(400).json({ error: "This link is invalid or has expired. Log in and ask for a new one." });
    }
    await pool.query(
      "UPDATE users SET email_verified_at = COALESCE(email_verified_at, now()) WHERE id = $1",
      [userId]
    );
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not confirm the email" });
  }
});

// POST /api/auth/resend-verification -> send the confirmation email again (logged-in users)
router.post("/resend-verification", optionalAuth, async (req, res) => {
  if (!req.userId) return res.status(401).json({ error: "Please log in first" });

  try {
    const { rows } = await pool.query(
      "SELECT id, name, email, email_verified_at FROM users WHERE id = $1",
      [req.userId]
    );
    const user = rows[0];
    if (user && !user.email_verified_at) await sendVerificationEmail(user);
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not send the email" });
  }
});

export default router;