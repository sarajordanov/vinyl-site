import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import pool from "./db.js";
import albumsRouter from "./routes/albums.js";
import ordersRouter from "./routes/orders.js";

const app = express();

app.use(helmet()); // safe default security headers
app.use(cors({ origin: "http://localhost:5173", exposedHeaders: ["X-Total-Count"] }));
app.use(express.json({ limit: "20kb" })); // refuse oversized request bodies

// At most 10 orders per address every 15 minutes, to stop abuse.
// (When we deploy behind a host's proxy, we will also set app.set("trust proxy", 1).)
const orderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test", // the tests send many orders
  message: { error: "Too many orders from this address. Please try again later." },
});
app.post("/api/orders", orderLimiter);

app.use("/api/albums", albumsRouter);
app.use("/api/orders", ordersRouter);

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