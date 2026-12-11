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
    <div className="mb-2 rounded-md border border-slate-200 bg-white p-2.5 shadow-2xs transition-colors hover:border-slate-300">
      {/* Click task title to inspect or edit details & comments */}
      <div
        onClick={() => onSelectTask(task)}
        className="mb-1 cursor-pointer font-semibold text-slate-900 hover:text-blue-600"
      >
        {task.title}
      </div>
      {/* Creator preview */}
      {task.creator_id && (
        <div className="mb-1.5 text-xs text-slate-700">
          created by: {getCreatorName()}
        </div>
      )}

      {/* Priority and due date summary */}
      <div className="mb-1.5 text-xs text-slate-500">
        <span>Priority: {task.priority || "medium"}</span>
        {task.due_date && (
          <span className="ml-2">
            Due: {new Date(task.due_date).toLocaleDateString()}
          </span>
        )}
      </div>

      {/* Assigned members preview */}
      {task.assignees && task.assignees.length > 0 && (
        <div className="mb-1.5 text-xs text-slate-700">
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
          className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
        >
          Delete
        </button>
      ) : (
        ""
      )}
    </div>
  );
}
