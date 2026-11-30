import { test, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

process.env.NODE_ENV = "test"; // no rate limits
const { default: app } = await import("../src/app.js");
const { default: pool } = await import("../src/db.js");

const stamp = Date.now();
const sender = `msg-${stamp}@example.com`;
const botEmail = `bot-${stamp}@example.com`;
const adminEmail = `msgadmin-${stamp}@example.com`;
const password = "Correct-Horse-9";
const admin = request.agent(app); // an agent remembers cookies, like a browser

after(async () => {
  await pool.query("DELETE FROM messages WHERE email = ANY($1)", [[sender, botEmail]]);
  await pool.query("DELETE FROM users WHERE email = $1", [adminEmail]);
  await pool.end();
});

test("a valid message is saved", async () => {
  const res = await request(app).post("/api/messages").send({
    firstName: "Test", lastName: "Sender", email: sender, phone: "+386 40 123 456", message: "Hello shop!",
  });
  assert.equal(res.status, 201);

  const { rows } = await pool.query("SELECT body, handled FROM messages WHERE email = $1", [sender]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].body, "Hello shop!");
  assert.equal(rows[0].handled, false);
});

test("invalid details are refused, with a message for each field", async () => {
  const res = await request(app).post("/api/messages").send({
    firstName: "", email: "nope", phone: "call me", message: "x".repeat(2001),
  });
  assert.equal(res.status, 400);
  assert.ok(res.body.fields.firstName);
  assert.ok(res.body.fields.email);
  assert.ok(res.body.fields.phone);
  assert.ok(res.body.fields.message);
});

test("a message with the hidden bot field filled in is not saved", async () => {
  const res = await request(app).post("/api/messages").send({
    firstName: "Bot", email: botEmail, message: "Buy my stuff", website: "http://spam.example",
  });
  assert.equal(res.status, 201); // the bot is told it worked
  const { rows } = await pool.query("SELECT 1 FROM messages WHERE email = $1", [botEmail]);
  assert.equal(rows.length, 0);
});

test("only admins can read the messages, and they can mark and delete them", async () => {
  assert.equal((await request(app).get("/api/admin/messages")).status, 401);

  const registered = await admin.post("/api/auth/register").send({ email: adminEmail, name: "Admin", password });
  assert.equal(registered.status, 201);
  await pool.query("UPDATE users SET role = 'admin' WHERE email = $1", [adminEmail]);

  const list = await admin.get("/api/admin/messages?status=new");
  assert.equal(list.status, 200);
  const mine = list.body.find((m) => m.email === sender);
  assert.ok(mine);

  assert.equal((await admin.patch(`/api/admin/messages/${mine.id}`).send({ handled: "yes" })).status, 400);
  assert.equal((await admin.patch(`/api/admin/messages/${mine.id}`).send({ handled: true })).status, 200);

  const handled = await admin.get("/api/admin/messages?status=handled");
  assert.ok(handled.body.some((m) => m.id === mine.id));
  const stillNew = await admin.get("/api/admin/messages?status=new");
  assert.ok(!stillNew.body.some((m) => m.id === mine.id));

  assert.equal((await admin.delete(`/api/admin/messages/${mine.id}`)).status, 200);
  assert.equal((await admin.delete(`/api/admin/messages/${mine.id}`)).status, 404);
});