import { query } from "../../db/pool.js";
import { emitToProject } from "../sockets/socket.js";
import { notifyUser } from "../services/notification.service.js";

async function getCommentContext(commentId) {
  const res = await query(
    `SELECT c.*, t.list_id, l.project_id
     FROM comments c
     JOIN tasks t ON t.id = c.task_id
     JOIN lists l ON l.id = t.list_id
     WHERE c.id = $1`,
    [commentId]
  );
  return res.rows[0] || null;
}

async function getMemberRole(projectId, userId) {
  const res = await query(
    "SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2",
    [projectId, userId]
  );
  return res.rows[0]?.role || null;
}

export async function listComments(req, res, next) {
  try {
    const { taskId } = req.params;
    const result = await query(
      `SELECT c.*, u.full_name, u.email, u.avatar_url
       FROM comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.task_id = $1
       ORDER BY c.created_at ASC`,
      [taskId]
    );
    return res.json({ comments: result.rows });
  } catch (err) {
    return next(err);
  }
}

export async function addComment(req, res, next) {
  try {
    const { taskId } = req.params;
    const { content } = req.body;

    const taskRes = await query(
      "SELECT id, list_id, creator_id FROM tasks WHERE id = $1",
      [taskId]
    );
    if (taskRes.rows.length === 0) {
      return res.status(404).json({ error: "Task not found" });
    }
    const task = taskRes.rows[0];

    const listRes = await query("SELECT project_id FROM lists WHERE id = $1", [
      task.list_id,
    ]);
    const projectId = listRes.rows[0].project_id;

    const role = await getMemberRole(projectId, req.user.id);
    if (!role) {
      return res.status(403).json({ error: "Access denied" });
    }

    const commentRes = await query(
      `INSERT INTO comments (task_id, user_id, content)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [taskId, req.user.id, content]
    );

    const authorRes = await query(
      "SELECT full_name, email, avatar_url FROM users WHERE id = $1",
      [req.user.id]
    );

    const comment = { ...commentRes.rows[0], ...authorRes.rows[0] };

    await notifyUser({
      recipientId: task.creator_id,
      actorId: req.user.id,
      taskId,
      type: "NEW_COMMENT",
    });

    emitToProject(projectId, "comment:added", comment);
    return res.status(201).json({ comment });
  } catch (err) {
    return next(err);
  }
}

export async function updateComment(req, res, next) {
  try {
    const { commentId } = req.params;
    const { content } = req.body;

    const commentRow = await getCommentContext(commentId);
    if (!commentRow) {
      return res.status(404).json({ error: "Comment not found" });
    }

    const role = await getMemberRole(commentRow.project_id, req.user.id);
    if (!role) {
      return res.status(403).json({ error: "Access denied" });
    }

    const isAuthor = commentRow.user_id === req.user.id;
    const isAdmin = role === "admin";
    if (!isAuthor && !isAdmin) {
      return res
        .status(403)
        .json({ error: "You can only edit your own comment" });
    }

    const updatedRes = await query(
      `UPDATE comments
       SET content = $1
       WHERE id = $2
       RETURNING *`,
      [content, commentId]
    );

    const authorRes = await query(
      "SELECT full_name, email, avatar_url FROM users WHERE id = $1",
      [commentRow.user_id]
    );

    const updatedComment = { ...updatedRes.rows[0], ...authorRes.rows[0] };
    emitToProject(commentRow.project_id, "comment:updated", updatedComment);
    return res.json({ comment: updatedComment });
  } catch (err) {
    return next(err);
  }
}

export async function deleteComment(req, res, next) {
  try {
    const { commentId } = req.params;

    const commentRow = await getCommentContext(commentId);
    if (!commentRow) {
      return res.status(404).json({ error: "Comment not found" });
    }

    const role = await getMemberRole(commentRow.project_id, req.user.id);
    if (!role) {
      return res.status(403).json({ error: "Access denied" });
    }

    const isAuthor = commentRow.user_id === req.user.id;
    const isAdmin = role === "admin";
    if (!isAuthor && !isAdmin) {
      return res.status(403).json({
        error: "Only the author or a project admin can delete this comment",
      });
    }

    await query("DELETE FROM comments WHERE id = $1", [commentId]);
    emitToProject(commentRow.project_id, "comment:deleted", {
      commentId,
      taskId: commentRow.task_id,
    });
    return res.json({ message: "Comment deleted", commentId });
  } catch (err) {
    return next(err);
  }
}
