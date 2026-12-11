import { useEffect, useState } from "react";
import api from "../api/axios";
import UpdateTaskForm from "./UpdateTaskForm";

export default function TaskDetailsPanel({
  task,
  members = [],
  canEdit = false,
  socket,
  onClose,
  onTaskUpdated,
  onError,
}) {
  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);

  useEffect(() => {
    if (!task?.id) {
      setComments([]);
      return;
    }

    let cancelled = false;

    async function fetchComments() {
      setLoadingComments(true);
      try {
        const res = await api.get(`/tasks/${task.id}/comments`);
        if (!cancelled) {
          setComments(
            Array.isArray(res.data?.comments) ? res.data.comments : []
          );
        }
      } catch (err) {
        if (!cancelled) {
          onError?.(err.response?.data?.error || "Could not load comments");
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
  }, [task?.id, onError]);

  useEffect(() => {
    if (!socket || !task?.id) return;

    function handleCommentCreated(comment) {
      if (!comment || String(comment.task_id) !== String(task.id)) return;
      setComments((prev) =>
        prev.some((c) => String(c.id) === String(comment.id))
          ? prev
          : [...prev, comment]
      );
    }

    socket.on("comment:added", handleCommentCreated);
    return () => {
      socket.off("comment:added", handleCommentCreated);
    };
  }, [socket, task?.id]);

  async function handleAddComment(e) {
    e.preventDefault();
    if (!task?.id) return;
    const trimmed = commentText.trim();
    if (!trimmed) return;

    setSubmittingComment(true);
    try {
      const res = await api.post(`/tasks/${task.id}/comments`, {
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
      onError?.(err.response?.data?.error || "Could not post comment");
    } finally {
      setSubmittingComment(false);
    }
  }

  if (!task) return null;

  const creatorMember = (members || []).find(
    (m) => String(m.id) === String(task.creator_id)
  );
  const creatorName =
    task.creator_name ||
    task.created_by_name ||
    creatorMember?.full_name ||
    (task.creator_id ? `User ${task.creator_id}` : "Unknown");

  return (
    <div className="mt-5 max-w-2xl rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      {/* Header */}
      <div className="mb-4 flex items-start justify-between gap-3">
        <h3 className="text-lg font-semibold text-slate-900">{task.title}</h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          Close
        </button>
      </div>

      {/* Task Details Summary */}
      <div className="space-y-1.5 text-sm text-slate-600">
        <p>
          <span className="font-semibold text-slate-800">Description:</span>{" "}
          {task.description || "No description"}
        </p>
        <p>
          <span className="font-semibold text-slate-800">Priority:</span>{" "}
          <span className="capitalize">{task.priority || "medium"}</span>
          {task.due_date && (
            <span className="ml-3">
              <span className="font-semibold text-slate-800">Due:</span>{" "}
              {new Date(task.due_date).toLocaleDateString()}
            </span>
          )}
        </p>
        <p>
          <span className="font-semibold text-slate-800">Created by:</span>{" "}
          {creatorName}
        </p>
        {Array.isArray(task.assignees) && task.assignees.length > 0 && (
          <p>
            <span className="font-semibold text-slate-800">Assignees:</span>{" "}
            {task.assignees.map((a) => a.full_name).join(", ")}
          </p>
        )}
      </div>

      {/* Editable Form */}
      {canEdit && (
        <div className="mt-4 border-t border-slate-200 pt-4">
          <h4 className="mb-3 text-sm font-semibold text-slate-900">
            Edit Task
          </h4>
          <UpdateTaskForm
            task={task}
            members={members}
            onTaskUpdated={onTaskUpdated}
            onClose={onClose}
            onError={onError}
          />
        </div>
      )}

      {/* Comments Section */}
      <div className="mt-5 border-t border-slate-200 pt-4">
        <h4 className="mb-3 text-sm font-semibold text-slate-900">Comments</h4>

        {loadingComments ? (
          <p className="text-sm text-slate-500">Loading comments...</p>
        ) : comments.length === 0 ? (
          <p className="text-sm text-slate-500">
            No comments yet. Start the conversation below.
          </p>
        ) : (
          <div className="mb-3 space-y-2">
            {comments.map((c) => (
              <div
                key={c.id}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3"
              >
                <div className="mb-1 text-xs font-semibold text-slate-800">
                  {c.full_name}
                </div>
                <div className="whitespace-pre-wrap text-sm text-slate-700">
                  {c.content}
                </div>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleAddComment} className="flex gap-2">
          <input
            type="text"
            placeholder="Write a comment..."
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
          <button
            type="submit"
            disabled={submittingComment || !commentText.trim()}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submittingComment ? "Posting..." : "Post"}
          </button>
        </form>
      </div>
    </div>
  );
}
