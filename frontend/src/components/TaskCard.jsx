export default function TaskCard({
  task,
  members,
  onSelectTask,
  onDeleteTask,
  isAdmin,
  canDeleteTask,
}) {
  function getCreatorName() {
    const assigneRes = members.find((person) => person.id === task.creator_id);
    console.log(assigneRes);

    if (assigneRes) return assigneRes.full_name;
    else return null;
  }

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

      {/* Creator preview */}
      {task.creator_id && (
        <div style={{ fontSize: 12, color: "#333", marginBottom: 6 }}>
          created by: {getCreatorName()}
        </div>
      )}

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

      {canDeleteTask(task) ? (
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
