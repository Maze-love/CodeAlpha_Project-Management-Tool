import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [projects, setProjects] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  // Fetch all projects the current user belongs to
  useEffect(() => {
    async function loadProjects() {
      try {
        const res = await api.get("/projects");
        setProjects(res.data.projects || []);
      } catch (err) {
        setError(err.response?.data?.error || "Could not load projects");
      } finally {
        setLoading(false);
      }
    }

    loadProjects();
  }, []);

  // Create a new project and open its board
  async function handleCreateProject(e) {
    e.preventDefault();
    if (!title.trim()) return;

    setCreating(true);
    setError("");

    try {
      const res = await api.post("/projects", {
        title: title.trim(),
        description: description.trim() || null,
      });
      const created = res.data.project;

      // Add new project to state and reset form inputs
      setProjects((prev) => [created, ...prev]);
      setTitle("");
      setDescription("");
      navigate(/projects/`${created.id}`);
    } catch (err) {
      setError(err.response?.data?.error || "Could not create project");
    } finally {
      setCreating(false);
    }
  }

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div style={{ maxWidth: 900, margin: "32px auto", padding: "0 16px" }}>
      {/* Top header with user info and logout button */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <h2>Projects Dashboard</h2>
          <p>
            Signed in as <strong>{user?.full_name || user?.email}</strong>
          </p>
        </div>
        <button onClick={handleLogout}>Log Out</button>
      </div>

      {error && <p style={{ color: "red" }}>{error}</p>}

      {/* New project form */}
      <form onSubmit={handleCreateProject} style={{ marginBottom: 28 }}>
        <h3>Create New Project</h3>
        <input
          type="text"
          placeholder="Project title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          style={{ marginRight: 8 }}
        />
        <input
          type="text"
          placeholder="Short description (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          style={{ marginRight: 8 }}
        />
        <button type="submit" disabled={creating}>
          {creating ? "Creating..." : "Create Project"}
        </button>
      </form>

      {/* Project cards grid */}
      {loading ? (
        <p>Loading projects...</p>
      ) : projects.length === 0 ? (
        <p>No projects yet. Create one above to get started.</p>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
            gap: 16,
          }}
        >
          {projects.map((project) => (
            <div
              key={project.id}
              style={{ border: "1px solid #ccc", borderRadius: 8, padding: 16 }}
            >
              <h4>{project.title}</h4>
              <p>{project.description || "No description provided."}</p>
              <Link to={`/projects/${project.id}`}>Open Board →</Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
