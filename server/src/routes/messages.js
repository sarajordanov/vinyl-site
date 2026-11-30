import { Router } from "express";
import pool from "../db.js";

const router = Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Clean a text value. Empty is null. Not text, or too long, is undefined (invalid).
function text(value, max) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return undefined;
  const clean = value.trim();
  if (!clean) return null;
  return clean.length <= max ? clean : undefined;
}

// POST /api/messages -> save a message from the contact form
router.post("/", async (req, res) => {
  const b = req.body ?? {};

  // The hidden "website" field is only ever filled in by bots.
  // We answer "ok" so they do not learn anything, and we save nothing.
  if (typeof b.website === "string" && b.website.trim() !== "") {
    return res.status(201).json({ ok: true });
  }

  const fields = {};

  const firstName = text(b.firstName, 100);
  if (!firstName) fields.firstName = "Enter your first name";

  const lastName = text(b.lastName, 100);
  if (lastName === undefined) fields.lastName = "That is too long";

  const email = text(b.email, 254);
  if (!email || !emailPattern.test(email)) fields.email = "Enter a valid email address";

  const phone = text(b.phone, 30);
  if (phone === undefined || (phone && !/^[+0-9 ()-]+$/.test(phone))) {
    fields.phone = "Use only digits, spaces and + ( ) -";
  }

  const message = text(b.message, 2000);
  if (!message) fields.message = "Write a message (up to 2000 characters)";

  if (Object.keys(fields).length > 0) {
    return res.status(400).json({ error: "Please check your details", fields });
  }

  try {
    await pool.query(
      "INSERT INTO messages (first_name, last_name, email, phone, body) VALUES ($1, $2, $3, $4, $5)",
      [firstName, lastName, email, phone, message]
    );
    res.status(201).json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not send your message. Please try again." });
  }
});

export default router;