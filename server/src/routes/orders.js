import { Router } from "express";
import pool from "../db.js";
import { cancelPayment, createPayment, getPaymentStatus, paymentsReady } from "../payments.js";
import { optionalAuth, requireAuth } from "../auth.js";

const router = Router();

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_PER_ALBUM = 10;

// An error we show to the customer, with the HTTP status that goes with it
class OrderError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Trim the text and check its length. Returns the clean text, or null if it is not valid.
function cleanText(value, max) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length > 0 && text.length <= max ? text : null;
}

// Check everything the browser sent. Nothing from the browser is trusted.
function validate(body) {
  const errors = {};

  const email = cleanText(body?.email, 254);
  if (!email || !emailPattern.test(email)) errors.email = "Enter a valid email address";

  const fullName = cleanText(body?.fullName, 100);
  if (!fullName) errors.fullName = "Enter your full name";

  const addressLine = cleanText(body?.addressLine, 200);
  if (!addressLine) errors.addressLine = "Enter your street address";

  const city = cleanText(body?.city, 100);
  if (!city) errors.city = "Enter your city";

  const postalCode = cleanText(body?.postalCode, 20);
  if (!postalCode) errors.postalCode = "Enter your postal code";

  const country = cleanText(body?.country, 100);
  if (!country) errors.country = "Enter your country";

  // Merge the same album listed twice into one line
  const items = new Map();
  if (!Array.isArray(body?.items) || body.items.length === 0 || body.items.length > 50) {
    errors.items = "Your cart is empty";
  } else {
    for (const item of body.items) {
      const { albumId, quantity } = item ?? {};
      const valid =
        Number.isInteger(albumId) && albumId > 0 &&
        Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_PER_ALBUM;
      if (!valid) {
        errors.items = "Some cart items are not valid";
        break;
      }
      items.set(albumId, (items.get(albumId) ?? 0) + quantity);
    }
    for (const quantity of items.values()) {
      if (quantity > MAX_PER_ALBUM) errors.items = `You can order up to ${MAX_PER_ALBUM} copies of one record`;
    }
  }

  return { errors, data: { email, fullName, addressLine, city, postalCode, country, items } };
}

// Cancel a pending order and give its stock back. Returns the order, or null if it was not pending.
export async function cancelOrder(orderId) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      "UPDATE orders SET status = 'cancelled' WHERE id = $1 AND status = 'pending' RETURNING id, payment_intent_id",
      [orderId]
    );
    if (rows.length > 0) {
      await client.query(
        `UPDATE albums a SET stock = a.stock + oi.quantity
         FROM order_items oi
         WHERE oi.order_id = $1 AND oi.album_id = a.id`,
        [orderId]
      );
    }
    await client.query("COMMIT");
    return rows[0] ?? null;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

// POST /api/orders -> create an order and start its payment
router.post("/", optionalAuth, async (req, res) => {
  const { errors, data } = validate(req.body);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ error: "Please check your details", fields: errors });
  }
  if (!paymentsReady) {
    return res.status(503).json({ error: "Payments are not set up yet. Add STRIPE_SECRET_KEY to server/.env." });
  }

  const client = await pool.connect();
  try {
    // A transaction: everything below happens together, or not at all
    await client.query("BEGIN");

    // Lock these albums, so two people cannot buy the last copy at the same moment
    const ids = [...data.items.keys()];
    const { rows: albums } = await client.query(
      "SELECT id, title, price_cents, stock FROM albums WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE",
      [ids]
    );

    if (albums.length !== ids.length) {
      throw new OrderError(400, "Some records are no longer available. Remove them from your cart and try again.");
    }

    // The prices come from the database, never from the browser
    let total = 0;
    for (const album of albums) {
      const quantity = data.items.get(album.id);
      if (album.stock < quantity) {
        throw new OrderError(
          409,
          album.stock === 0 ? `${album.title} is sold out` : `Only ${album.stock} left of ${album.title}`
        );
      }
      total += quantity * album.price_cents;
    }

        const order = await client.query(
      `INSERT INTO orders (user_id, email, full_name, address_line, city, postal_code, country, total_cents)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, public_id`,
      [req.userId ?? null, data.email, data.fullName, data.addressLine, data.city, data.postalCode, data.country, total]
    );
    const { id: orderId, public_id: publicId } = order.rows[0];

    for (const album of albums) {
      const quantity = data.items.get(album.id);
      await client.query(
        "INSERT INTO order_items (order_id, album_id, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
        [orderId, album.id, quantity, album.price_cents]
      );
      await client.query("UPDATE albums SET stock = stock - $1 WHERE id = $2", [quantity, album.id]);
    }

    await client.query("COMMIT");

    // Start the payment with Stripe. If that fails, cancel the order so the stock is released.
    let payment;
    try {
      payment = await createPayment({ orderPublicId: publicId, amountCents: total, email: data.email });
    } catch (error) {
      console.error(error);
      await cancelOrder(orderId);
      throw new OrderError(502, "Payments are unavailable right now. Please try again in a moment.");
    }

    await pool.query("UPDATE orders SET payment_intent_id = $1 WHERE id = $2", [payment.id, orderId]);
    res.status(201).json({ orderId: publicId, totalCents: total, clientSecret: payment.clientSecret });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    if (error instanceof OrderError) {
      return res.status(error.status).json({ error: error.message });
    }
    console.error(error);
    res.status(500).json({ error: "Could not place the order" });
  } finally {
    client.release();
  }
});

