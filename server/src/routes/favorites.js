import { Router } from "express";
import pool from "../db.js";
import { requireAuth } from "../auth.js";

const router = Router();

// Turn "1,2,3" into [1, 2, 3]. Anything that is not a whole number is dropped.
function parseIds(value, limit) {
  if (typeof value !== "string") return [];
  const ids = value.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  return [...new Set(ids)].slice(0, limit);
}

async function idsFor(userId) {
  const { rows } = await pool.query(
    "SELECT album_id FROM favorites WHERE user_id = $1 ORDER BY created_at DESC",
    [userId]
  );
  return rows.map((row) => row.album_id);
}

// GET /api/favorites/albums?ids=1,2,3 -> public. Album details for a list of ids,
// because guests keep their list in the browser.
router.get("/albums", async (req, res) => {
  const ids = parseIds(req.query.ids, 100);
  if (ids.length === 0) return res.json([]);

  try {
    const { rows } = await pool.query(
      `SELECT id, slug, title, artist, genre, price_cents, stock, format, section, featured, cover_url
       FROM albums WHERE id = ANY($1::int[])`,
      [ids]
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not load the albums" });
  }
});

// GET /api/favorites -> the logged-in customer's saved album ids, newest first
router.get("/", requireAuth, async (req, res) => {
  try {
    res.json({ ids: await idsFor(req.userId) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not load your favorites" });
  }
});

// POST /api/favorites/merge -> add a guest's list to the account
router.post("/merge", requireAuth, async (req, res) => {
  const list = Array.isArray(req.body?.albumIds) ? req.body.albumIds : [];
  const ids = [...new Set(list.filter((n) => Number.isInteger(n) && n > 0))].slice(0, 100);

  try {
    if (ids.length > 0) {
      await pool.query(
        `INSERT INTO favorites (user_id, album_id)
         SELECT $1, id FROM albums WHERE id = ANY($2::int[])
         ON CONFLICT DO NOTHING`,
        [req.userId, ids]
      );
    }
    res.json({ ids: await idsFor(req.userId) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not save your favorites" });
  }
});

// PUT /api/favorites/:albumId -> save one album
router.put("/:albumId", requireAuth, async (req, res) => {
  const albumId = Number(req.params.albumId);
  if (!Number.isInteger(albumId) || albumId < 1) {
    return res.status(400).json({ error: "Invalid album" });
  }

  try {
    const album = await pool.query("SELECT 1 FROM albums WHERE id = $1", [albumId]);
    if (album.rowCount === 0) return res.status(404).json({ error: "Album not found" });

    await pool.query(
      "INSERT INTO favorites (user_id, album_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
      [req.userId, albumId]
    );
    res.json({ ids: await idsFor(req.userId) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not save the favorite" });
  }
});

// DELETE /api/favorites/:albumId -> remove one album
router.delete("/:albumId", requireAuth, async (req, res) => {
  const albumId = Number(req.params.albumId);
  if (!Number.isInteger(albumId) || albumId < 1) {
    return res.status(400).json({ error: "Invalid album" });
  }

  try {
    await pool.query("DELETE FROM favorites WHERE user_id = $1 AND album_id = $2", [req.userId, albumId]);
    res.json({ ids: await idsFor(req.userId) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not remove the favorite" });
  }
});

export default router;