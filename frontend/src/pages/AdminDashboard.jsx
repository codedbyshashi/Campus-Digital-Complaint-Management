import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { apiFetch } from "../api.js";
import PriorityBadge from "../components/PriorityBadge.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useAuth } from "../state/AuthContext.jsx";
import { handleSamePageHashNavigation } from "../utils/hashNavigation.js";

export default function AdminDashboard() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [priority, setPriority] = useState("");
  const [overdue, setOverdue] = useState(false);
  const [complaints, setComplaints] = useState([]);
  const [error, setError] = useState("");
  const [domains, setDomains] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState("ALL");

  const isScopedAdmin = user?.role === "ADMIN";

  async function refresh() {
    setError("");
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (category && !isScopedAdmin) params.set("category", category);
    if (priority) params.set("priority", priority);
    if (overdue) params.set("overdue", "true");
    try {
      const list = await apiFetch(`/api/admin/complaints?${params.toString()}`);
      setComplaints(list);
    } catch (e) {
      setError(e.message || "Failed to load complaints");
    }
  }

  useEffect(() => {
    refresh().catch(() => {});
    apiFetch("/api/domains").then(setDomains).catch(() => {});
  }, []);

  const summary = useMemo(() => {
    const assignedToMe = complaints.filter((complaint) => complaint.assignedAdminEmail === user?.email).length;
    const unassigned = complaints.filter((complaint) => !complaint.assignedAdminEmail).length;
    const overdueCount = complaints.filter((complaint) => complaint.overdue).length;
    const resolvedCount = complaints.filter((complaint) => complaint.status === "RESOLVED" || complaint.status === "CLOSED").length;
    const urgentCount = complaints.filter((complaint) => complaint.priority === "URGENT" || complaint.priority === "HIGH").length;
    const escalatedCount = complaints.filter((complaint) => complaint.escalationRequested).length;
    return {
      total: complaints.length,
      assignedToMe,
      unassigned,
      overdueCount,
      resolvedCount,
      urgentCount,
      escalatedCount,
    };
  }, [complaints, user?.email]);

  const focusQueue = useMemo(() => {
    return [...complaints]
      .sort((left, right) => {
        if (left.overdue !== right.overdue) return left.overdue ? -1 : 1;
        const myAssignment = left.assignedAdminEmail === user?.email ? -1 : 0;
        const otherAssignment = right.assignedAdminEmail === user?.email ? -1 : 0;
        if (myAssignment !== otherAssignment) return myAssignment - otherAssignment;
        const priorityRank = { URGENT: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
        if (priorityRank[left.priority] !== priorityRank[right.priority]) {
          return priorityRank[right.priority] - priorityRank[left.priority];
        }
        return new Date(left.slaDueAt).getTime() - new Date(right.slaDueAt).getTime();
      })
      .slice(0, 4);
  }, [complaints, user?.email]);

  const filteredComplaints = useMemo(() => {
    return complaints.filter((complaint) => {
      const matchesSearch =
        !searchTerm ||
        complaint.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        complaint.createdByName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        String(complaint.id).includes(searchTerm);
      const matchesView =
        viewMode === "ALL" ||
        (viewMode === "MINE" && complaint.assignedAdminEmail === user?.email) ||
        (viewMode === "UNASSIGNED" && !complaint.assignedAdminEmail) ||
        (viewMode === "OVERDUE" && complaint.overdue) ||
        (viewMode === "OPEN" && complaint.status !== "RESOLVED" && complaint.status !== "CLOSED");
      return matchesSearch && matchesView;
    });
  }, [complaints, searchTerm, viewMode, user?.email]);

  return (
    <div className="dashboard-page">
      <div className="card dashboard-hero admin">
        <div>
          <div className="hero-eyebrow">Admin Operations</div>
          <h1 className="dashboard-title">Handle department complaints with clear SLA visibility.</h1>
          <p className="dashboard-subtitle">
            Review assigned and unassigned issues, update lifecycle status, upload proof for resolution, and respond to students through comments.
          </p>
          <div className="button-row hero-actions">
            <Link
              className="button-link button-link--primary"
              to="/admin#focus-queue"
              onClick={(event) => handleSamePageHashNavigation(event, navigate, location, "/admin#focus-queue")}
            >
              Open focus queue
            </Link>
            <Link
              className="button-link"
              to="/admin#admin-board"
              onClick={(event) => handleSamePageHashNavigation(event, navigate, location, "/admin#admin-board")}
            >
              View complaint board
            </Link>
          </div>
          <div className="hero-chip-row">
            <span className="hero-chip">{user?.department || "Department not assigned"}</span>
            <span className="hero-chip">{summary.assignedToMe} assigned to me</span>
            <span className="hero-chip">{summary.overdueCount} overdue</span>
          </div>
        </div>
        <div className="hero-panel">
          <div className="hero-panel-title">Admin responsibilities</div>
          <ul className="info-list">
            <li>Check evidence and comments before changing status.</li>
            <li>Upload proof when marking issues resolved or closed.</li>
            <li>Act first on overdue and high-priority complaints.</li>
          </ul>
        </div>
      </div>

      <div className="stats-grid dashboard-metrics">
        <MetricCard value={summary.total} label="Department complaints" tone="neutral" />
        <MetricCard value={summary.assignedToMe} label="Assigned to me" tone="accent" />
        <MetricCard value={summary.unassigned} label="Unassigned in queue" tone="warn" />
        <MetricCard value={summary.overdueCount} label="Overdue" tone="danger" />
        <MetricCard value={summary.resolvedCount} label="Resolved / Closed" tone="ok" />
        <MetricCard value={summary.urgentCount} label="High / Urgent" tone="accent" />
        <MetricCard value={summary.escalatedCount} label="Escalated by student" tone="warn" />
      </div>

      <div className="dashboard-grid dashboard-grid--two">
        <div className="card dashboard-section" id="focus-queue">
          <div className="section-header">
            <div>
              <div className="section-eyebrow">Focus Queue</div>
              <h3 style={{ margin: 0 }}>Priority work items</h3>
            </div>
            <button onClick={() => refresh().catch(() => {})}>Refresh</button>
          </div>

          {focusQueue.length === 0 ? (
            <div className="empty-block">No complaints in the queue right now.</div>
          ) : (
            <div className="stack-list">
              {focusQueue.map((complaint) => (
                <Link key={complaint.id} to={`/complaints/${complaint.id}`} className="work-card-link">
                  <div className="work-card">
                    <div className="work-card-head">
                      <div>
                        <div className="work-card-title">{complaint.title}</div>
                        <div className="muted">
                          Complaint #{complaint.id} · {complaint.createdByName}
                        </div>
                      </div>
                      <PriorityBadge priority={complaint.priority} />
                    </div>
                    <div className="work-card-meta">
                      <span>{complaint.assignedAdminEmail === user?.email ? "Assigned to me" : complaint.assignedAdminName || "Unassigned"}</span>
                      <span>Due {new Date(complaint.slaDueAt).toLocaleString()}</span>
                    </div>
                    {complaint.escalationRequested ? <span className="badge warn">Student requested super admin review</span> : null}
                    <StatusBadge status={complaint.status} overdue={complaint.overdue} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="card dashboard-section">
          <div className="section-header">
            <div>
              <div className="section-eyebrow">Filters</div>
              <h3 style={{ margin: 0 }}>Operational filters</h3>
            </div>
          </div>

          <div className="dashboard-form">
            <div className="filter-bar">
              <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search by complaint, student, or ID" />
              <select value={viewMode} onChange={(e) => setViewMode(e.target.value)}>
                <option value="ALL">All visible complaints</option>
                <option value="MINE">Assigned to me</option>
                <option value="UNASSIGNED">Unassigned only</option>
                <option value="OVERDUE">Overdue only</option>
                <option value="OPEN">Open complaints</option>
              </select>
            </div>

            <div className="row">
              <div>
                <label>Status</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="">All</option>
                  {["NEW", "IN_PROGRESS", "ON_HOLD", "RESOLVED", "CLOSED"].map((statusValue) => (
                    <option key={statusValue} value={statusValue}>
                      {formatLabel(statusValue)}
                    </option>
                  ))}
                </select>
              </div>
              {!isScopedAdmin ? (
                <div>
                  <label>Category</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="">All</option>
                    {domains.map((domain) => (
                      <option key={domain.id} value={domain.name}>
                        {domain.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label>My department</label>
                  <input value={user?.department || ""} readOnly />
                </div>
              )}
              <div>
                <label>Priority</label>
                <select value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <option value="">All</option>
                  {["LOW", "MEDIUM", "HIGH", "URGENT"].map((priorityValue) => (
                    <option key={priorityValue} value={priorityValue}>
                      {formatLabel(priorityValue)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label>Overdue only</label>
                <select value={overdue ? "true" : "false"} onChange={(e) => setOverdue(e.target.value === "true")}>
                  <option value="false">No</option>
                  <option value="true">Yes</option>
                </select>
              </div>
            </div>
            <div>
              <button className="primary" onClick={() => refresh().catch(() => {})}>
                Apply server filters
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="card dashboard-section" id="admin-board">
        <div className="section-header">
          <div>
            <div className="section-eyebrow">Complaint Board</div>
            <h3 style={{ margin: 0 }}>Department complaint workboard</h3>
          </div>
        </div>

        {error ? <div className="error">{error}</div> : null}

        {filteredComplaints.length === 0 ? (
          <div className="empty-block">No complaints match the selected filters.</div>
        ) : (
          <div className="table-wrap">
            <table className="table complaint-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Student</th>
                  <th>Title</th>
                  <th>Priority</th>
                  <th>Assigned</th>
                  <th>Status</th>
                  <th>Due</th>
                  <th>Proof</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filteredComplaints.map((complaint) => (
                  <tr key={complaint.id}>
                    <td>#{complaint.id}</td>
                    <td>
                      <div>{complaint.createdByName}</div>
                      <div className="muted">{complaint.createdByEmail}</div>
                    </td>
                    <td>
                      <div>{complaint.title}</div>
                      {complaint.escalationRequested ? <div className="muted">Escalated to super admin</div> : null}
                    </td>
                    <td>
                      <PriorityBadge priority={complaint.priority} />
                    </td>
                    <td className="muted">
                      {complaint.assignedAdminEmail === user?.email ? "Assigned to me" : complaint.assignedAdminName || "Unassigned"}
                    </td>
                    <td>
                      <StatusBadge status={complaint.status} overdue={complaint.overdue} />
                    </td>
                    <td className="muted">{new Date(complaint.slaDueAt).toLocaleString()}</td>
                    <td>{complaint.proofAvailable ? "Uploaded" : "Pending"}</td>
                    <td>
                      <Link to={`/complaints/${complaint.id}`}>Open</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function MetricCard({ value, label, tone }) {
  return (
    <div className={`card stat-card tone-${tone || "neutral"}`}>
      <div className="stat-value">{value}</div>
      <div className="muted">{label}</div>
    </div>
  );
}

function formatLabel(value) {
  return String(value || "")
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}
