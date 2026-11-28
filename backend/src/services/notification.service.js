import { query } from "../../db/pool.js";
import { emitToUser } from "../sockets/socket.js";

export async function notifyUser({ recipientId, actorId, taskId, type }) {
  if (!recipientId || recipientId === actorId) {
    return null;
  }

  const res = await query(
    `INSERT INTO notifications (recipient_id, actor_id, task_id, type)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [recipientId, actorId, taskId, type]
  );

  const notification = res.rows[0];
  emitToUser(recipientId, "notification:new", notification);
  return notification;
}
