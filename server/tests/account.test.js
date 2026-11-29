import { test, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

process.env.NODE_ENV = "test";
const { default: app } = await import("../src/app.js");
const { default: pool } = await import("../src/db.js");

const email = `acct-${Date.now()}@example.com`;
const password = "Correct-Horse-9";
const newPassword = "Different-Horse-7";
const agent = request.agent(app); // remembers cookies, like a browser

after(async () => {
  await pool.query("DELETE FROM users WHERE email = $1", [email]); // favorites go with it
  await pool.end();
});

test("an account can be created", async () => {
  const res = await agent.post("/api/auth/register").send({ email, name: "Acct Test", password });
  assert.equal(res.status, 201);
});

test("name, phone and address can be saved", async () => {
  const res = await agent.patch("/api/account").send({
    name: "New Name",
    phone: "+386 40 123 456",
    addressLine: "1 Test Street",
    city: "Koper",
    postalCode: "6000",
    country: "Slovenia",
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.city, "Koper");

  const me = await agent.get("/api/auth/me");
  assert.equal(me.body.user.name, "New Name");
  assert.equal(me.body.user.password_hash, undefined);
});

test("a phone number with letters is refused", async () => {
  const res = await agent.patch("/api/account").send({ name: "New Name", phone: "call me" });
  assert.equal(res.status, 400);
  assert.ok(res.body.fields.phone);
});

test("the password can only be changed with the right current password", async () => {
  const wrong = await agent.put("/api/account/password").send({ currentPassword: "nope", newPassword });
  assert.equal(wrong.status, 400);

  const weak = await agent.put("/api/account/password").send({ currentPassword: password, newPassword: "weak" });
  assert.equal(weak.status, 400);
  assert.ok(weak.body.fields.newPassword);

  const ok = await agent.put("/api/account/password").send({ currentPassword: password, newPassword });
  assert.equal(ok.status, 200);

  const oldLogin = await request(app).post("/api/auth/login").send({ email, password });
  assert.equal(oldLogin.status, 401);
  const newLogin = await request(app).post("/api/auth/login").send({ email, password: newPassword });
  assert.equal(newLogin.status, 200);
});

test("favorites need a login, can be merged, removed and looked up", async () => {
  const { rows } = await pool.query("SELECT id FROM albums ORDER BY id LIMIT 2");
  const [a, b] = rows.map((row) => row.id);

  const anonymous = await request(app).get("/api/favorites");
  assert.equal(anonymous.status, 401);

  const merged = await agent.post("/api/favorites/merge").send({ albumIds: [a, b, "oops", -5] });
  assert.equal(merged.status, 200);
  assert.deepEqual([...merged.body.ids].sort((x, y) => x - y), [a, b]);

  const removed = await agent.delete(`/api/favorites/${a}`);
  assert.deepEqual(removed.body.ids, [b]);

  const unknown = await agent.put("/api/favorites/999999");
  assert.equal(unknown.status, 404);

  // Public: guests look up their own list by id
  const albums = await request(app).get(`/api/favorites/albums?ids=${a},${b}`);
  assert.equal(albums.status, 200);
  assert.equal(albums.body.length, 2);
});