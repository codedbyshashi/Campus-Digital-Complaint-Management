import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch, postForm } from "../api.js";
import PriorityBadge from "../components/PriorityBadge.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"];

export default function StudentDashboard() {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [evidenceFiles, setEvidenceFiles] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [complaints, setComplaints] = useState([]);
  const [domains, setDomains] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  async function refresh() {
    const [complaintList, domainList, notificationList] = await Promise.all([
      apiFetch("/api/complaints/mine"),
      apiFetch("/api/domains"),
      apiFetch("/api/notifications"),
    ]);
    setComplaints(complaintList);
    setDomains(domainList);
    setNotifications(notificationList);
    setCategory((current) => current || domainList[0]?.name || "");
  }

  useEffect(() => {
    refresh().catch(() => {});
  }, []);

  const summary = useMemo(() => {
    const total = complaints.length;
    const active = complaints.filter((item) => item.status !== "RESOLVED" && item.status !== "CLOSED").length;
    const resolved = complaints.filter((item) => item.status === "RESOLVED" || item.status === "CLOSED").length;
    const overdue = complaints.filter((item) => item.overdue).length;
    const escalated = complaints.filter((item) => item.escalationRequested).length;
    const unreadNotifications = notifications.filter((item) => !item.read).length;
    return { total, active, resolved, overdue, escalated, unreadNotifications };
  }, [complaints, notifications]);

  const spotlightComplaints = useMemo(() => {
    return [...complaints]
      .filter((item) => item.status !== "RESOLVED" && item.status !== "CLOSED")
      .sort((left, right) => {
        if (left.overdue !== right.overdue) return left.overdue ? -1 : 1;
        const priorityRank = { URGENT: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
        if (priorityRank[left.priority] !== priorityRank[right.priority]) {
          return priorityRank[right.priority] - priorityRank[left.priority];
        }
        return new Date(left.slaDueAt).getTime() - new Date(right.slaDueAt).getTime();
      })
      .slice(0, 3);
  }, [complaints]);

  const filteredComplaints = useMemo(() => {
    return complaints.filter((item) => {
      const matchesSearch =
        !searchTerm ||
        item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        String(item.id).includes(searchTerm);
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "OPEN" && item.status !== "RESOLVED" && item.status !== "CLOSED") ||
        (statusFilter === "OVERDUE" && item.overdue) ||
        item.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [complaints, searchTerm, statusFilter]);

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("title", title);
      formData.append("category", category);
      formData.append("description", description);
      formData.append("priority", priority);
      evidenceFiles.forEach((file) => formData.append("evidenceFiles", file));
      await postForm("/api/complaints", formData);
      setTitle("");
      setDescription("");
      setPriority("MEDIUM");
      setEvidenceFiles([]);
      await refresh();
    } catch (err) {
      setError(err.message || "Failed to submit complaint");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dashboard-page">
      <div className="card dashboard-hero student">
        <div>
          <div className="hero-eyebrow">Student Workspace</div>
          <h1 className="dashboard-title">Submit campus complaints and follow every update clearly.</h1>
          <p className="dashboard-subtitle">
            Raise complaints with images or video, monitor status changes, and request super admin review if the response does not solve the issue.
          </p>
          <div className="button-row hero-actions">
            <Link className="button-link button-link--primary" to="/student#submit-complaint">
              Submit a complaint
            </Link>
            <Link className="button-link" to="/student#complaint-board">
              Track my complaints
            </Link>
          </div>
          <div className="hero-chip-row">
            <span className="hero-chip">{domains.length} active complaint domains</span>
            <span className="hero-chip">{summary.unreadNotifications} unread notifications</span>
            <span className="hero-chip">Proof-based complaint closure</span>
            <span className="hero-chip">{summary.escalated} with super admin review</span>
          </div>
        </div>
        <div className="hero-panel">
          <div className="hero-panel-title">Complaint lifecycle</div>
          <div className="hero-timeline">
            {["NEW", "IN_PROGRESS", "ON_HOLD", "RESOLVED", "CLOSED"].map((statusValue) => (
              <span key={statusValue} className="hero-timeline-step">
                {formatLabel(statusValue)}
              </span>
            ))}
          </div>
          <div className="notice-muted">You can add more evidence or comments after submission whenever needed.</div>
        </div>
      </div>

      <div className="stats-grid dashboard-metrics">
        <MetricCard value={summary.total} label="Total complaints" tone="neutral" />
        <MetricCard value={summary.active} label="Active complaints" tone="accent" />
        <MetricCard value={summary.resolved} label="Resolved / Closed" tone="ok" />
        <MetricCard value={summary.overdue} label="Overdue" tone="danger" />
        <MetricCard value={summary.escalated} label="Escalated" tone="warn" />
      </div>

      <div className="dashboard-grid dashboard-grid--two">
        <div className="card dashboard-section" id="submit-complaint">
          <div className="section-header">
            <div>
              <div className="section-eyebrow">New Complaint</div>
              <h3 style={{ margin: 0 }}>Submit a complaint with evidence</h3>
            </div>
          </div>
          <form onSubmit={onSubmit} className="dashboard-form">
            <div>
              <label>Title</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Water leakage in hostel corridor" required />
            </div>
            <div className="row">
              <div>
                <label>Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                  {domains.map((domain) => (
                    <option key={domain.id} value={domain.name}>
                      {domain.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label>Priority</label>
                <select value={priority} onChange={(e) => setPriority(e.target.value)}>
                  {PRIORITIES.map((priorityValue) => (
                    <option key={priorityValue} value={priorityValue}>
                      {formatLabel(priorityValue)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label>Description</label>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the issue, impact, and exact location..." required />
            </div>
            <div>
              <label>Images / videos</label>
              <input type="file" accept="image/*,video/*" multiple onChange={(e) => setEvidenceFiles(Array.from(e.target.files || []))} />
              {evidenceFiles.length > 0 ? <div className="muted">Selected: {evidenceFiles.map((file) => file.name).join(", ")}</div> : null}
            </div>
            {error ? <div className="error">{error}</div> : null}
            <button className="primary" disabled={busy}>
              {busy ? "Submitting..." : "Submit complaint"}
            </button>
          </form>
        </div>

        <div className="card dashboard-section" id="complaint-board">
          <div className="section-header">
            <div>
              <div className="section-eyebrow">Updates</div>
              <h3 style={{ margin: 0 }}>Recent notifications</h3>
            </div>
            <button onClick={() => refresh().catch(() => {})}>Refresh</button>
          </div>

          {notifications.length === 0 ? (
            <div className="empty-block">No notifications yet. You’ll see status changes and comments here.</div>
          ) : (
            <div className="stack-list">
              {notifications.slice(0, 4).map((notification) => (
                <div key={notification.id} className={`activity-card ${notification.read ? "read" : "unread"}`}>
                  <div className="activity-card-top">
                    <div className="activity-card-title">{notification.message}</div>
                    {!notification.read ? <span className="hero-chip hero-chip--tiny">New</span> : null}
                  </div>
                  <div className="muted">{new Date(notification.createdAt).toLocaleString()}</div>
                  {notification.complaintId ? (
                    <div style={{ marginTop: 6 }}>
                      <Link to={`/complaints/${notification.complaintId}`}>Open complaint #{notification.complaintId}</Link>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}

          <div className="dashboard-note-card">
            <div className="section-eyebrow">What to expect</div>
            <ul className="info-list">
              <li>Admins can comment back and request more evidence.</li>
              <li>Proof is uploaded only when the issue is actually resolved.</li>
              <li>You can rate the resolution after closure.</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="dashboard-grid dashboard-grid--two">
        <div className="card dashboard-section">
          <div className="section-header">
            <div>
              <div className="section-eyebrow">Focus Queue</div>
              <h3 style={{ margin: 0 }}>Complaints needing attention</h3>
            </div>
          </div>

          {spotlightComplaints.length === 0 ? (
            <div className="empty-block">No active complaints at the moment. Great job keeping things clear.</div>
          ) : (
            <div className="stack-list">
              {spotlightComplaints.map((complaint) => (
                <Link key={complaint.id} to={`/complaints/${complaint.id}`} className="work-card-link">
                  <div className="work-card">
                    <div className="work-card-head">
                      <div>
                        <div className="work-card-title">{complaint.title}</div>
                        <div className="muted">Complaint #{complaint.id}</div>
                      </div>
                      <PriorityBadge priority={complaint.priority} />
                    </div>
                    <div className="work-card-meta">
                      <span>{complaint.assignedAdminName || "Awaiting assignment"}</span>
                      <span>Due {new Date(complaint.slaDueAt).toLocaleDateString()}</span>
                    </div>
                    {complaint.escalationRequested ? <span className="badge warn">Super admin review requested</span> : null}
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
              <div className="section-eyebrow">Tracker</div>
              <h3 style={{ margin: 0 }}>My complaint board</h3>
            </div>
          </div>

          <div className="filter-bar">
            <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search by title or complaint ID" />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">All statuses</option>
              <option value="OPEN">Open only</option>
              <option value="OVERDUE">Overdue only</option>
              {["NEW", "IN_PROGRESS", "ON_HOLD", "RESOLVED", "CLOSED"].map((statusValue) => (
                <option key={statusValue} value={statusValue}>
                  {formatLabel(statusValue)}
                </option>
              ))}
            </select>
          </div>

          {filteredComplaints.length === 0 ? (
            <div className="empty-block">No complaints match the current search or filter.</div>
          ) : (
            <div className="table-wrap">
              <table className="table complaint-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Title</th>
                    <th>Priority</th>
                    <th>Assigned</th>
                    <th>Status</th>
                    <th>Due</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredComplaints.map((complaint) => (
                    <tr key={complaint.id}>
                      <td>#{complaint.id}</td>
                      <td>
                        <div>{complaint.title}</div>
                        {complaint.escalationRequested ? <div className="muted">Super admin review requested</div> : null}
                      </td>
                      <td>
                        <PriorityBadge priority={complaint.priority} />
                      </td>
                      <td className="muted">{complaint.assignedAdminName || "Unassigned"}</td>
                      <td>
                        <StatusBadge status={complaint.status} overdue={complaint.overdue} />
                      </td>
                      <td className="muted">{new Date(complaint.slaDueAt).toLocaleString()}</td>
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
