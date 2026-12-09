import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import TaskCard from "../components/TaskCard";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  closestCorners,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { DroppableListColumn } from "../context/DroppableListColumn";

export default function BoardPage() {
  const { projectId } = useParams();
  const { socket, user } = useAuth();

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

  const [activeDragTask, setActiveDragTask] = useState(null);
  const [listsBeforeDrag, setListsBeforeDrag] = useState(null);

  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);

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
      } catch (err) {
        console.log(err);

        setError(err.response?.data?.error || "Failed to load board");
      } finally {
        setLoading(false);
      }
    }

    loadBoard();
  }, [projectId]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      // Small distance prevents accidental drags when clicking a task to open details
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Find which list currently contains a given task ID
  function findListIdByTaskId(currentLists, taskId) {
    for (const list of currentLists) {
      if ((list.tasks || []).some((t) => String(t.id) === String(taskId))) {
        return list.id;
      }
    }
    return null;
  }

  // Extract a real list ID whether over.id is "list-12" or a task ID inside list 12
  function resolveTargetListId(currentLists, overId) {
    if (!overId) return null;
    const overStr = String(overId);
    if (overStr.startsWith("list-")) {
      const rawId = overStr.replace(/^list-/, "");
      const matchedList = currentLists.find((l) => String(l.id) === rawId);
      return matchedList ? matchedList.id : rawId;
    }
    return findListIdByTaskId(currentLists, overId);
  }

  function handleDragStart(event) {
    const { active } = event;
    const task = active.data.current?.task;
    if (task) {
      setActiveDragTask(task);
      setListsBeforeDrag(lists);
    }
  }

  function handleDragOver(event) {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id;
    const overId = over.id;
    if (String(activeId) === String(overId)) return;

    setLists((prev) => {
      const sourceListId = findListIdByTaskId(prev, activeId);
      const destListId = resolveTargetListId(prev, overId);

      if (!sourceListId || !destListId) return prev;

      const sourceList = prev.find(
        (l) => String(l.id) === String(sourceListId)
      );
      const destList = prev.find((l) => String(l.id) === String(destListId));
      if (!sourceList || !destList) return prev;

      const sourceTasks = sourceList.tasks || [];
      const destTasks = destList.tasks || [];
      const activeIndex = sourceTasks.findIndex(
        (t) => String(t.id) === String(activeId)
      );
      if (activeIndex === -1) return prev;

      // Moving within the same column
      if (String(sourceListId) === String(destListId)) {
        const overIndex = destTasks.findIndex(
          (t) => String(t.id) === String(overId)
        );
        if (overIndex === -1 || activeIndex === overIndex) return prev;

        const reordered = arrayMove(sourceTasks, activeIndex, overIndex);
        return prev.map((list) =>
          String(list.id) === String(sourceListId)
            ? { ...list, tasks: reordered }
            : list
        );
      }

      // Moving across different columns
      const movingTask = { ...sourceTasks[activeIndex], list_id: destListId };
      const nextSourceTasks = sourceTasks.filter(
        (t) => String(t.id) !== String(activeId)
      );

      const overIndex = destTasks.findIndex(
        (t) => String(t.id) === String(overId)
      );
      const insertAt = overIndex >= 0 ? overIndex : destTasks.length;

      const nextDestTasks = [
        ...destTasks.slice(0, insertAt),
        movingTask,
        ...destTasks.slice(insertAt),
      ];

      return prev.map((list) => {
        if (String(list.id) === String(sourceListId)) {
          return { ...list, tasks: nextSourceTasks };
        }
        if (String(list.id) === String(destListId)) {
          return { ...list, tasks: nextDestTasks };
        }
        return list;
      });
    });
  }

  async function handleDragEnd(event) {
    const { active, over } = event;
    const snapshot = listsBeforeDrag;

    setActiveDragTask(null);
    setListsBeforeDrag(null);

    if (!over) {
      if (snapshot) setLists(snapshot);
      return;
    }

    const finalListId =
      findListIdByTaskId(lists, active.id) ??
      resolveTargetListId(lists, over.id);
    if (!finalListId) return;

    const targetList = lists.find((l) => String(l.id) === String(finalListId));
    const newPosition = (targetList?.tasks || []).findIndex(
      (t) => String(t.id) === String(active.id)
    );

    try {
      await api.patch(`/tasks/${active.id}/move`, {
        targetListId: finalListId,
        // list_id: finalListId,
        newPosition: newPosition >= 0 ? newPosition : 0,
      });
    } catch (err) {
      if (snapshot) setLists(snapshot);
      setError(err.response?.data?.error || "Could not save task position");
    }
  }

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

    function handleCommentCreated(comment) {
      if (!comment || String(comment.task_id) !== String(selectedTask?.id))
        return;

      setComments((prev) =>
        prev.some((c) => String(c.id) === String(comment.id))
          ? prev
          : [...prev, comment]
      );
    }

    socket.on("list:created", handleListCreated);
    socket.on("list:deleted", handleListDeleted);
    socket.on("task:created", handleTaskCreated);
    socket.on("task:updated", handleTaskUpdated);
    socket.on("task:deleted", handleTaskDeleted);
    socket.on("comment:created", handleCommentCreated);

    return () => {
      socket.emit("leave_project", projectId);
      socket.off("connect", joinRoom);

      socket.off("list:created", handleListCreated);
      socket.off("list:deleted", handleListDeleted);
      socket.off("task:created", handleTaskCreated);
      socket.off("task:updated", handleTaskUpdated);
      socket.off("task:deleted", handleTaskDeleted);
      socket.off("comment:created", handleCommentCreated);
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

  // loads comment for each task
  useEffect(() => {
    if (!selectedTask?.id) {
      setComments([]);
      return;
    }

    let cancelled = false;

    async function fetchComments() {
      setLoadingComments(true);
      try {
        const res = await api.get(`/tasks/${selectedTask.id}/comments`);
        if (!cancelled) {
          setComments(
            Array.isArray(res.data?.comments) ? res.data.comments : []
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.error || "Could not load comments");
        }
      } finally {
        if (!cancelled) {
          setLoadingComments(false);
        }
      }
    }

    fetchComments();

    return () => {
      cancelled = true;
    };
  }, [selectedTask?.id]);

  // Create a new column/list inside the project
  async function handleCreateList(e) {
    e.preventDefault();
    if (!newListTitle.trim()) return;

    try {
      const res = await api.post(`/projects/${projectId}/lists`, {
        title: newListTitle.trim(),
      });
      const createdList = res.data?.list;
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

    const selectedAssigneeObjects = (members || [])
      .filter((m) => taskForm.assigneeIds.includes(String(m.id)))
      .map((m) => ({
        id: m.id,
        full_name: m.full_name,
        email: m.email,
      }));

    const taskPayload = {
      title: taskForm.title.trim(),
      description: taskForm.description,
      priority: taskForm.priority,
      dueDate: taskForm.dueDate || null,
    };

    try {
      // 1. Update core task fields
      const taskRes = await api.patch(`/tasks/${selectedTask.id}`, taskPayload);
      const updatedFromApi = taskRes.data?.task || taskRes.data || {};

      // 2. Update assignees via your dedicated assignees endpoint
      // Check your backend route/method (e.g., PUT or PATCH /tasks/:taskId/assignees)
      const assigneesRes = await api.put(
        `/tasks/${selectedTask.id}/assignees`,
        {
          assigneeIds: taskForm.assigneeIds,
        }
      );

      const assigneesFromApi =
        assigneesRes.data?.assignees ||
        assigneesRes.data?.task?.assignees ||
        selectedAssigneeObjects;

      const mergedTask = {
        ...selectedTask,
        ...updatedFromApi,
        title: updatedFromApi.title ?? taskPayload.title,
        description: updatedFromApi.description ?? taskPayload.description,
        priority: updatedFromApi.priority ?? taskPayload.priority,
        dueDate: updatedFromApi.dueDate ?? taskPayload.dueDate,
        assignees: Array.isArray(assigneesFromApi)
          ? assigneesFromApi
          : selectedAssigneeObjects,
      };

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

  async function handleAddComment(e) {
    e.preventDefault();
    if (!selectedTask?.id) return;
    const trimmed = commentText.trim();
    if (!trimmed) return;

    setSubmittingComment(true);
    try {
      const res = await api.post(`/tasks/${selectedTask.id}/comments`, {
        content: trimmed,
      });
      const created = res.data?.comment;
      if (created) {
        setComments((prev) =>
          prev.some((c) => String(c.id) === String(created.id))
            ? prev
            : [...prev, created]
        );
      }
      setCommentText("");
    } catch (err) {
      setError(err.response?.data?.error || "Could not post comment");
    } finally {
      setSubmittingComment(false);
    }
  }

  function isAdmin() {
    const user_id = user?.id;
    const result = members.find((m) => m.id == user_id);
    return result?.role === "admin";
  }

  function canDeleteTask(task) {
    if (!task) return false;
    if (isAdmin()) return true;
    const creatorId = task.creator_id;
    console.log(creatorId);

    if (
      creatorId !== undefined &&
      creatorId !== null &&
      user?.id !== undefined
    ) {
      return creatorId == user?.id;
    }
    return false;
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
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div
            style={{
              display: "flex",
              gap: 16,
              alignItems: "flex-start",
              overflowX: "auto",
            }}
          >
            {lists.map((list) => (
              <DroppableListColumn
                key={list.id}
                list={list}
                newTaskTitle={newTaskByList[list.id] || ""}
                onChangeNewTaskTitle={(listId, val) =>
                  setNewTaskByList((prev) => ({ ...prev, [listId]: val }))
                }
                onCreateTask={handleCreateTask}
                onSelectTask={setSelectedTask}
                onDeleteTask={handleDeleteTask}
                isAdmin={isAdmin}
                members={members}
                canDeleteTask={canDeleteTask}
              />
            ))}
          </div>

          <DragOverlay>
            {activeDragTask ? (
              <div style={{ opacity: 0.9 }}>
                <TaskCard
                  task={activeDragTask}
                  onSelectTask={() => {}}
                  onDeleteTask={() => {}}
                  isAdmin={isAdmin}
                  members={members}
                  canDeleteTask={canDeleteTask}
                />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>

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

          {isAdmin() && (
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
                    style={{
                      display: "block",
                      fontWeight: 600,
                      marginBottom: 4,
                    }}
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
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      padding: 8,
                    }}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label
                    style={{
                      display: "block",
                      fontWeight: 600,
                      marginBottom: 4,
                    }}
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
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      padding: 8,
                    }}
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
                      const checked =
                        taskForm.assigneeIds.includes(memberIdStr);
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
          )}

          <div
            style={{
              marginTop: 18,
              paddingTop: 14,
              borderTop: "1px solid #eaeef2",
            }}
          >
            <h4 style={{ margin: "0 0 10px 0" }}>Comments</h4>

            {loadingComments ? (
              <p style={{ color: "#57606a", fontSize: 14 }}>
                Loading comments...
              </p>
            ) : comments.length === 0 ? (
              <p style={{ color: "#57606a", fontSize: 14 }}>
                No comments yet. Start the conversation below.
              </p>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  marginBottom: 12,
                }}
              >
                {comments.map((c) => (
                  <div
                    key={c.id}
                    style={{
                      padding: 10,
                      borderRadius: 6,
                      background: "#f6f8fa",
                      border: "1px solid #d0d7de",
                    }}
                  >
                    <div
                      style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}
                    >
                      {c.full_name}
                    </div>
                    <div style={{ fontSize: 14, whiteSpace: "pre-wrap" }}>
                      {c.content}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={handleAddComment}
              style={{ display: "flex", gap: 8 }}
            >
              <input
                type="text"
                placeholder="Write a comment..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                style={{ flex: 1, padding: 8 }}
              />
              <button
                type="submit"
                disabled={submittingComment || !commentText.trim()}
              >
                {submittingComment ? "Posting..." : "Post"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
