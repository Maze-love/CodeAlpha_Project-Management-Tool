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
    <div className="min-h-screen bg-slate-50 py-8 text-slate-900">
      <div className="mx-auto max-w-5xl px-4">
        {/* Top header with user info and logout button */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              Projects Dashboard
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Signed in as{" "}
              <strong className="font-semibold text-slate-800">
                {user?.full_name || user?.email}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            Log Out
          </button>
        </div>

        {error && (
          <p className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </p>
        )}

        {/* New project form */}
        <form
          onSubmit={handleCreateProject}
          className="mb-7 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
        >
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-700">
            Create New Project
          </h3>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              placeholder="Project title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="min-w-48 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <input
              type="text"
              placeholder="Short description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-w-56 flex-[1.5] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {creating ? "Creating..." : "Create Project"}
            </button>
          </div>
        </form>

        {/* Project cards grid */}
        {loading ? (
          <p className="text-sm text-slate-600">Loading projects...</p>
        ) : projects.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
            No projects yet. Create one above to get started.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => {
              const isInvitingThisProject =
                String(activeInviteProjectId) === String(project.id);

              return (
                <div
                  key={project.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs transition-colors hover:border-slate-300"
                >
                  <div>
                    <h3 className="mb-1 text-base font-semibold text-slate-900">
                      {project.title}
                    </h3>
                    {project.description && (
                      <p className="mb-3 text-sm text-slate-600">
                        {project.description}
                      </p>
                    )}
                  </div>

                  {/* Own standalone link to the project board */}
                  <div className="mb-3">
                    <Link
                      to={`/projects/${project.id}`}
                      className="text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline"
                    >
                      Open Board →
                    </Link>
                  </div>
                  {/* Separate invite action */}
                  <div>
                    <button
                      type="button"
                      onClick={() => openInviteForm(project.id)}
                      className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                    >
                      {isInvitingThisProject
                        ? "Close Invite"
                        : "+ Invite Member"}
                    </button>
                  </div>

                  {isInvitingThisProject && (
                    <form
                      onSubmit={(e) => handleInviteMember(e, project.id)}
                      className="mt-3 space-y-2 border-t border-slate-200 pt-3"
                    >
                      <input
                        type="email"
                        required
                        placeholder="Teammate email address..."
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />

                      <div className="flex items-center gap-2">
                        <select
                          value={inviteRole}
                          onChange={(e) => setInviteRole(e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        >
                          <option value="member">Member</option>
                          {/* <option value="admin">Admin</option> */}
                        </select>

                        <button
                          type="submit"
                          disabled={invitingMember}
                          className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {invitingMember ? "Inviting..." : "Send Invite"}
                        </button>
                      </div>

                      {inviteNotice && (
                        <p className="text-xs font-medium text-emerald-700">
                          {inviteNotice}
                        </p>
                      )}
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
