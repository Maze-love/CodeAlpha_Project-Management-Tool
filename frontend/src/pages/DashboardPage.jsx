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
  // State for inviting members directly from DashboardPage
  const [activeInviteProjectId, setActiveInviteProjectId] = useState(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("member");
  const [invitingMember, setInvitingMember] = useState(false);
  const [inviteNotice, setInviteNotice] = useState("");

  function openInviteForm(projectId) {
    setActiveInviteProjectId((prev) => (prev === projectId ? null : projectId));
    setInviteEmail("");
    setInviteRole("member");
    setInviteNotice("");
    setError("");
  }

  async function handleInviteMember(e, projectId) {
    e.preventDefault();
    const cleanEmail = inviteEmail.trim().toLowerCase();
    if (!cleanEmail) return;

    setInvitingMember(true);
    setInviteNotice("");
    setError("");

    try {
      // Matches addMember in project.controller.js: expects { email, role } and returns { member }[span_0](start_span)[span_0](end_span)
      const res = await api.post(`/projects/${projectId}/members`, {
        email: cleanEmail,
        role: inviteRole,
      });

      const addedMember = res.data?.member;
      setInviteNotice(
        `Added ${
          addedMember?.full_name || addedMember?.email || cleanEmail
        } as ${addedMember?.role || inviteRole}.`
      );
      setInviteEmail("");
    } catch (err) {
      setError(err.response?.data?.error || "Could not invite member");
    } finally {
      setInvitingMember(false);
    }
  }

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
      navigate(`/projects/${created.id}`);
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
          {projects.map((project) => {
            const isInvitingThisProject =
              String(activeInviteProjectId) === String(project.id);

            return (
              <div
                key={project.id}
                style={{
                  border: "1px solid #d0d7de",
                  borderRadius: 8,
                  padding: 16,
                  marginBottom: 12,
                  background: "#ffffff",
                }}
              >
                <div>
                  <h3 style={{ margin: "0 0 4px 0" }}>{project.title}</h3>
                  {project.description && (
                    <p style={{ margin: "0 0 8px 0", color: "#57606a" }}>
                      {project.description}
                    </p>
                  )}
                </div>

                {/* Own standalone link to the project board */}
                <div style={{ marginBottom: 10 }}>
                  <Link to={`/projects/${project.id}`}>Open Board</Link>
                </div>

                {/* Separate invite action */}
                <div>
                  <button
                    type="button"
                    onClick={() => openInviteForm(project.id)}
                  >
                    {isInvitingThisProject ? "Close Invite" : "+ Invite Member"}
                  </button>
                </div>

                {isInvitingThisProject && (
                  <form
                    onSubmit={(e) => handleInviteMember(e, project.id)}
                    style={{
                      marginTop: 12,
                      paddingTop: 12,
                      borderTop: "1px solid #eaeef2",
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 8,
                      alignItems: "center",
                    }}
                  >
                    <input
                      type="email"
                      required
                      placeholder="Teammate email address..."
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      style={{ padding: 8, minWidth: 220 }}
                    />

                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value)}
                      style={{ padding: 8 }}
                    >
                      <option value="member">Member</option>
                      <option value="admin">Admin</option>
                    </select>

                    <button type="submit" disabled={invitingMember}>
                      {invitingMember ? "Inviting..." : "Send Invite"}
                    </button>

                    {inviteNotice && (
                      <span style={{ color: "#1a7f37", fontSize: 14 }}>
                        {inviteNotice}
                      </span>
                    )}
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
