export default function TaskCard({
  task,
  onSelectTask,
  onDeleteTask,
  isAdmin,
}) {
  return (
    <div
      style={{
        border: "1px solid #ddd",
        borderRadius: 6,
        padding: 10,
        marginBottom: 8,
        background: "#fff",
      }}
    >
      {/* Click task title to inspect or edit details & comments */}
      <div
        onClick={() => onSelectTask(task)}
        style={{ fontWeight: 600, cursor: "pointer", marginBottom: 4 }}
      >
        {task.title}
      </div>

      {/* Priority and due date summary */}
      <div style={{ fontSize: 12, color: "#555", marginBottom: 6 }}>
        <span>Priority: {task.priority || "medium"}</span>
        {task.due_date && (
          <span style={{ marginLeft: 8 }}>
            Due: {new Date(task.due_date).toLocaleDateString()}
          </span>
        )}
      </div>

      {/* Assigned members preview */}
      {task.assignees && task.assignees.length > 0 && (
        <div style={{ fontSize: 12, color: "#333", marginBottom: 6 }}>
          Assigned: {task.assignees.map((a) => a.full_name).join(", ")}
        </div>
      )}

      {isAdmin() ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDeleteTask(task.id);
          }}
          style={{ fontSize: 12 }}
        >
          Delete
        </button>
      ) : (
        ""
      )}
    </div>
  );
}
