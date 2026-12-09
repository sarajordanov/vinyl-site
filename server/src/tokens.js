import crypto from "node:crypto";
import pool from "./db.js";

// How long each kind of link works (in minutes)
const LIFETIME_MINUTES = {
  verify_email: 60 * 24, // 24 hours
  reset_password: 60,    // 1 hour
};

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

// Make a new random link code for a user. Returns the code to put in the email.
// The database only keeps a hash of it.
export async function createToken(userId, purpose) {
  const token = crypto.randomBytes(32).toString("hex");

  // Only the newest link works: remove older ones of the same kind
  await pool.query("DELETE FROM auth_tokens WHERE user_id = $1 AND purpose = $2", [userId, purpose]);
  await pool.query(
    `INSERT INTO auth_tokens (user_id, purpose, token_hash, expires_at)
     VALUES ($1, $2, $3, now() + ($4 * interval '1 minute'))`,
    [userId, purpose, hashToken(token), LIFETIME_MINUTES[purpose]]
  );
  return token;
}

// Check a code from a link. If it is valid, it is deleted (it works only once)
// and the user's id is returned. Otherwise returns null.
export async function useToken(token, purpose) {
  if (typeof token !== "string" || token.length !== 64) return null;

  const { rows } = await pool.query(
    `DELETE FROM auth_tokens
     WHERE token_hash = $1 AND purpose = $2 AND expires_at > now()
     RETURNING user_id`,
    [hashToken(token), purpose]
  );
  return rows[0]?.user_id ?? null;
}