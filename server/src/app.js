import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import pool from "./db.js";
import albumsRouter from "./routes/albums.js";
import ordersRouter from "./routes/orders.js";
import authRouter from "./routes/auth.js";
import accountRouter from "./routes/account.js";
import favoritesRouter from "./routes/favorites.js";
import messagesRouter from "./routes/messages.js";
import adminRouter from "./routes/admin.js";

const app = express();

app.use(helmet()); // safe default security headers
app.use(cors({ origin: "http://localhost:5173", credentials: true, exposedHeaders: ["X-Total-Count"] }));
app.use(express.json({ limit: "20kb" })); // refuse oversized request bodies
app.use(cookieParser());

const skipInTests = () => process.env.NODE_ENV === "test"; // the tests send many requests

// At most 10 orders per address every 15 minutes
const orderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: skipInTests,
  message: { error: "Too many orders from this address. Please try again later." },
});

// At most 20 login, register or password attempts per address every 15 minutes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: skipInTests,
  message: { error: "Too many attempts. Please try again later." },
});

// At most 5 contact messages per address every hour
const messageLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: skipInTests,
  message: { error: "You have sent several messages already. Please try again later." },
});

// (When we deploy behind a host's proxy, we will also set app.set("trust proxy", 1).)
app.post("/api/orders", orderLimiter);
app.post("/api/auth/login", authLimiter);
app.post("/api/auth/register", authLimiter);
app.put("/api/account/password", authLimiter);
app.post("/api/messages", messageLimiter);

app.use("/api/albums", albumsRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/auth", authRouter);
app.use("/api/account", accountRouter);
app.use("/api/favorites", favoritesRouter);
app.use("/api/messages", messagesRouter);
app.use("/api/admin", adminRouter);

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// Asks the database for the current time, to prove the connection works
app.get("/api/db-test", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW() AS time");
    res.json({ database: "connected", time: result.rows[0].time });
  } catch (error) {
    console.error(error);
    res.status(500).json({ database: "error" });
  }
});

export default app;