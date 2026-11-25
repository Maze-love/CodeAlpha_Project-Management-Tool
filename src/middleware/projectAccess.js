import { query } from "../../db/pool.js";

export function requireProjectRole(allowedRoles = ["admin", "member"]) {
  return async (req, res, next) => {
    const projectId = req.params.projectId || req.projectId;
    if (!projectId) {
      return res.status(400).json({ error: "Project ID is required" });
    }

    try {
      const result = await query(
        "SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2",
        [projectId, req.user.id]
      );

      if (result.rows.length === 0) {
        return res
          .status(403)
          .json({ error: "You are not a member of this project" });
      }

      const role = result.rows[0].role;
      if (!allowedRoles.includes(role)) {
        return res
          .status(403)
          .json({ error: "Only project admins can do this" });
      }

      req.projectRole = role;
      req.projectId = projectId;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
