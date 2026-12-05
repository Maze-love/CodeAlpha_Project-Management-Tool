import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import TaskCard from "../components/TaskCard";

export default function BoardPage() {
  const { projectId } = useParams();
  const { socket } = useAuth();

  const [project, setProject] = useState(null);
  const [lists, setLists] = useState([]);
  const [members, setMembers] = useState([]);
  const [newListTitle, setNewListTitle] = useState("");
  const [newTaskByList, setNewTaskByList] = useState({}); // Track input text per listId
  const [selectedTask, setSelectedTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // Form state for editing the currently selected task
  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    priority: "medium",
    dueDate: "",
    assigneeIds: [],
  });
  const [savingTask, setSavingTask] = useState(false);

  // Load project details, lists, tasks, and project members
  useEffect(() => {
    async function loadBoard() {
      setLoading(true);
      setError("");
      try {
        const boardRes = await api.get(`/projects/${projectId}/board`);
        const rawLists = boardRes.data.lists || [];
        const flatLists = boardRes.data.tasks || [];

        const tasksByListId = new Map();
        for (const task of flatLists) {
          const key = String(task.list_id);
          if (!tasksByListId.has(key)) {
            tasksByListId.set(key, []);
          }
          tasksByListId.get(key).push(task);
        }

        const hydratedLists = rawLists.map((list) => ({
          ...list,
          tasks: tasksByListId.get(String(list.id)) || [],
        }));

        setProject(boardRes.data.project);
        setLists(hydratedLists || []);
        setMembers(boardRes.data.members || []);

        console.log(hydratedLists);
      } catch (err) {
        console.log(err);

        setError(err.response?.data?.error || "Failed to load board");
      } finally {
        setLoading(false);
      }
    }

    loadBoard();
  }, [projectId]);

  // Join project Socket.io room and listen for real-time board updates
  useEffect(() => {
    if (!socket || !projectId) return;
    const joinRoom = () => {
      socket.emit("join_project", projectId);
    };
    if (socket.connected) {
      joinRoom();
    }
    socket.on("connect", joinRoom);

    // socket.emit("join_project", projectId);

    function handleListCreated(list) {
      setLists((prev) =>
        prev.some((l) => l.id === list.id)
          ? prev
          : [...prev, { ...list, tasks: [] }]
      );
    }

    function handleListDeleted({ listId }) {
      setLists((prev) => prev.filter((l) => l.id !== listId));
    }

    function handleTaskCreated(task) {
      setLists((prev) =>
        prev.map((list) => {
          if (list.id !== task.list_id) return list;
          const exists = (list.tasks || []).some((t) => t.id === task.id);
          return exists
            ? list
            : { ...list, tasks: [...(list.tasks || []), task] };
        })
      );
    }

    function handleTaskUpdated(updatedTask) {
      setLists((prev) =>
        prev.map((list) => ({
          ...list,
          tasks: (list.tasks || []).map((t) =>
            t.id === updatedTask.id ? { ...t, ...updatedTask } : t
          ),
        }))
      );
    }

    function handleTaskDeleted({ taskId, listId }) {
      setLists((prev) =>
        prev.map((list) =>
          list.id === listId
            ? {
                ...list,
                tasks: (list.tasks || []).filter((t) => t.id !== taskId),
              }
            : list
        )
      );
      if (selectedTask?.id === taskId) setSelectedTask(null);
    }

    socket.on("list:created", handleListCreated);
    socket.on("list:deleted", handleListDeleted);
    socket.on("task:created", handleTaskCreated);
    socket.on("task:updated", handleTaskUpdated);
    socket.on("task:deleted", handleTaskDeleted);

    return () => {
      socket.emit("leave_project", projectId);
      socket.off("connect", joinRoom);

      socket.off("list:created", handleListCreated);
      socket.off("list:deleted", handleListDeleted);
      socket.off("task:created", handleTaskCreated);
      socket.off("task:updated", handleTaskUpdated);
      socket.off("task:deleted", handleTaskDeleted);
    };
  }, [socket, projectId, selectedTask?.id]);

  // Sync the edit form whenever selectedTask changes
  useEffect(() => {
    if (!selectedTask) return;

    // Format ISO / timestamp date to YYYY-MM-DD for <input type="date" />
    const rawDate = selectedTask.due_date ? selectedTask.dueDate : "";
    const formattedDate = rawDate ? String(rawDate).slice(0, 10) : "";

    // Support assignees as objects [{ id, ... }] or plain IDs
    const existingAssigneeIds = Array.isArray(selectedTask.assignees)
      ? selectedTask.assignees.map((a) =>
          String(typeof a === "object" ? a.id : a)
        )
      : Array.isArray(selectedTask.assignee_ids)
      ? selectedTask.assignee_ids.map(String)
      : Array.isArray(selectedTask.assigneeIds)
      ? selectedTask.assigneeIds.map(String)
      : [];

    setTaskForm({
      title: selectedTask.title || "",
      description: selectedTask.description || "",
      priority: selectedTask.priority || "medium",
      dueDate: formattedDate,
      assigneeIds: existingAssigneeIds,
    });
  }, [selectedTask]);
  // Create a new column/list inside the project
  async function handleCreateList(e) {
    e.preventDefault();
    if (!newListTitle.trim()) return;

    try {
      const res = await api.post(`/projects/${projectId}/lists`, {
        title: newListTitle.trim(),
      });
      const createdList = res.data?.list;
      console.log(createdList);
      // if (createdList?.id) {
      //   handleListCreated(createdList);
      // }
      setNewListTitle("");
    } catch (err) {
      console.log(err);

      setError(err.response?.data?.error || "Could not create list");
    }
  }

  // Create a new task inside a specific list
  async function handleCreateTask(e, listId) {
    e.preventDefault();
    const title = (newTaskByList[listId] || "").trim();
    if (!title) return;
    try {
      await api.post(`/lists/${listId}/tasks`, {
        title,
        priority: "medium",
        assigneeIds: [],
      });
      setNewTaskByList((prev) => ({ ...prev, [listId]: "" }));
    } catch (err) {
      setError(err.response?.data?.error || "Could not create task");
    }
  }

  // Delete a task card
  async function handleDeleteTask(taskId) {
    try {
      await api.delete(`/tasks/${taskId}`);
    } catch (err) {
      setError(err.response?.data?.error || "Could not delete task");
    }
  }
  // Toggle a member ID inside taskForm.assigneeIds
  function handleToggleAssignee(memberId) {
    const idStr = String(memberId);
    setTaskForm((prev) => {
      const exists = prev.assigneeIds.includes(idStr);
      return {
        ...prev,
        assigneeIds: exists
          ? prev.assigneeIds.filter((id) => id !== idStr)
          : [...prev.assigneeIds, idStr],
      };
    });
  }

  // Save edits to title, description, priority, dueDate, and assignees
  async function handleUpdateTask(e) {
    e.preventDefault();
    if (!selectedTask?.id) return;
    if (!taskForm.title.trim()) {
      setError("Task title cannot be empty");
      return;
    }

    setSavingTask(true);
    setError("");

    // Build full assignee objects from members so UI updates immediately
    const selectedAssigneeObjects = (members || [])
      .filter((m) => taskForm.assigneeIds.includes(String(m.id)))
      .map((m) => ({
        id: m.id,
        full_name: m.full_name,
        email: m.email,
      }));

    const payload = {
      title: taskForm.title.trim(),
      description: taskForm.description,
      priority: taskForm.priority,
      due_date: taskForm.dueDate || null,
      dueDate: taskForm.dueDate || null,
      assigneeIds: taskForm.assigneeIds,
      assignee_ids: taskForm.assigneeIds,
    };

    try {
      const res = await api.patch(`/tasks/${selectedTask.id}`, payload);
      const updatedFromApi = res.data?.task || res.data || {};

      const mergedTask = {
        ...selectedTask,
        ...updatedFromApi,
        title: updatedFromApi.title ?? payload.title,
        description: updatedFromApi.description ?? payload.description,
        priority: updatedFromApi.priority ?? payload.priority,
        due_date: updatedFromApi.due_date ?? payload.due_date,
        assignees: Array.isArray(updatedFromApi.assignees)
          ? updatedFromApi.assignees
          : selectedAssigneeObjects,
      };

      // Update the task inside its list column immediately
      setLists((prev) =>
        prev.map((list) => ({
          ...list,
          tasks: (list.tasks || []).map((t) =>
            String(t.id) === String(mergedTask.id) ? { ...t, ...mergedTask } : t
          ),
        }))
      );

      setSelectedTask(mergedTask);
    } catch (err) {
      setError(err.response?.data?.error || "Could not update task");
    } finally {
      setSavingTask(false);
    }
  }
  if (loading) return <p style={{ padding: 24 }}>Loading board...</p>;
  if (error) return <p style={{ padding: 24, color: "red" }}>{error}</p>;

  return (
    <div style={{ padding: 24 }}>
      {/* Board header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 20,
        }}
      >
        <div>
          <Link to="/dashboard">← Back to Dashboard</Link>
          <h2 style={{ margin: "6px 0 0" }}>{project?.title}</h2>
          <small>
            Members: {members.map((m) => m.full_name).join(", ") || "None"}
          </small>
        </div>

        {/* Add new list form */}
        <form onSubmit={handleCreateList}>
          <input
            type="text"
            placeholder="New list title..."
            value={newListTitle}
            onChange={(e) => setNewListTitle(e.target.value)}
            style={{ marginRight: 8 }}
          />
          <button type="submit">+ Add List</button>
        </form>
      </div>

      {/* Horizontal lists container */}
      <div
        style={{
          display: "flex",
          gap: 16,
          alignItems: "flex-start",
          overflowX: "auto",
        }}
      >
        {lists.map((list) => (
          <div
            key={list.id}
            style={{
              minWidth: 280,
              background: "#f4f5f7",
              borderRadius: 8,
              padding: 12,
            }}
          >
            <h4 style={{ marginTop: 0 }}>{list.title}</h4>

            {/* Render tasks in this list */}
            {(list.tasks || []).map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                onSelectTask={setSelectedTask}
                onDeleteTask={handleDeleteTask}
              />
            ))}

            {/* Quick add task form per list */}
            <form
              onSubmit={(e) => handleCreateTask(e, list.id)}
              style={{ marginTop: 8 }}
            >
              <input
                type="text"
                placeholder="New task title..."
                value={newTaskByList[list.id] || ""}
                onChange={(e) =>
                  setNewTaskByList((prev) => ({
                    ...prev,
                    [list.id]: e.target.value,
                  }))
                }
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  marginBottom: 6,
                }}
              />
              <button type="submit" style={{ width: "100%" }}>
                + Add Task
              </button>
            </form>
          </div>
        ))}
      </div>

      {/* Simple selected task drawer/panel */}
      {/* {selectedTask && (
        <div
          style={{
            marginTop: 24,
            padding: 16,
            border: "1px solid #aaa",
            borderRadius: 8,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <h4>Task Details: {selectedTask.title}</h4>
            <button onClick={() => setSelectedTask(null)}>Close</button>
          </div>
          <p>{selectedTask.description || "No description."}</p>
        </div>
      )} */}

      {selectedTask && (
        <div
          style={{
            marginTop: 20,
            padding: 16,
            border: "1px solid #d0d7de",
            borderRadius: 8,
            background: "#ffffff",
            maxWidth: 640,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
            }}
          >
            <h3 style={{ margin: 0 }}>Edit Task</h3>
            <button type="button" onClick={() => setSelectedTask(null)}>
              Close
            </button>
          </div>

          <form onSubmit={handleUpdateTask}>
            {/* Title */}
            <div style={{ marginBottom: 12 }}>
              <label
                style={{ display: "block", fontWeight: 600, marginBottom: 4 }}
              >
                Title
              </label>
              <input
                type="text"
                value={taskForm.title}
                onChange={(e) =>
                  setTaskForm((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="Task title..."
                style={{ width: "100%", boxSizing: "border-box", padding: 8 }}
              />
            </div>

            {/* Description */}
            <div style={{ marginBottom: 12 }}>
              <label
                style={{ display: "block", fontWeight: 600, marginBottom: 4 }}
              >
                Description
              </label>
              <textarea
                rows={4}
                value={taskForm.description}
                onChange={(e) =>
                  setTaskForm((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
                placeholder="Add or update task description..."
                style={{ width: "100%", boxSizing: "border-box", padding: 8 }}
              />
            </div>

            {/* Priority & Due Date row */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
                marginBottom: 12,
              }}
            >
              <div>
                <label
                  style={{ display: "block", fontWeight: 600, marginBottom: 4 }}
                >
                  Priority
                </label>
                <select
                  value={taskForm.priority}
                  onChange={(e) =>
                    setTaskForm((prev) => ({
                      ...prev,
                      priority: e.target.value,
                    }))
                  }
                  style={{ width: "100%", boxSizing: "border-box", padding: 8 }}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>

              <div>
                <label
                  style={{ display: "block", fontWeight: 600, marginBottom: 4 }}
                >
                  Due Date
                </label>
                <input
                  type="date"
                  value={taskForm.dueDate}
                  onChange={(e) =>
                    setTaskForm((prev) => ({
                      ...prev,
                      dueDate: e.target.value,
                    }))
                  }
                  style={{ width: "100%", boxSizing: "border-box", padding: 8 }}
                />
              </div>
            </div>

            {/* Assignees */}
            <div style={{ marginBottom: 14 }}>
              <label
                style={{ display: "block", fontWeight: 600, marginBottom: 6 }}
              >
                Assignees
              </label>
              {(members || []).length === 0 ? (
                <p style={{ margin: 0, color: "#666", fontSize: 14 }}>
                  No project members available.
                </p>
              ) : (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                  {members.map((member) => {
                    const memberIdStr = String(member.id);
                    const checked = taskForm.assigneeIds.includes(memberIdStr);
                    return (
                      <label
                        key={member.id}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "4px 8px",
                          border: "1px solid #e2e8f0",
                          borderRadius: 6,
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleAssignee(member.id)}
                        />
                        <span>
                          {member.full_name ||
                            member.email ||
                            User`${member.id}`}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Submit & Cancel */}
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" disabled={savingTask}>
                {savingTask ? "Saving..." : "Save Changes"}
              </button>
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                disabled={savingTask}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
