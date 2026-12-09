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
      style={{
        minWidth: 280,
        background: isOver ? "#e6f0ff" : "#f4f5f7",
        border: isOver ? "2px dashed #0969da" : "1px solid #d0d7de",
        borderRadius: 8,
        padding: 12,
        transition: "background 0.15s ease, border-color 0.15s ease",
      }}
    >
      <h4 style={{ marginTop: 0 }}>{list.title}</h4>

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

      <form onSubmit={(e) => onCreateTask(e, list.id)} style={{ marginTop: 8 }}>
        <input
          type="text"
          placeholder="New task title..."
          value={newTaskTitle}
          onChange={(e) => onChangeNewTaskTitle(list.id, e.target.value)}
          style={{ width: "100%", boxSizing: "border-box", marginBottom: 6 }}
        />
        <button type="submit" style={{ width: "100%" }}>
          + Add Task
        </button>
      </form>
    </div>
  );
}
