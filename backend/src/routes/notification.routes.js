// src/routes/notification.routes.js
import { Router } from "express";
import {
  listNotifications,
  markAsRead,
} from "../controllers/notification.controller.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.use(requireAuth);
router.get("/", listNotifications);
router.patch("/:id/read", markAsRead);

export default router;
