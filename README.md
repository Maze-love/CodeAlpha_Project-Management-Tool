# Collaborative Project Management Board

A full-stack project management web application built with React, Node.js, Express, PostgreSQL, Socket.io, and Tailwind CSS. It supports multi-user project collaboration, drag-and-drop task boards, task details with real-time comments, role-based permissions, and live toast notifications.

---

## Features

- Authentication & Session Flow: User registration and sign-in pages (RegisterPage, LoginPage) with dashboard navigation and logout.
- **Projects Dashboard (DashboardPage):** Create new projects, view projects you belong to, open project boards, and invite teammates by email with a role (member or admin).
- **Interactive Kanban Board (BoardPage & DroppableListColumn):**
  - Create lists/columns and add tasks within lists.
  - Drag and drop tasks across lists or reorder tasks within a column using @dnd-kit, with optimistic updates and rollback if saving fails.
  - Role-aware permissions (isAdmin and canDeleteTask) for editing and deleting tasks.
- **Task Details & Comments (TaskDetailsPanel & UpdateTaskForm):**
  - Inspect task metadata (description, priority, due date, creator, and assignees).
  - Edit task title, description, priority, due date, and assignees (UpdateTaskForm).
  - Load and post task comments with real-timeReal-Time Collaboration & Live Toasts:ve Toasts:\*\*
  - Joins project Socket.io rooms (join_project / leave_project) to sync list, task, and comment changes in real time.
  - Displays auto-dismissing (and manually dismissible) live toast notifications in BoardPage for teammate task creations and comments while filtering out self-actions.

---

## TechStack:

# Frontend:

- React,
- React Router,
- @dnd-kit/core & @dnd-kit/sortable,
- Axios, Socket.io Client,
- Tailwind CSS (@tailwindcss/vite and @import "tailwindcss").

# Backend:

- Node.js,
- Express,
- Socket.io,
- PostgreSQL.

---

## Project Structure (Frontend)

```text

├── client/ # React + Vite + Tailwind frontend
│ └── src/
│ ├── api/
│ │ └── axios.js # Configured Axios client
│ ├── components/
│ │ ├── SortableTaskItem.jsx
│ │ ├── TaskCard.jsx
│ │ ├── TaskDetailsPanel.jsx
│ │ └── UpdateTaskForm.jsx
│ ├── context/
│ │ ├── AuthContext.jsx
│ │ └── DroppableListColumn.jsx
│ ├── pages/
│ │ ├── BoardPage.jsx
│ │ ├── DashboardPage.jsx
│ │ ├── LoginPage.jsx
│ │ └── RegisterPage.jsx
│ └── index.css # Tailwind CSS entry (@import "tailwindcss")
│
└── server/ # Node.js + Express + Socket.io backend
├── controllers/ # Route handlers (projects, lists, tasks, comments)
├── db/ # PostgreSQL pool & schema
├── services/ # Notification and domain services
└── sockets/ # Socket.io room & event emitters
```
