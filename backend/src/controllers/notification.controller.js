// src/controllers/notification.controller.js
import { query } from "../../db/pool.js";

export async function listNotifications(req, res, next) {
  try {
    const result = await query(
      `SELECT * FROM notifications
       WHERE recipient_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.user.id]
    );
    return res.json({ notifications: result.rows });
  } catch (err) {
    return next(err);
  }
}

export async function markAsRead(req, res, next) {
  try {
    const { id } = req.params;
    await query(
      "UPDATE notifications SET is_read = TRUE WHERE id = $1 AND recipient_id = $2",
      [id, req.user.id]
    );
    return res.json({ message: "Notification marked as read" });
  } catch (err) {
    return next(err);
  }
}
