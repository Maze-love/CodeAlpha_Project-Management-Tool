import { Router } from "express";
import {
  createList,
  deleteList,
  getListById,
  updateList,
} from "../controllers/list.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { requireProjectRole } from "../middleware/projectAccess.js";
import { validate } from "../middleware/validate.js";
import { createListSchema, updateListSchema } from "../schemas/task.schema.js";

const router = Router({ mergeParams: true });

router.use(requireAuth, requireProjectRole(["admin", "member"]));

// routes for getting lists of board
router.post("/", validate(createListSchema), createList);
router.get("/:listId", getListById);
router.patch("/:listId", validate(updateListSchema), updateList);
router.delete("/:listId", deleteList);

export default router;
