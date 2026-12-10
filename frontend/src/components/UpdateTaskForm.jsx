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
    <form onSubmit={handleSubmit}>
      <div style={{ marginBottom: 12 }}>
        <label style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>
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

      <div style={{ marginBottom: 12 }}>
        <label style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>
          Description
        </label>

        <textarea
          rows={4}
          value={taskForm.description}
          onChange={(e) =>
            setTaskForm((prev) => ({ ...prev, description: e.target.value }))
          }
          placeholder="Add or update task description..."
          style={{ width: "100%", boxSizing: "border-box", padding: 8 }}
        />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 12,
          marginBottom: 12,
        }}
      >
        <div>
          <label style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>
            Priority
          </label>
          <select
            value={taskForm.priority}
            onChange={(e) =>
              setTaskForm((prev) => ({ ...prev, priority: e.target.value }))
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
          <label style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>
            Due Date
          </label>
          <input
            type="date"
            value={taskForm.dueDate}
            onChange={(e) =>
              setTaskForm((prev) => ({ ...prev, dueDate: e.target.value }))
            }
            style={{ width: "100%", boxSizing: "border-box", padding: 8 }}
          />
        </div>
      </div>

      <div style={{ marginBottom: 14 }}>
        <label style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>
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
                  <span>{member.full_name}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        <button type="submit" disabled={savingTask}>
          {savingTask ? "Saving..." : "Save Changes"}
        </button>
        <button type="button" onClick={onClose} disabled={savingTask}>
          Cancel
        </button>
      </div>
    </form>
  );
}
