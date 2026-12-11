import React from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { SortableTaskItem } from "./SortableTaskItem";

export function DroppableListColumn({
  list,
  newTaskTitle,
  onChangeNewTaskTitle,
  onCreateTask,
  onSelectTask,
  onDeleteTask,
  isAdmin,
  members,
  canDeleteTask,
}) {
  // Prefix with "list-" so task IDs and list IDs never collide in @dnd-kit
  const { setNodeRef, isOver } = useDroppable({
    id: `list-${list.id}`,
    data: {
      type: "list",
      listId: list.id,
    },
  });

  const tasks = list.tasks || [];

  return (
    <div
      ref={setNodeRef}
      className={`min-w-72 shrink-0 rounded-xl p-3 transition-colors ${
        isOver
          ? "border-2 border-dashed border-blue-600 bg-blue-50"
          : "border border-slate-200 bg-slate-100"
      }`}
    >
      <h4 className="mt-0 mb-3 text-sm font-semibold text-slate-800">
        {list.title}
      </h4>

      <SortableContext
        items={tasks.map((t) => t.id)}
        strategy={verticalListSortingStrategy}
      >
        {tasks.map((task) => (
          <SortableTaskItem
            key={task.id}
            task={{ ...task, list_id: list.id }}
            onSelectTask={onSelectTask}
            onDeleteTask={onDeleteTask}
            isAdmin={isAdmin}
            members={members}
            canDeleteTask={canDeleteTask}
          />
        ))}
      </SortableContext>

      <form onSubmit={(e) => onCreateTask(e, list.id)} className="mt-2">
        <input
          type="text"
          placeholder="New task title..."
          value={newTaskTitle}
          onChange={(e) => onChangeNewTaskTitle(list.id, e.target.value)}
          className="mb-1.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        />
        <button
          type="submit"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          + Add Task
        </button>
      </form>
    </div>
  );
}
