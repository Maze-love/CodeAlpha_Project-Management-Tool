// src/controllers/list.controller.js
import { query } from "../../db/pool.js";
import { emitToProject } from "../sockets/socket.js";

export async function createList(req, res, next) {
  try {
    const { projectId } = req.params;
    const { title, position } = req.body;

    let finalPosition = position;
    if (finalPosition === undefined) {
      const posRes = await query(
        "SELECT COALESCE(MAX(position), 0) + 1000 AS next_pos FROM lists WHERE project_id = $1",
        [projectId]
      );
      finalPosition = Number(posRes.rows[0].next_pos);
    }

    const created = await query(
      `INSERT INTO lists (project_id, title, position)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [projectId, title, finalPosition]
    );

    const list = created.rows[0];
    emitToProject(projectId, "list:created", list);
    return res.status(201).json({ list });
  } catch (err) {
    return next(err);
  }
}

export async function getListById(req, res, next) {
  try {
    const { projectId, listId } = req.params;
    const found = await query(
      "SELECT * FROM lists WHERE id = $1 AND project_id = $2",
      [listId, projectId]
    );

    if (found.rows.length === 0) {
      return res.status(404).json({ error: "List not found" });
    }

    return res.json({ list: found.rows[0] });
  } catch (error) {
    return next(err);
  }
}
export async function updateList(req, res, next) {
  try {
    const { projectId, listId } = req.params;
    const { title, position } = req.body;

    const existing = await query(
      "SELECT * FROM lists WHERE id = $1 AND project_id = $2",
      [listId, projectId]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: "List not found" });
    }

    const current = existing.rows[0];
    const nextTitle = title !== undefined ? title : current.title;
    const nextPosition = position !== undefined ? position : current.position;

    const updated = await query(
      `UPDATE lists
       SET title = $1, position = $2
       WHERE id = $3 AND project_id = $4
       RETURNING *`,
      [nextTitle, nextPosition, listId, projectId]
    );

    const list = updated.rows[0];
    emitToProject(projectId, "list:updated", list);
    return res.json({ list });
  } catch (err) {
    return next(err);
  }
}

export async function deleteList(req, res, next) {
  try {
    const { projectId, listId } = req.params;
    const deleted = await query(
      "DELETE FROM lists WHERE id = $1 AND project_id = $2 RETURNING id",
      [listId, projectId]
    );

    if (deleted.rows.length === 0) {
      return res.status(404).json({ error: "List not found" });
    }
    emitToProject(projectId, "list:deleted", { listId });
    return res.json({ message: "List deleted", listId });
  } catch (err) {
    return next(err);
  }
}
