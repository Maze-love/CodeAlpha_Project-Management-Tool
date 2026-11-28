import { Router } from "express";
import {
  createTask,
  deleteTask,
  getTaskById,
  moveTask,
  updateTask,
  updateTaskAssignees,
} from "../controllers/task.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  createTaskSchema,
  moveTaskSchema,
  updateAssigneesSchema,
  updateListSchema,
  updateTaskSchema,
} from "../schemas/task.schema.js";
import { requireProjectRole } from "../middleware/projectAccess.js";

const router = Router();

router.use(requireAuth);

router.post("/lists/:listId/tasks", validate(createTaskSchema), createTask);
router.get("/tasks/:taskId", getTaskById);
router.patch("/tasks/:taskId", validate(updateTaskSchema), updateTask);
router.put(
  "/tasks/:taskId/assignees",
  validate(updateAssigneesSchema),
  updateTaskAssignees
);
router.patch("/tasks/:taskId/move", validate(moveTaskSchema), moveTask);
router.delete("/tasks/:taskId", deleteTask);

export default router;
