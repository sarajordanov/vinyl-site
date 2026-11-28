import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pool from "./db.js";

// Run every .sql file in the db folder, in name order
const dir = fileURLToPath(new URL("../db/", import.meta.url));
const files = fs.readdirSync(dir).filter((file) => file.endsWith(".sql")).sort();

try {
  for (const file of files) {
    await pool.query(fs.readFileSync(path.join(dir, file), "utf8"));
    console.log(`Applied ${file}`);
  }
  console.log("Migration done: tables are ready.");
} catch (error) {
  console.error("Migration failed:", error);
} finally {
  await pool.end();
}