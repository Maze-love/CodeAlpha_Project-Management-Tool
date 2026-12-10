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

    socket.on("comment:created", handleCommentCreated);
    return () => {
      socket.off("comment:created", handleCommentCreated);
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
    <div
      style={{
        marginTop: 20,
        padding: 16,
        border: "1px solid #d0d7de",
        borderRadius: 8,
        background: "#ffffff",
        maxWidth: 640,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <h3 style={{ margin: 0 }}>{task.title}</h3>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>

      {/* Task Details Summary */}
      <div style={{ fontSize: 14, color: "#444", marginBottom: 14 }}>
        <p style={{ margin: "0 0 6px" }}>
          <strong>Description:</strong> {task.description || "No description"}
        </p>
        <p style={{ margin: "0 0 6px" }}>
          <strong>Priority:</strong> {task.priority || "medium"}
          {task.due_date && (
            <span style={{ marginLeft: 12 }}>
              <strong>Due:</strong>{" "}
              {new Date(task.due_date).toLocaleDateString()}
            </span>
          )}
        </p>
        <p style={{ margin: "0 0 6px" }}>
          <strong>Created by:</strong> {creatorName}
        </p>
        {Array.isArray(task.assignees) && task.assignees.length > 0 && (
          <p style={{ margin: 0 }}>
            <strong>Assignees:</strong>{" "}
            {task.assignees.map((a) => a.full_name).join(", ")}
          </p>
        )}
      </div>

      {/* Editable Form */}
      {canEdit && (
        <div
          style={{
            paddingTop: 12,
            borderTop: "1px solid #eaeef2",
          }}
        >
          <h4 style={{ margin: "0 0 10px" }}>Edit Task</h4>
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
      <div
        style={{
          marginTop: 18,
          paddingTop: 14,
          borderTop: "1px solid #eaeef2",
        }}
      >
        <h4 style={{ margin: "0 0 10px 0" }}>Comments</h4>

        {loadingComments ? (
          <p style={{ color: "#57606a", fontSize: 14 }}>Loading comments...</p>
        ) : comments.length === 0 ? (
          <p style={{ color: "#57606a", fontSize: 14 }}>
            No comments yet. Start the conversation below.
          </p>
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              marginBottom: 12,
            }}
          >
            {comments.map((c) => (
              <div
                key={c.id}
                style={{
                  padding: 10,
                  borderRadius: 6,
                  background: "#f6f8fa",
                  border: "1px solid #d0d7de",
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                  {c.full_name}
                </div>
                <div style={{ fontSize: 14, whiteSpace: "pre-wrap" }}>
                  {c.content}
                </div>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleAddComment} style={{ display: "flex", gap: 8 }}>
          <input
            type="text"
            placeholder="Write a comment..."
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            style={{ flex: 1, padding: 8 }}
          />
          <button
            type="submit"
            disabled={submittingComment || !commentText.trim()}
          >
            {submittingComment ? "Posting..." : "Post"}
          </button>
        </form>
      </div>
    </div>
  );
}
