import pg from "pg";
import env from "../src/config/env.js";

const { Pool } = pg;

const pool = new Pool({
  host: env.DATABASE_HOST,
  port: Number(env.DATABASE_PORT),
  user: env.DATABASE_USERNAME,
  password: env.DATABASE_PASSWORD,
  database: env.DATABASE_NAME,
});

pool.on("error", (err) => {
  console.error("Database pool error:", err);
  process.exit(1);
});

export function query(text, params = []) {
  return pool.query(text, params);
}

export { pool };
