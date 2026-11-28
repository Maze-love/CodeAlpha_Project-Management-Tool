import { pool, query } from "../../db/pool.js";
import { notifyUser } from "../services/notification.service.js";
import { emitToProject } from "../sockets/socket.js";

async function getProjectIdByListId(listId) {
  const res = await query("SELECT project_id FROM lists WHERE id = $1", [
    listId,
  ]);
  return res.rows[0]?.project_id || null;
}

async function getTaskWithProject(taskId) {
  const res = await query(
    `SELECT t.*, l.project_id
     FROM tasks t
     JOIN lists l ON l.id = t.list_id
     WHERE t.id = $1`,
    [taskId]
  );
  return res.rows[0] || null;
}

async function getTaskAssignees(taskId) {
  const res = await query(
    `SELECT u.id, u.full_name, u.email
     FROM task_assignees ta
     JOIN users u ON u.id = ta.user_id
     WHERE ta.task_id = $1`,
    [taskId]
  );
  return res.rows;
}

export async function createTask(req, res, next) {
  const client = await pool.connect();
  try {
    const { listId } = req.params;
    const { title, description, priority, dueDate, assigneeIds } = req.body;
    // finds the listId
    const listRes = await query(
      "SELECT id, project_id FROM lists WHERE id = $1",
      [listId]
    );
    if (listRes.rows.length === 0) {
      return res.status(404).json({ error: "List not found" });
    }
    const projectId = listRes.rows[0].project_id;

    // checks whether project and users belongs to project memeber
    const memberRes = await query(
      "SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2",
      [projectId, req.user.id]
    );
    if (memberRes.rows.length === 0) {
      return res.status(403).json({ error: "Access denied" });
    }

    await client.query("BEGIN");
    // finding position for the task
    const posRes = await client.query(
      "SELECT COALESCE(MAX(position), 0) + 1000 AS next_pos FROM tasks WHERE list_id = $1",
      [listId]
    );
    const position = Number(posRes.rows[0].next_pos);
    // task insertion
    const taskRes = await client.query(
      `INSERT INTO tasks (list_id, creator_id, title, description, priority, due_date, position)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        listId,
        req.user.id,
        title,
        description || null,
        priority,
        dueDate || null,
        position,
      ]
    );
    const task = taskRes.rows[0];

    // assignee insertion on the task
    for (const userId of assigneeIds) {
      await client.query(
        `INSERT INTO task_assignees (task_id, user_id)
         VALUES ($1, $2)
         ON CONFLICT DO NOTHING`,
        [task.id, userId]
      );
    }

    await client.query("COMMIT");

    const createdTask = { ...task, assigneeIds };
    emitToProject(projectId, "task:created", createdTask);
    return res.status(201).json({ task: createdTask });
  } catch (err) {
    await client.query("ROLLBACK");
    return next(err);
  } finally {
    client.release();
  }
}

export async function moveTask(req, res, next) {
  try {
    const { taskId } = req.params;
    const { targetListId, newPosition } = req.body;

    const taskRes = await query("SELECT id, list_id FROM tasks WHERE id = $1", [
      taskId,
    ]);
    if (taskRes.rows.length === 0) {
      return res.status(404).json({ error: "Task not found" });
    }

    const currentListRes = await query(
      "SELECT project_id FROM lists WHERE id = $1",
      [taskRes.rows[0].list_id]
    );
    const projectId = currentListRes.rows[0].project_id;

    const memberRes = await query(
      "SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2",
      [projectId, req.user.id]
    );
    if (memberRes.rows.length === 0) {
      return res.status(403).json({ error: "Access denied" });
    }

    const updatedRes = await query(
      `UPDATE tasks
       SET list_id = $1, position = $2
       WHERE id = $3
       RETURNING *`,
      [targetListId, newPosition, taskId]
    );

    const movedTask = updatedRes.rows[0];
    emitToProject(projectId, "task:moved", movedTask);
    return res.json({ task: movedTask });
  } catch (err) {
    return next(err);
  }
}

export async function getTaskById(req, res, next) {
  try {
    const { taskId } = req.params;
    const taskRow = await getTaskWithProject(taskId);
    if (!taskRow) {
      return res.status(404).json({ error: "Task not found" });
    }

    const memberRes = await query(
      "SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2",
      [taskRow.project_id, req.user.id]
    );
    if (memberRes.rows.length === 0) {
      return res.status(403).json({ error: "Access denied" });
    }

    const assignees = await getTaskAssignees(taskId);
    const { project_id, ...task } = taskRow;
    return res.json({ task: { ...task, assignees } });
  } catch (err) {
    return next(err);
  }
}

export async function updateTask(req, res, next) {
  try {
    const { taskId } = req.params;
    const taskRow = await getTaskWithProject(taskId);
    if (!taskRow) {
      return res.status(404).json({ error: "Task not found" });
    }

    const memberRes = await query(
      "SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2",
      [taskRow.project_id, req.user.id]
    );
    if (memberRes.rows.length === 0) {
      return res.status(403).json({ error: "Access denied" });
    }

    const { title, description, priority, dueDate, listId, position } =
      req.body;
    const nextTitle = title !== undefined ? title : taskRow.title;
    const nextDescription =
      description !== undefined ? description : taskRow.description;
    const nextPriority = priority !== undefined ? priority : taskRow.priority;
    const nextDueDate = dueDate !== undefined ? dueDate : taskRow.due_date;
    const nextListId = listId !== undefined ? listId : taskRow.list_id;
    const nextPosition = position !== undefined ? position : taskRow.position;

    const updatedRes = await query(
      `UPDATE tasks
       SET title = $1,
           description = $2,
           priority = $3,
           due_date = $4,
           list_id = $5,
           position = $6
       WHERE id = $7
       RETURNING *`,
      [
        nextTitle,
        nextDescription,
        nextPriority,
        nextDueDate,
        nextListId,
        nextPosition,
        taskId,
      ]
    );

    const assignees = await getTaskAssignees(taskId);
    const updatedTask = { ...updatedRes.rows[0], assignees };
    emitToProject(taskRow.project_id, "task:updated", updatedTask);
    return res.json({ task: updatedTask });
  } catch (err) {
    return next(err);
  }
}

export async function updateTaskAssignees(req, res, next) {
  const client = await pool.connect();
  try {
    const { taskId } = req.params;
    const { assigneeIds } = req.body;

    const taskRow = await getTaskWithProject(taskId);
    if (!taskRow) {
      return res.status(404).json({ error: "Task not found" });
    }
    // the one who updates task assignees must be project memeber?
    const memberRes = await query(
      "SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2",
      [taskRow.project_id, req.user.id]
    );
    if (memberRes.rows.length === 0) {
      return res.status(403).json({ error: "Access denied" });
    }

    const prevRes = await query(
      "SELECT user_id FROM task_assignees WHERE task_id = $1",
      [taskId]
    );
    const prevIds = new Set(prevRes.rows.map((r) => r.user_id));

    await client.query("BEGIN");
    await client.query("DELETE FROM task_assignees WHERE task_id = $1", [
      taskId,
    ]);

    for (const userId of assigneeIds) {
      await client.query(
        "INSERT INTO task_assignees (task_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        [taskId, userId]
      );
    }
    await client.query("COMMIT");

    for (const userId of assigneeIds) {
      if (!prevIds.has(userId)) {
        await notifyUser({
          recipientId: userId,
          actorId: req.user.id,
          taskId,
          type: "TASK_ASSIGNED",
        });
      }
    }

    const assignees = await getTaskAssignees(taskId);
    const { project_id, ...task } = taskRow;
    const updatedTask = { ...task, assignees };
    emitToProject(taskRow.project_id, "task:updated", updatedTask);
    return res.json({ task: updatedTask });
  } catch (err) {
    await client.query("ROLLBACK");
    return next(err);
  } finally {
    client.release();
  }
}

export async function deleteTask(req, res, next) {
  try {
    const { taskId } = req.params;
    const taskRow = await getTaskWithProject(taskId);
    if (!taskRow) {
      return res.status(404).json({ error: "Task not found" });
    }

    const memberRes = await query(
      "SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2",
      [taskRow.project_id, req.user.id]
    );
    if (memberRes.rows.length === 0) {
      return res.status(403).json({ error: "Access denied" });
    }

    await query("DELETE FROM tasks WHERE id = $1", [taskId]);
    emitToProject(taskRow.project_id, "task:deleted", {
      taskId,
      listId: taskRow.list_id,
    });
    return res.json({ message: "Task deleted", taskId });
  } catch (err) {
    return next(err);
  }
}
