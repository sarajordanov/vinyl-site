import { Router } from "express";
import pool from "../db.js";
import { checkPassword, hashPassword, requireAuth } from "../auth.js";
import { USER_FIELDS, passwordProblems } from "../users.js";

const router = Router();

// Trim a text field. Empty means "not set" (null). Too long or not text is invalid (undefined).
function optionalText(value, max) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  if (text.length === 0) return null;
  return text.length <= max ? text : undefined;
}

// PATCH /api/account -> save name, phone and address
router.patch("/", requireAuth, async (req, res) => {
  const body = req.body ?? {};
  const fields = {};

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 100) fields.name = "Enter your name";

  const phone = optionalText(body.phone, 30);
  if (phone === undefined || (phone && !/^[+0-9 ()-]+$/.test(phone))) {
    fields.phone = "Use only digits, spaces and + ( ) -";
  }

  const addressLine = optionalText(body.addressLine, 200);
  if (addressLine === undefined) fields.addressLine = "That is too long";
  const city = optionalText(body.city, 100);
  if (city === undefined) fields.city = "That is too long";
  const postalCode = optionalText(body.postalCode, 20);
  if (postalCode === undefined) fields.postalCode = "That is too long";
  const country = optionalText(body.country, 100);
  if (country === undefined) fields.country = "That is too long";

  if (Object.keys(fields).length > 0) {
    return res.status(400).json({ error: "Please check your details", fields });
  }

  try {
    const { rows } = await pool.query(
      `UPDATE users
       SET name = $1, phone = $2, address_line = $3, city = $4, postal_code = $5, country = $6
       WHERE id = $7
       RETURNING ${USER_FIELDS}`,
      [name, phone, addressLine, city, postalCode, country, req.userId]
    );
    res.json({ user: rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not save your details" });
  }
});

// PUT /api/account/password -> change the password (the current one is required)
router.put("/password", requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {};
  if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
    return res.status(400).json({ error: "Please fill in both passwords" });
  }

  const fields = {};
  if (Buffer.byteLength(newPassword) > 72) {
    fields.newPassword = "That password is too long (72 bytes at most)";
  } else {
    const problems = passwordProblems(newPassword);
    if (problems.length > 0) fields.newPassword = `Add ${problems.join(", ")}`;
  }
  if (Object.keys(fields).length > 0) {
    return res.status(400).json({ error: "Please check your new password", fields });
  }

  try {
    const { rows } = await pool.query("SELECT password_hash FROM users WHERE id = $1", [req.userId]);
    const matches =
      rows[0] &&
      Buffer.byteLength(currentPassword) <= 72 &&
      (await checkPassword(currentPassword, rows[0].password_hash));

    // 400 and not 401, because 401 means "you are logged out"
    if (!matches) {
      return res.status(400).json({
        error: "Your current password is wrong",
        fields: { currentPassword: "Wrong password" },
      });
    }

    await pool.query("UPDATE users SET password_hash = $1 WHERE id = $2", [
      await hashPassword(newPassword),
      req.userId,
    ]);
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not change the password" });
  }
});

export default router;