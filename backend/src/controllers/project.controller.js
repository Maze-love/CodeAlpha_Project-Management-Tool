import { pool, query } from "../../db/pool.js";

export async function listProjects(req, res, next) {
  try {
    const result = await query(
      `SELECT p.*, pm.role
       FROM projects p
       JOIN project_members pm ON pm.project_id = p.id
       WHERE pm.user_id = $1
       ORDER BY p.created_at DESC`,
      [req.user.id]
    );
    return res.json({ projects: result.rows });
  } catch (err) {
    return next(err);
  }
}

export async function createProject(req, res, next) {
  const client = await pool.connect();
  try {
    const { title, description } = req.body;
    await client.query("BEGIN");

    const projectRes = await client.query(
      `INSERT INTO projects (title, description, owner_id)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [title, description || null, req.user.id]
    );
    const project = projectRes.rows[0];

    await client.query(
      `INSERT INTO project_members (project_id, user_id, role)
       VALUES ($1, $2, 'admin')`,
      [project.id, req.user.id]
    );

    const defaultColumns = [
      { title: "To Do", position: 1000 },
      { title: "In Progress", position: 2000 },
      { title: "Done", position: 3000 },
    ];

    for (const col of defaultColumns) {
      await client.query(
        "INSERT INTO lists (project_id, title, position) VALUES ($1, $2, $3)",
        [project.id, col.title, col.position]
      );
    }

    await client.query("COMMIT");
    return res.status(201).json({ project });
  } catch (err) {
    await client.query("ROLLBACK");
    return next(err);
  } finally {
    client.release();
  }
}

export async function getProjectBoard(req, res, next) {
  try {
    const { projectId } = req.params;

    const projectRes = await query("SELECT * FROM projects WHERE id = $1", [
      projectId,
    ]);
    if (projectRes.rows.length === 0) {
      return res.status(404).json({ error: "Project not found" });
    }

    const listsRes = await query(
      "SELECT * FROM lists WHERE project_id = $1 ORDER BY position ASC",
      [projectId]
    );
    const lists = listsRes.rows;
    const listIds = lists.map((l) => l.id);

    let tasks = [];
    if (listIds.length > 0) {
      const tasksRes = await query(
        "SELECT * FROM tasks WHERE list_id = ANY($1) ORDER BY position ASC",
        [listIds]
      );
      tasks = tasksRes.rows.map((task) => ({ ...task, assignees: [] }));

      const taskIds = tasks.map((t) => t.id);
      if (taskIds.length > 0) {
        const assigneesRes = await query(
          `SELECT ta.task_id, u.id, u.full_name, u.email
           FROM task_assignees ta
           JOIN users u ON u.id = ta.user_id
           WHERE ta.task_id = ANY($1)`,
          [taskIds]
        );

        const taskMap = new Map(tasks.map((t) => [t.id, t]));
        for (const row of assigneesRes.rows) {
          const targetTask = taskMap.get(row.task_id);
          if (targetTask) {
            targetTask.assignees.push({
              id: row.id,
              full_name: row.full_name,
              email: row.email,
            });
          }
        }
      }
    }

    const membersRes = await query(
      `SELECT u.id, u.email, u.full_name, u.avatar_url, pm.role
       FROM project_members pm
       JOIN users u ON u.id = pm.user_id
       WHERE pm.project_id = $1`,
      [projectId]
    );

    return res.json({
      project: projectRes.rows[0],
      role: req.projectRole,
      lists,
      tasks,
      members: membersRes.rows,
    });
  } catch (err) {
    return next(err);
  }
}

export async function addMember(req, res, next) {
  try {
    const { projectId } = req.params;
    const email = req.body.email.toLowerCase();
    const { role } = req.body;

    const userRes = await query(
      "SELECT id, email, full_name FROM users WHERE email = $1",
      [email]
    );
    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: "User with this email not found" });
    }

    const user = userRes.rows[0];
    await query(
      `INSERT INTO project_members (project_id, user_id, role)
       VALUES ($1, $2, $3)
       ON CONFLICT (project_id, user_id) DO UPDATE SET role = EXCLUDED.role`,
      [projectId, user.id, role]
    );

    return res.status(201).json({ member: { ...user, role } });
  } catch (err) {
    return next(err);
  }
}

export async function getMember(req, res, next) {
  try {
    const { projectId } = req.params;
    // const memRes = await query(
    //   "SELECT * FROM project_members WHERE project_id= $1",
    //   [projectId]
    // );

    const memRes = await query(
      `SELECT u.full_name FROM users as u JOIN 
              project_members as pm 
              ON u.id =pm.user_id 
              WHERE pm.project_id= $1 `,
      [projectId]
    );
    const members = memRes.rows[0];
    return res.status(201).json({
      members: members,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteProject(req, res, next) {
  try {
    const { projectId } = req.params;
    await query("DELETE FROM projects WHERE id = $1", [projectId]);
    return res.json({ message: "Project deleted" });
  } catch (err) {
    return next(err);
  }
}