// POST /api/orders/:publicId/cancel -> cancel a pending order (for example "Edit details")
router.post("/:publicId/cancel", async (req, res) => {
  const { publicId } = req.params;
  if (!uuidPattern.test(publicId)) {
    return res.status(404).json({ error: "Order not found" });
  }

  try {
    const found = await pool.query("SELECT id FROM orders WHERE public_id = $1", [publicId]);
    if (found.rows.length === 0) {
      return res.status(404).json({ error: "Order not found" });
    }

    const cancelled = await cancelOrder(found.rows[0].id);
    if (!cancelled) {
      return res.status(409).json({ error: "This order can no longer be cancelled" });
    }
    if (cancelled.payment_intent_id) await cancelPayment(cancelled.payment_intent_id);

    res.json({ status: "cancelled" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not cancel the order" });
  }
});

// GET /api/orders/mine -> the logged-in customer's orders
router.get("/mine", requireAuth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT o.public_id AS id, o.status, o.total_cents, o.created_at,
              COALESCE(
                json_agg(
                  json_build_object('title', a.title, 'artist', a.artist, 'slug', a.slug, 'quantity', oi.quantity)
                  ORDER BY oi.id
                ) FILTER (WHERE oi.id IS NOT NULL),
                '[]'
              ) AS items
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       LEFT JOIN albums a ON a.id = oi.album_id
       WHERE o.user_id = $1
       GROUP BY o.id
       ORDER BY o.created_at DESC`,
      [req.userId]
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not load your orders" });
  }
});

// GET /api/orders/:publicId -> what the confirmation page shows.
// The code in the link is long and random, so only the buyer has it.
router.get("/:publicId", async (req, res) => {
  const { publicId } = req.params;
  if (!uuidPattern.test(publicId)) {
    return res.status(404).json({ error: "Order not found" });
  }

  try {
    const order = await pool.query(
      `SELECT id, public_id, status, total_cents, email, created_at, payment_intent_id
       FROM orders WHERE public_id = $1`,
      [publicId]
    );
    if (order.rows.length === 0) {
      return res.status(404).json({ error: "Order not found" });
    }

    const found = order.rows[0];

    // A pending order: ask Stripe directly whether the payment went through.
    // This is the only way an order becomes paid. The browser cannot claim it.
    if (found.status === "pending" && found.payment_intent_id) {
      const paymentStatus = await getPaymentStatus(found.payment_intent_id).catch(() => null);
      if (paymentStatus === "succeeded") {
        await pool.query("UPDATE orders SET status = 'paid' WHERE id = $1 AND status = 'pending'", [found.id]);
        found.status = "paid";
      }
    }

    const items = await pool.query(
      `SELECT a.title, a.artist, a.slug, a.cover_url, oi.quantity, oi.unit_price_cents
       FROM order_items oi
       JOIN albums a ON a.id = oi.album_id
       WHERE oi.order_id = $1
       ORDER BY oi.id`,
      [found.id]
    );

    res.json({
      id: found.public_id,
      status: found.status,
      total_cents: found.total_cents,
      email: found.email.replace(/^(.).*(@.*)$/, "$1***$2"), // a***@example.com
      created_at: found.created_at,
      items: items.rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Could not load the order" });
  }
});

export default router;