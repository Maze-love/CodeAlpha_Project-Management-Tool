import React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import TaskCard from "../components/TaskCard";

export function SortableTaskItem({
  task,
  onSelectTask,
  onDeleteTask,
  isAdmin,
  members,
  canDeleteTask,
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    data: {
      type: "task",
      task,
      listId: task.list_id,
    },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    marginBottom: 8,
    cursor: isDragging ? "grabbing" : "grab",
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <TaskCard
        task={task}
        onSelectTask={onSelectTask}
        onDeleteTask={onDeleteTask}
        isAdmin={isAdmin}
        members={members}
        canDeleteTask={canDeleteTask}
      />
    </div>
  );
}
