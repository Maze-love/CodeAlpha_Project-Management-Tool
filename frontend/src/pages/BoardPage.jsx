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
import TaskDetailsPanel from "../components/TaskDetailsPanel";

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

  const [activeDragTask, setActiveDragTask] = useState(null);
  const [listsBeforeDrag, setListsBeforeDrag] = useState(null);
  const [toasts, setToasts] = useState([]);

  function pushToast(message) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message }]);

    setTimeout(() => {
      // setToasts((prev) => prev.filter((t) => t.id !== id));
      dismissToast(id);
    }, 4000);
  }

  function dismissToast(id) {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }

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

      const isOwnTask =
        user?.id !== undefined &&
        task?.creator_id !== undefined &&
        String(task.creator_id) === String(user.id);

      if (!isOwnTask && task?.title) {
        const creator =
          task.creator_name ||
          members.find((m) => String(m.id) === String(task.creator_id))
            ?.full_name ||
          "A teammate";
        pushToast(`${creator} added task "${task.title}"`);
      }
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
      if (!comment) return;

      const isOwnAction =
        user?.id !== undefined &&
        comment.user_id !== undefined &&
        String(comment.user_id) === String(user.id);

      if (!isOwnAction) {
        const author = comment.full_name || "A teammate";
        pushToast(`${author} commented on a task`);
      }
    }

    socket.on("comment:added", handleCommentCreated);

    socket.on("list:created", handleListCreated);
    socket.on("list:deleted", handleListDeleted);
    socket.on("task:created", handleTaskCreated);
    socket.on("task:deleted", handleTaskDeleted);

    return () => {
      socket.emit("leave_project", projectId);
      socket.off("connect", joinRoom);

      socket.off("list:created", handleListCreated);
      socket.off("list:deleted", handleListDeleted);
      socket.off("task:created", handleTaskCreated);
      socket.off("task:deleted", handleTaskDeleted);
      socket.off("comment:added", handleCommentCreated);
    };
  }, [socket, projectId, selectedTask?.id]);

  // Create a new column/list inside the project
  async function handleCreateList(e) {
    e.preventDefault();
    if (!newListTitle.trim()) return;

    try {
      const res = await api.post(`/projects/${projectId}/lists`, {
        title: newListTitle.trim(),
      });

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

  function handleTaskUpdated(updatedTask) {
    setLists((prev) =>
      prev.map((list) => ({
        ...list,
        tasks: (list.tasks || []).map((t) =>
          t.id === updatedTask.id ? { ...t, ...updatedTask } : t
        ),
      }))
    );
    setSelectedTask(updatedTask);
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
    if (
      creatorId !== undefined &&
      creatorId !== null &&
      user?.id !== undefined
    ) {
      return creatorId == user?.id;
    }
    return false;
  }

  if (loading) return <p className="p-6 text-slate-600">Loading board...</p>;
  if (error) return <p className="p-6 text-rose-600">{error}</p>;
  return (
    <div className="min-h-screen bg-slate-50 p-6 text-slate-900">
      {/* Board header */}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/dashboard"
            className="text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline"
          >
            ← Back to Dashboard
          </Link>
          <h2 className="mt-1.5 text-2xl font-bold text-slate-900">
            {project?.title}
          </h2>
          <small className="text-xs text-slate-500">
            Members: {members.map((m) => m.full_name).join(", ") || "None"}
          </small>
        </div>
        {/* Add new list form */}
        <form onSubmit={handleCreateList} className="flex items-center gap-2">
          <input
            type="text"
            placeholder="New list title..."
            value={newListTitle}
            onChange={(e) => setNewListTitle(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
          >
            + Add List
          </button>
        </form>
      </div>

      {/* Horizontal lists container */}
      <div className="flex items-start gap-4 overflow-x-auto pb-2">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className="flex items-start gap-4 overflow-x-auto">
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
              <div className="opacity-90">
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

      <TaskDetailsPanel
        task={selectedTask}
        members={members}
        canEdit={isAdmin()}
        socket={socket}
        onClose={() => setSelectedTask(null)}
        onTaskUpdated={handleTaskUpdated}
        onError={setError}
      />
      {/* Live toast notifications */}
      {toasts.length > 0 && (
        <div className="fixed right-4 bottom-4 z-50 flex max-w-sm flex-col gap-2">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 shadow-lg"
            >
              <span className="leading-snug">{toast.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="text-xs font-medium text-slate-400 transition-colors hover:text-slate-700"
                aria-label="Dismiss notification"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
