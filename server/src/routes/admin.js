import { Router } from "express";
import pool from "../db.js";
import { requireAuth } from "../auth.js";
import { cancelPayment, getPaymentStatus } from "../payments.js";
import { cancelOrder } from "./orders.js";

const router = Router();

const SECTIONS = ["new", "bestseller", "coming_soon"];
const ORDER_STATUSES = ["pending", "paid", "shipped", "cancelled"];

// Everything under /api/admin is for administrators only.
// The role is read from the database on every request, so a change takes effect at once.
router.use((req, res, next) => {
  requireAuth(req, res, async () => {
    try {
      const { rows } = await pool.query("SELECT role FROM users WHERE id = $1", [req.userId]);
      if (rows[0]?.role !== "admin") return res.status(403).json({ error: "Admins only" });
      next();
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Could not check permissions" });
    }
  });
});

// ---------- helpers ----------

// The :id from the address as a whole number, or null
function idOf(req) {
  const id = Number(req.params.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Clean a text value. Empty is null. Not text, or too long, is undefined (invalid).
function text(value, max, required = false) {
  if (value === undefined || value === null) return required ? undefined : null;
  if (typeof value !== "string") return undefined;
  const clean = value.trim();
  if (!clean) return required ? undefined : null;
  return clean.length <= max ? clean : undefined;
}

// Turns "The Weeknd Dawn FM" into "the-weeknd-dawn-fm"
const slugify = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

// Check everything the browser sent about an album. Nothing from the browser is trusted.
function parseAlbum(body) {
  const b = body ?? {};
  const errors = {};

  const title = text(b.title, 200, true);
  if (title === undefined) errors.title = "Enter a title (up to 200 characters)";
  const artist = text(b.artist, 200, true);
  if (artist === undefined) errors.artist = "Enter an artist (up to 200 characters)";

  // The optional text fields, with their maximum lengths
  const limits = { genre: 60, format: 40, description: 2000, label: 200, producers: 200, grammage: 30, color: 40, discs: 30 };
  const out = {};
  for (const [name, max] of Object.entries(limits)) {
    const value = text(b[name], max);
    if (value === undefined) errors[name] = `Up to ${max} characters`;
    out[name] = value ?? null;
  }

  const price = Number(b.price);
  if (b.price === "" || b.price == null || !Number.isFinite(price) || price < 0.01 || price > 100000) {
    errors.price = "Enter a price from 0.01 to 100000";
  }

  const stock = Number(b.stock ?? 0);
  if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
    errors.stock = "Enter a whole number, 0 or more";
  }

  const section = b.section === "" || b.section == null ? null : b.section;
  if (section !== null && !SECTIONS.includes(section)) errors.section = "Choose one of the sections";

  let releaseYear = null;
  if (b.releaseYear !== "" && b.releaseYear != null) {
    releaseYear = Number(b.releaseYear);
    if (!Number.isInteger(releaseYear) || releaseYear < 1900 || releaseYear > 2100) {
      errors.releaseYear = "Enter a year between 1900 and 2100";
    }
  }

  const coverUrl = text(b.coverUrl, 500);
  if (coverUrl === undefined || (coverUrl && !/^(https:\/\/|\/(?!\/))/.test(coverUrl))) {
    errors.coverUrl = "Use an https:// address, or a path starting with /";
  }

  let tracks = [];
  if (b.tracks !== undefined) {
    if (
      !Array.isArray(b.tracks) || b.tracks.length > 100 ||
      b.tracks.some((track) => typeof track !== "string" || track.trim().length > 200)
    ) {
      errors.tracks = "Up to 100 tracks, each up to 200 characters";
    } else {
      tracks = b.tracks.map((track) => track.trim()).filter(Boolean);
    }
  }

  return {
    errors,
    data: {
      title, artist, genre: out.genre, priceCents: Math.round(price * 100), stock,
      format: out.format ?? "Vinyl", section, featured: b.featured === true,
      description: out.description, label: out.label, producers: out.producers,
      grammage: out.grammage, color: out.color, discs: out.discs,
      releaseYear, coverUrl: coverUrl ?? null, tracks,
    },
  };
}

// The album columns in a fixed order, to use with the placeholders
const albumValues = (d) => [
  d.title, d.artist, d.genre, d.priceCents, d.stock, d.format, d.section, d.featured,
  d.description, d.label, d.producers, d.grammage, d.color, d.discs, d.releaseYear, d.coverUrl,
];

async function insertTracks(client, albumId, titles) {
  if (titles.length === 0) return;
  await client.query(
    `INSERT INTO tracks (album_id, position, title)
     SELECT $1::int, t.position, t.title
     FROM unnest($2::text[]) WITH ORDINALITY AS t(title, position)`,
    [albumId, titles]
  );
}

// ---------- overview ----------

// GET /api/admin/stats
router.get("/stats", async (req, res) => {
  try {
    const [byStatus, totals, low] = await Promise.all([
      pool.query(
        `SELECT status, COUNT(*)::int AS count, COALESCE(SUM(total_cents), 0)::int AS cents
         FROM orders GROUP BY status`
      ),
            pool.query(
        `SELECT (SELECT COUNT(*)::int FROM albums) AS albums,
                (SELECT COUNT(*)::int FROM users WHERE role = 'customer') AS customers,
                (SELECT COUNT(*)::int FROM messages WHERE NOT handled) AS new_messages`
      ),
      pool.query("SELECT id, title, artist, stock FROM albums WHERE stock <= 3 ORDER BY stock, title LIMIT 10"),
    ]);

    const orders = { pending: 0, paid: 0, shipped: 0, cancelled: 0 };
    let revenue = 0;
    for (const row of byStatus.rows) {
      orders[row.status] = row.count;
      if (row.status === "paid" || row.status === "shipped") revenue += row.cents;
    }

    res.json({ revenue_cents: revenue, orders, ...totals.rows[0], low_stock: low.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not load the overview" });
  }
});

// ---------- albums ----------

// GET /api/admin/albums -> every album, for the list
router.get("/albums", async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, slug, title, artist, genre, price_cents, stock, section, featured, cover_url
       FROM albums ORDER BY artist, title`
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not load the albums" });
  }
});

// GET /api/admin/albums/:id -> one album with its tracks, for the edit form
router.get("/albums/:id", async (req, res) => {
  const id = idOf(req);
  if (!id) return res.status(404).json({ error: "Album not found" });

  try {
    const album = await pool.query("SELECT * FROM albums WHERE id = $1", [id]);
    if (album.rows.length === 0) return res.status(404).json({ error: "Album not found" });

    const tracks = await pool.query("SELECT title FROM tracks WHERE album_id = $1 ORDER BY position", [id]);
    res.json({ ...album.rows[0], tracks: tracks.rows.map((row) => row.title) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not load the album" });
  }
});

// POST /api/admin/albums -> create an album
router.post("/albums", async (req, res) => {
  const { errors, data } = parseAlbum(req.body);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ error: "Please check the details", fields: errors });
  }

  const slug = slugify(`${data.artist} ${data.title}`);
  if (!slug) {
    return res.status(400).json({ error: "Please check the details", fields: { title: "Use letters or numbers" } });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const created = await client.query(
      `INSERT INTO albums
         (slug, title, artist, genre, price_cents, stock, format, section, featured,
          description, label, producers, grammage, color, discs, release_year, cover_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
       ON CONFLICT (slug) DO NOTHING
       RETURNING id, slug`,
      [slug, ...albumValues(data)]
    );

    if (created.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        error: "An album with this artist and title already exists",
        fields: { title: "Already exists" },
      });
    }

    const { id } = created.rows[0];
    // Only one featured album at a time, because the home page shows one
    if (data.featured) await client.query("UPDATE albums SET featured = FALSE WHERE id <> $1", [id]);
    await insertTracks(client, id, data.tracks);

    await client.query("COMMIT");
    res.status(201).json(created.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error(error);
    res.status(500).json({ error: "Could not create the album" });
  } finally {
    client.release();
  }
});

// PUT /api/admin/albums/:id -> update an album and replace its tracks.
// The slug never changes, so links to the album keep working.
router.put("/albums/:id", async (req, res) => {
  const id = idOf(req);
  if (!id) return res.status(404).json({ error: "Album not found" });

  const { errors, data } = parseAlbum(req.body);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ error: "Please check the details", fields: errors });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const updated = await client.query(
      `UPDATE albums SET
         title = $1, artist = $2, genre = $3, price_cents = $4, stock = $5, format = $6,
         section = $7, featured = $8, description = $9, label = $10, producers = $11,
         grammage = $12, color = $13, discs = $14, release_year = $15, cover_url = $16
       WHERE id = $17
       RETURNING id, slug`,
      [...albumValues(data), id]
    );

    if (updated.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Album not found" });
    }

    if (data.featured) await client.query("UPDATE albums SET featured = FALSE WHERE id <> $1", [id]);
    await client.query("DELETE FROM tracks WHERE album_id = $1", [id]);
    await insertTracks(client, id, data.tracks);

    await client.query("COMMIT");
    res.json(updated.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error(error);
    res.status(500).json({ error: "Could not save the album" });
  } finally {
    client.release();
  }
});

// PATCH /api/admin/albums/:id/stock -> change only the stock
router.patch("/albums/:id/stock", async (req, res) => {
  const id = idOf(req);
  if (!id) return res.status(404).json({ error: "Album not found" });

  const stock = Number(req.body?.stock);
  if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
    return res.status(400).json({ error: "Stock must be a whole number, 0 or more" });
  }

  try {
    const { rows } = await pool.query(
      "UPDATE albums SET stock = $1 WHERE id = $2 RETURNING id, stock",
      [stock, id]
    );
    if (rows.length === 0) return res.status(404).json({ error: "Album not found" });
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not change the stock" });
  }
});

// DELETE /api/admin/albums/:id
router.delete("/albums/:id", async (req, res) => {
  const id = idOf(req);
  if (!id) return res.status(404).json({ error: "Album not found" });

  try {
    const { rowCount } = await pool.query("DELETE FROM albums WHERE id = $1", [id]);
    if (rowCount === 0) return res.status(404).json({ error: "Album not found" });
    res.json({ ok: true });
  } catch (error) {
    // 23503: another table still points at this album (an order)
    if (error.code === "23503") {
      return res.status(409).json({
        error: "This album is part of existing orders, so it cannot be deleted. Set its stock to 0 instead.",
      });
    }
    console.error(error);
    res.status(500).json({ error: "Could not delete the album" });
  }
});

// ---------- orders ----------

// GET /api/admin/orders?status=paid -> the newest 200 orders
router.get("/orders", async (req, res) => {
  const { status } = req.query;
  if (status !== undefined && !ORDER_STATUSES.includes(status)) {
    return res.status(400).json({ error: "Unknown status" });
  }

  try {
    const { rows } = await pool.query(
      `SELECT o.id, o.public_id, o.status, o.total_cents, o.created_at,
              o.email, o.full_name, o.address_line, o.city, o.postal_code, o.country,
              (o.user_id IS NOT NULL) AS has_account,
              COALESCE(
                json_agg(
                  json_build_object('title', a.title, 'artist', a.artist,
                                    'quantity', oi.quantity, 'unit_price_cents', oi.unit_price_cents)
                  ORDER BY oi.id
                ) FILTER (WHERE oi.id IS NOT NULL),
                '[]'
              ) AS items
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       LEFT JOIN albums a ON a.id = oi.album_id
       WHERE ($1::text IS NULL OR o.status = $1)
       GROUP BY o.id
       ORDER BY o.created_at DESC
       LIMIT 200`,
      [status ?? null]
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not load the orders" });
  }
});

// PATCH /api/admin/orders/:id/status
// Only "shipped" (from paid) and "cancelled" (from pending) can be set here.
// An order becomes paid only when Stripe confirms the payment.
router.patch("/orders/:id/status", async (req, res) => {
  const id = idOf(req);
  if (!id) return res.status(404).json({ error: "Order not found" });

  const next = req.body?.status;
  if (next !== "shipped" && next !== "cancelled") {
    return res.status(400).json({
      error: "Only shipped or cancelled can be set here. Orders become paid through Stripe.",
    });
  }

  try {
    const found = await pool.query("SELECT id, status, payment_intent_id FROM orders WHERE id = $1", [id]);
    if (found.rows.length === 0) return res.status(404).json({ error: "Order not found" });
    const order = found.rows[0];

    if (next === "shipped") {
      const { rowCount } = await pool.query(
        "UPDATE orders SET status = 'shipped' WHERE id = $1 AND status = 'paid'",
        [id]
      );
      if (rowCount === 0) return res.status(409).json({ error: "Only paid orders can be marked as shipped" });
      return res.json({ status: "shipped" });
    }

    // Cancelling: first check that the customer did not pay in the meantime
    if (order.status === "pending" && order.payment_intent_id) {
      const paymentStatus = await getPaymentStatus(order.payment_intent_id).catch(() => null);
      if (paymentStatus === "succeeded") {
        await pool.query("UPDATE orders SET status = 'paid' WHERE id = $1 AND status = 'pending'", [id]);
        return res.status(409).json({ error: "This order was actually paid, so it cannot be cancelled. Reload the list." });
      }
    }

    const cancelled = await cancelOrder(id);
    if (!cancelled) {
      return res.status(409).json({
        error: "Only orders waiting for payment can be cancelled. Refunds are not built yet.",
      });
    }
    if (cancelled.payment_intent_id) await cancelPayment(cancelled.payment_intent_id);
    res.json({ status: "cancelled" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not update the order" });
  }
});

// ---------- messages ----------

// GET /api/admin/messages?status=new -> the newest 200 messages
router.get("/messages", async (req, res) => {
  const { status } = req.query;
  if (status !== undefined && status !== "new" && status !== "handled") {
    return res.status(400).json({ error: "Unknown status" });
  }

  try {
    const { rows } = await pool.query(
      `SELECT id, first_name, last_name, email, phone, body, handled, created_at
       FROM messages
       WHERE $1::text IS NULL OR ($1::text = 'handled') = handled
       ORDER BY created_at DESC
       LIMIT 200`,
      [status ?? null]
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not load the messages" });
  }
});

// PATCH /api/admin/messages/:id -> mark as handled, or back to new
router.patch("/messages/:id", async (req, res) => {
  const id = idOf(req);
  if (!id) return res.status(404).json({ error: "Message not found" });
  if (typeof req.body?.handled !== "boolean") {
    return res.status(400).json({ error: "handled must be true or false" });
  }

  try {
    const { rowCount } = await pool.query("UPDATE messages SET handled = $1 WHERE id = $2", [
      req.body.handled,
      id,
    ]);
    if (rowCount === 0) return res.status(404).json({ error: "Message not found" });
    res.json({ handled: req.body.handled });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not update the message" });
  }
});

// DELETE /api/admin/messages/:id
router.delete("/messages/:id", async (req, res) => {
  const id = idOf(req);
  if (!id) return res.status(404).json({ error: "Message not found" });

  try {
    const { rowCount } = await pool.query("DELETE FROM messages WHERE id = $1", [id]);
    if (rowCount === 0) return res.status(404).json({ error: "Message not found" });
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not delete the message" });
  }
});

export default router;