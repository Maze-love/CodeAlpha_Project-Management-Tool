import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import env from "../config/env.js";
import { query } from "../../db/pool.js";

let io = null;

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error("Missing socket token"));
    }

    try {
      const decoded = jwt.verify(token, env.JWT_SECRET);
      socket.userId = decoded.userId;
      return next();
    } catch {
      return next(new Error("Invalid socket token"));
    }
  });

  io.on("connection", (socket) => {
    socket.join(`user:${socket.userId}`);

    socket.on("join_project", async (projectId) => {
      const res = await query(
        "SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2",
        [projectId, socket.userId]
      );
      if (res.rows.length > 0) {
        socket.join(`project:${projectId}`);
      }
    });

    socket.on("leave_project", (projectId) => {
      socket.leave(`project:${projectId}`);
    });
  });

  return io;
}

export function emitToProject(projectId, eventName, payload) {
  if (io) {
    io.to(`project:${projectId}`).emit(eventName, payload);
  }
}

export function emitToUser(userId, eventName, payload) {
  if (io) {
    io.to(`user:${userId}`).emit(eventName, payload);
  }
}
