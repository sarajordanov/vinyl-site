import { test, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

process.env.NODE_ENV = "test"; // turns off the rate limit
const { default: app } = await import("../src/app.js");
const { default: pool } = await import("../src/db.js");

after(() => pool.end());

const customer = {
  email: "test@example.com",
  fullName: "Test Customer",
  addressLine: "1 Test Street",
  city: "Koper",
  postalCode: "6000",
  country: "Slovenia",
};

// An album with at least 2 copies in stock to test with
async function testAlbum() {
  const { rows } = await pool.query(
    "SELECT id, price_cents, stock FROM albums WHERE stock >= 2 ORDER BY id LIMIT 1"
  );
  return rows[0];
}

test("a valid order is saved, stock goes down and the price comes from the database", async () => {
  const album = await testAlbum();
  let orderId;
  try {
    // The browser claims a price of 1 cent. The server must ignore it.
    const res = await request(app)
      .post("/api/orders")
      .send({ ...customer, items: [{ albumId: album.id, quantity: 2, price_cents: 1 }] });

    assert.equal(res.status, 201);
    orderId = res.body.orderId;
    assert.equal(res.body.totalCents, album.price_cents * 2);
        assert.ok(res.body.clientSecret);

    const after = await pool.query("SELECT stock FROM albums WHERE id = $1", [album.id]);
    assert.equal(after.rows[0].stock, album.stock - 2);

    const lookup = await request(app).get(`/api/orders/${orderId}`);
    assert.equal(lookup.status, 200);
    assert.equal(lookup.body.status, "pending");
    assert.equal(lookup.body.items.length, 1);
    assert.ok(lookup.body.email.includes("***"));
  } finally {
    // Clean up, so the tests leave no trace
    if (orderId) await pool.query("DELETE FROM orders WHERE public_id = $1", [orderId]);
    await pool.query("UPDATE albums SET stock = $2 WHERE id = $1", [album.id, album.stock]);
  }
});

test("ordering more than the stock is refused", async () => {
  const album = await testAlbum();
  await pool.query("UPDATE albums SET stock = 1 WHERE id = $1", [album.id]);
  try {
    const res = await request(app)
      .post("/api/orders")
      .send({ ...customer, items: [{ albumId: album.id, quantity: 2 }] });
    assert.equal(res.status, 409);
  } finally {
    await pool.query("UPDATE albums SET stock = $2 WHERE id = $1", [album.id, album.stock]);
  }
});

test("an invalid email is rejected with a message for that field", async () => {
  const res = await request(app)
    .post("/api/orders")
    .send({ ...customer, email: "not-an-email", items: [{ albumId: 1, quantity: 1 }] });
  assert.equal(res.status, 400);
  assert.ok(res.body.fields.email);
});

test("an empty cart is rejected", async () => {
  const res = await request(app).post("/api/orders").send({ ...customer, items: [] });
  assert.equal(res.status, 400);
});

test("a quantity above the limit is rejected", async () => {
  const res = await request(app)
    .post("/api/orders")
    .send({ ...customer, items: [{ albumId: 1, quantity: 11 }] });
  assert.equal(res.status, 400);
});

test("an album that does not exist is rejected", async () => {
  const res = await request(app)
    .post("/api/orders")
    .send({ ...customer, items: [{ albumId: 999999, quantity: 1 }] });
  assert.equal(res.status, 400);
});

test("unknown or malformed order codes give 404", async () => {
  const unknown = await request(app).get("/api/orders/00000000-0000-4000-8000-000000000000");
  assert.equal(unknown.status, 404);
  const malformed = await request(app).get("/api/orders/not-a-code");
  assert.equal(malformed.status, 404);
});

test("cancelling a pending order gives the stock back", async () => {
  const album = await testAlbum();
  let orderId;
  try {
    const res = await request(app)
      .post("/api/orders")
      .send({ ...customer, items: [{ albumId: album.id, quantity: 1 }] });
    assert.equal(res.status, 201);
    orderId = res.body.orderId;

    const cancel = await request(app).post(`/api/orders/${orderId}/cancel`);
    assert.equal(cancel.status, 200);

    const stock = await pool.query("SELECT stock FROM albums WHERE id = $1", [album.id]);
    assert.equal(stock.rows[0].stock, album.stock);

    const again = await request(app).post(`/api/orders/${orderId}/cancel`);
    assert.equal(again.status, 409);
  } finally {
    if (orderId) await pool.query("DELETE FROM orders WHERE public_id = $1", [orderId]);
    await pool.query("UPDATE albums SET stock = $2 WHERE id = $1", [album.id, album.stock]);
  }
});