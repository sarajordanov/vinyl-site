import { test, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

process.env.NODE_ENV = "test"; // fake payments, no rate limits
const { default: app } = await import("../src/app.js");
const { default: pool } = await import("../src/db.js");

const email = `test-${Date.now()}@example.com`;
const password = "Correct-Horse-9";

after(async () => {
  await pool.query("DELETE FROM users WHERE email = $1", [email]);
  await pool.end();
});

test("registering creates an account, logs in and sets an HttpOnly cookie", async () => {
  const agent = request.agent(app); // an agent remembers cookies, like a browser
  const res = await agent.post("/api/auth/register").send({ email, name: "Test Person", password });

  assert.equal(res.status, 201);
  assert.equal(res.body.user.email, email);
  assert.equal(res.body.user.password_hash, undefined); // the hash is never sent out
  assert.ok(res.headers["set-cookie"][0].includes("HttpOnly"));

  const me = await agent.get("/api/auth/me");
  assert.equal(me.body.user.email, email);
});

test("the password is stored as a hash, not as text", async () => {
  const { rows } = await pool.query("SELECT password_hash FROM users WHERE email = $1", [email]);
  assert.notEqual(rows[0].password_hash, password);
  assert.ok(rows[0].password_hash.startsWith("$2"));
});

test("registering the same email twice is refused", async () => {
  const res = await request(app).post("/api/auth/register").send({ email, name: "Again", password });
  assert.equal(res.status, 409);
});

test("a short password or a bad email is refused", async () => {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ email: "nope", name: "X", password: "short" });
  assert.equal(res.status, 400);
  assert.ok(res.body.fields.email);
  assert.ok(res.body.fields.password);
});

test("a wrong password and an unknown email give the same answer", async () => {
  const wrongPassword = await request(app).post("/api/auth/login").send({ email, password: "wrong password" });
  const unknownEmail = await request(app)
    .post("/api/auth/login")
    .send({ email: "nobody-here@example.com", password });
  assert.equal(wrongPassword.status, 401);
  assert.equal(unknownEmail.status, 401);
  assert.deepEqual(wrongPassword.body, unknownEmail.body);
});

test("logging in and out works", async () => {
  const agent = request.agent(app);
  const login = await agent.post("/api/auth/login").send({ email, password });
  assert.equal(login.status, 200);
  assert.equal((await agent.get("/api/auth/me")).body.user.email, email);

  await agent.post("/api/auth/logout");
  assert.equal((await agent.get("/api/auth/me")).body.user, null);
});

test("orders placed while logged in show up in My orders", async () => {
  const agent = request.agent(app);
  await agent.post("/api/auth/login").send({ email, password });

  const { rows } = await pool.query("SELECT id, stock FROM albums WHERE stock >= 1 ORDER BY id LIMIT 1");
  const album = rows[0];
  let orderId;

  try {
    const order = await agent.post("/api/orders").send({
      email,
      fullName: "Test Person",
      addressLine: "1 Test Street",
      city: "Koper",
      postalCode: "6000",
      country: "Slovenia",
      items: [{ albumId: album.id, quantity: 1 }],
    });
    assert.equal(order.status, 201);
    orderId = order.body.orderId;

    const mine = await agent.get("/api/orders/mine");
    assert.equal(mine.status, 200);
    assert.ok(mine.body.some((o) => o.id === orderId));

    // Without a login, there is no list
    const anonymous = await request(app).get("/api/orders/mine");
    assert.equal(anonymous.status, 401);
  } finally {
    if (orderId) await pool.query("DELETE FROM orders WHERE public_id = $1", [orderId]);
    await pool.query("UPDATE albums SET stock = $2 WHERE id = $1", [album.id, album.stock]);
  }
});

test("a password must have every kind of character, and the message says what is missing", async () => {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ email: `weak-${Date.now()}@example.com`, name: "Weak", password: "alllowercase" });
  assert.equal(res.status, 400);
  assert.ok(res.body.fields.password.includes("an uppercase letter"));
  assert.ok(res.body.fields.password.includes("a number"));
  assert.ok(res.body.fields.password.includes("a special character"));
});