import { Router } from "express";
import {
  listProjects,
  createProject,
  getProjectBoard,
  addMember,
  deleteProject,
  getMember,
} from "../controllers/project.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { requireProjectRole } from "../middleware/projectAccess.js";
import { validate } from "../middleware/validate.js";
import {
  createProjectSchema,
  addMemberSchema,
} from "../schemas/project.schema.js";

const router = Router();

router.use(requireAuth);

// routes for getting projects, board and members
router.get("/", listProjects);
router.post("/", validate(createProjectSchema), createProject);
router.get(
  "/:projectId/board",
  requireProjectRole(["admin", "member"]),
  getProjectBoard
);
router.post(
  "/:projectId/members",
  requireProjectRole(["admin"]),
  validate(addMemberSchema),
  addMember
);

router.get("/:projectId/members", requireProjectRole(["admin"]), getMember);
router.delete("/:projectId", requireProjectRole(["admin"]), deleteProject);

export default router;
