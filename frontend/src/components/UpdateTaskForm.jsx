import { useEffect, useState } from "react";
import api from "../api/axios";

export default function UpdateTaskForm({
  task,
  members = [],
  onTaskUpdated,
  onClose,
  onError,
}) {
  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    priority: "medium",
    dueDate: "",
    assigneeIds: [],
  });
  const [savingTask, setSavingTask] = useState(false);

  useEffect(() => {
    if (!task) return;

    const rawDate = task.due_date || task.dueDate || "";
    const formattedDate = rawDate ? String(rawDate).slice(0, 10) : "";

    const existingAssigneeIds = Array.isArray(task.assignees)
      ? task.assignees.map((a) => String(typeof a === "object" ? a.id : a))
      : Array.isArray(task.assignee_ids)
      ? task.assignee_ids.map(String)
      : Array.isArray(task.assigneeIds)
      ? task.assigneeIds.map(String)
      : [];

    setTaskForm({
      title: task.title || "",
      description: task.description || "",
      priority: task.priority || "medium",
      dueDate: formattedDate,
      assigneeIds: existingAssigneeIds,
    });
  }, [task]);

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

  async function handleSubmit(e) {
    e.preventDefault();
    if (!task?.id) return;

    if (!taskForm.title.trim()) {
      onError?.("Task title cannot be empty");
      return;
    }

    setSavingTask(true);
    onError?.("");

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
      const taskRes = await api.patch(`/tasks/${task.id}`, taskPayload);
      const updatedFromApi = taskRes.data?.task || taskRes.data || {};

      const assigneesRes = await api.put(`/tasks/${task.id}/assignees`, {
        assigneeIds: taskForm.assigneeIds,
      });

      const assigneesFromApi =
        assigneesRes.data?.assignees ||
        assigneesRes.data?.task?.assignees ||
        selectedAssigneeObjects;

      const mergedTask = {
        ...task,
        ...updatedFromApi,
        title: updatedFromApi.title ?? taskPayload.title,
        description: updatedFromApi.description ?? taskPayload.description,
        priority: updatedFromApi.priority ?? taskPayload.priority,
        dueDate: updatedFromApi.dueDate ?? taskPayload.dueDate,
        assignees: Array.isArray(assigneesFromApi)
          ? assigneesFromApi
          : selectedAssigneeObjects,
      };

      onTaskUpdated?.(mergedTask);
    } catch (err) {
      onError?.(err.response?.data?.error || "Could not update task");
    } finally {
      setSavingTask(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
          Title
        </label>
        <input
          type="text"
          value={taskForm.title}
          onChange={(e) =>
            setTaskForm((prev) => ({ ...prev, title: e.target.value }))
          }
          placeholder="Task title..."
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
          Description
        </label>
        <textarea
          rows={4}
          value={taskForm.description}
          onChange={(e) =>
            setTaskForm((prev) => ({ ...prev, description: e.target.value }))
          }
          placeholder="Add or update task description..."
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Priority
          </label>
          <select
            value={taskForm.priority}
            onChange={(e) =>
              setTaskForm((prev) => ({ ...prev, priority: e.target.value }))
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Due Date
          </label>
          <input
            type="date"
            value={taskForm.dueDate}
            onChange={(e) =>
              setTaskForm((prev) => ({ ...prev, dueDate: e.target.value }))
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
      </div>

      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
        Assignees
      </label>
      {(members || []).length === 0 ? (
        <p className="text-xs text-slate-500">No project members available.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {members.map((member) => {
            const memberIdStr = String(member.id);
            const checked = taskForm.assigneeIds.includes(memberIdStr);
            return (
              <label
                key={member.id}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  checked
                    ? "border-blue-500 bg-blue-50 text-blue-800"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => handleToggleAssignee(member.id)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>
                  {member.full_name || member.email || `User ${member.id}`}
                </span>
              </label>
            );
          })}
        </div>
      )}

      <div className="flex items-center gap-2 pt-1">
        <button
          type="submit"
          disabled={savingTask}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {savingTask ? "Saving..." : "Save Changes"}
        </button>
        <button
          type="button"
          onClick={onClose}
          disabled={savingTask}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
