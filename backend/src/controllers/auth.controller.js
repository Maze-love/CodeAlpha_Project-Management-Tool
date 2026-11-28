import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { query } from "../../db/pool.js";
import env from "../config/env.js";

function createToken(user) {
  return jwt.sign({ userId: user.id, email: user.email }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

export async function register(req, res, next) {
  try {
    const email = req.body.email.toLowerCase();
    const { password, fullName } = req.body;

    const existing = await query("SELECT id FROM users WHERE email = $1", [
      email,
    ]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: "Email is already registered" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await query(
      `INSERT INTO users (email, password_hash, full_name)
       VALUES ($1, $2, $3)
       RETURNING id, email, full_name, avatar_url, created_at`,
      [email, passwordHash, fullName]
    );

    const user = created.rows[0];
    const token = createToken(user);
    return res.status(201).json({ user, token });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const email = req.body.email.toLowerCase();
    const { password } = req.body;

    const found = await query("SELECT * FROM users WHERE email = $1", [email]);
    const user = found.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const token = createToken(user);
    return res.json({
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        avatar_url: user.avatar_url,
      },
      token,
    });
  } catch (err) {
    return next(err);
  }
}

export async function me(req, res, next) {
  try {
    const found = await query(
      "SELECT id, email, full_name, avatar_url, created_at FROM users WHERE id = $1",
      [req.user.id]
    );
    return res.json({ user: found.rows[0] });
  } catch (err) {
    return next(err);
  }
}
