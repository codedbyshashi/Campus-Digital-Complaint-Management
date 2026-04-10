
import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiFetch, patchJson, postJson } from "../api.js";
import PriorityBadge from "../components/PriorityBadge.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

const STATUS_OPTIONS = ["NEW", "IN_PROGRESS", "ON_HOLD", "RESOLVED", "CLOSED"];
const PRIORITY_OPTIONS = ["LOW", "MEDIUM", "HIGH", "URGENT"];
const TABS = [
  { id: "analytics", label: "Analytics" },
  { id: "escalations", label: "Escalations" },
  { id: "admins", label: "Admins" },
  { id: "domains", label: "Domains" },
  { id: "complaints", label: "Complaints Board" },
];

export default function SuperAdminDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [admins, setAdmins] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [domains, setDomains] = useState([]);
  const [complaints, setComplaints] = useState([]);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [department, setDepartment] = useState("");
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [domainName, setDomainName] = useState("");
  const [domainDescription, setDomainDescription] = useState("");
  const [domainError, setDomainError] = useState("");
  const [complaintError, setComplaintError] = useState("");
  const [complaintStatus, setComplaintStatus] = useState("");
  const [complaintCategory, setComplaintCategory] = useState("");
  const [complaintPriority, setComplaintPriority] = useState("");
  const [complaintOverdueOnly, setComplaintOverdueOnly] = useState(false);
  const [complaintSearch, setComplaintSearch] = useState("");
  const [complaintView, setComplaintView] = useState("ALL");

  async function refreshAdmins() {
    setAdmins(await apiFetch("/api/super-admin/admins"));
  }

  async function refreshAnalytics() {
    setAnalytics(await apiFetch("/api/super-admin/analytics"));
  }

  async function refreshDomains() {
    const list = await apiFetch("/api/super-admin/domains");
    setDomains(list);
    setDepartment((current) => current || list.find((domain) => domain.active)?.name || "");
  }

  async function refreshComplaints() {
    setComplaintError("");
    try {
      const params = new URLSearchParams();
      if (complaintStatus) params.set("status", complaintStatus);
      if (complaintCategory) params.set("category", complaintCategory);
      if (complaintPriority) params.set("priority", complaintPriority);
      if (complaintOverdueOnly) params.set("overdue", "true");
      const query = params.toString();
      setComplaints(await apiFetch(`/api/admin/complaints${query ? `?${query}` : ""}`));
    } catch (e) {
      setComplaintError(e.message || "Failed to load complaints");
    }
  }

  async function refreshAll() {
    await Promise.all([refreshAnalytics(), refreshAdmins(), refreshDomains(), refreshComplaints()]);
  }

  useEffect(() => {
    refreshAll().catch(() => {});
  }, []);

  const tab = useMemo(() => {
    const requested = searchParams.get("tab");
    return TABS.some((item) => item.id === requested) ? requested : "analytics";
  }, [searchParams]);

  useEffect(() => {
    if (searchParams.get("tab")) return;
    const next = new URLSearchParams(searchParams);
    next.set("tab", "analytics");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const activeDomains = useMemo(() => domains.filter((domain) => domain.active), [domains]);

  const adminSummary = useMemo(() => {
    const enabled = admins.filter((admin) => admin.enabled).length;
    return {
      total: admins.length,
      enabled,
      disabled: admins.length - enabled,
      domainCoverage: new Set(admins.map((admin) => admin.department).filter(Boolean)).size,
    };
  }, [admins]);

  const domainSummary = useMemo(() => {
    const uncovered = activeDomains.filter(
      (domain) => !admins.some((admin) => admin.enabled && admin.department?.toLowerCase() === domain.name.toLowerCase()),
    ).length;
    return { total: domains.length, active: activeDomains.length, disabled: domains.length - activeDomains.length, uncovered };
  }, [domains, activeDomains, admins]);

  const filteredComplaints = useMemo(() => {
    return complaints.filter((complaint) => {
      const query = complaintSearch.trim().toLowerCase();
      const matchesSearch =
        !query ||
        complaint.title.toLowerCase().includes(query) ||
        complaint.category.toLowerCase().includes(query) ||
        complaint.createdByName.toLowerCase().includes(query) ||
        complaint.createdByEmail.toLowerCase().includes(query) ||
        String(complaint.id).includes(query);
      const matchesView =
        complaintView === "ALL" ||
        (complaintView === "OPEN" && complaint.status !== "RESOLVED" && complaint.status !== "CLOSED") ||
        (complaintView === "OVERDUE" && complaint.overdue) ||
        (complaintView === "UNASSIGNED" && !complaint.assignedAdminId) ||
        (complaintView === "ESCALATED" && complaint.escalationRequested) ||
        (complaintView === "HIGH_PRIORITY" && ["HIGH", "URGENT"].includes(complaint.priority));
      return matchesSearch && matchesView;
    });
  }, [complaints, complaintSearch, complaintView]);

  const boardSummary = useMemo(() => summarizeComplaints(filteredComplaints), [filteredComplaints]);
  const escalatedComplaints = useMemo(() => {
    return complaints
      .filter((complaint) => complaint.escalationRequested)
      .filter((complaint) => {
        const query = complaintSearch.trim().toLowerCase();
        const matchesSearch =
          !query ||
          complaint.title.toLowerCase().includes(query) ||
          complaint.category.toLowerCase().includes(query) ||
          complaint.createdByName.toLowerCase().includes(query) ||
          complaint.createdByEmail.toLowerCase().includes(query) ||
          String(complaint.id).includes(query);
        const matchesStatus = !complaintStatus || complaint.status === complaintStatus;
        const matchesPriority = !complaintPriority || complaint.priority === complaintPriority;
        const matchesCategory = !complaintCategory || complaint.category === complaintCategory;
        const matchesOverdue = !complaintOverdueOnly || complaint.overdue;
        return matchesSearch && matchesStatus && matchesPriority && matchesCategory && matchesOverdue;
      })
      .sort((left, right) => {
        if (left.overdue !== right.overdue) return left.overdue ? -1 : 1;
        if (!!left.assignedAdminId !== !!right.assignedAdminId) return left.assignedAdminId ? 1 : -1;
        return new Date(left.slaDueAt).getTime() - new Date(right.slaDueAt).getTime();
      });
  }, [complaints, complaintSearch, complaintStatus, complaintPriority, complaintCategory, complaintOverdueOnly]);
  const escalationSummary = useMemo(() => summarizeComplaints(escalatedComplaints), [escalatedComplaints]);
  const criticalComplaints = useMemo(() => {
    return [...complaints]
      .filter((complaint) => complaint.status !== "RESOLVED" && complaint.status !== "CLOSED")
      .sort((left, right) => {
        if (left.escalationRequested !== right.escalationRequested) return left.escalationRequested ? -1 : 1;
        if (left.overdue !== right.overdue) return left.overdue ? -1 : 1;
        if (!!left.assignedAdminId !== !!right.assignedAdminId) return left.assignedAdminId ? 1 : -1;
        const rank = { URGENT: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
        if (rank[left.priority] !== rank[right.priority]) return rank[right.priority] - rank[left.priority];
        return new Date(left.slaDueAt).getTime() - new Date(right.slaDueAt).getTime();
      })
      .slice(0, 4);
  }, [complaints]);

  const categoryBreakdown = useMemo(() => Object.entries(analytics?.complaintsByCategory || {}), [analytics]);
  const adminPerformance = useMemo(() => analytics?.adminPerformance || [], [analytics]);
  const topPerformers = useMemo(
    () => [...adminPerformance].sort((a, b) => (b.resolvedCount - a.resolvedCount) || (a.averageResolutionHours - b.averageResolutionHours)).slice(0, 3),
    [adminPerformance],
  );

  async function createAdmin(e) {
    e.preventDefault();
    setError("");
    try {
      await postJson("/api/super-admin/admins", { fullName, email, password, department });
      setFullName("");
      setEmail("");
      setPassword("");
      setDepartment(activeDomains[0]?.name || "");
      await Promise.all([refreshAdmins(), refreshAnalytics(), refreshComplaints()]);
    } catch (e2) {
      setError(e2.message || "Failed to create admin");
    }
  }

  async function disableAdmin(id) {
    setActionError("");
    try {
      await apiFetch(`/api/super-admin/admins/${id}/disable`, { method: "PATCH" });
      await Promise.all([refreshAdmins(), refreshAnalytics()]);
    } catch (e) {
      setActionError(e.message || "Failed to disable admin");
    }
  }
  async function enableAdmin(id) {
    setActionError("");
    try {
      await apiFetch(`/api/super-admin/admins/${id}/enable`, { method: "PATCH" });
      await Promise.all([refreshAdmins(), refreshAnalytics()]);
    } catch (e) {
      setActionError(e.message || "Failed to enable admin");
    }
  }

  async function deleteAdmin(id) {
    if (!window.confirm("Delete this admin account? This cannot be undone.")) return;
    setActionError("");
    try {
      await apiFetch(`/api/super-admin/admins/${id}`, { method: "DELETE" });
      await Promise.all([refreshAdmins(), refreshAnalytics(), refreshComplaints()]);
    } catch (e) {
      setActionError(e.message || "Failed to delete admin");
    }
  }

  async function createDomain(e) {
    e.preventDefault();
    setDomainError("");
    try {
      await postJson("/api/super-admin/domains", { name: domainName, description: domainDescription });
      setDomainName("");
      setDomainDescription("");
      await Promise.all([refreshDomains(), refreshAnalytics()]);
    } catch (e2) {
      setDomainError(e2.message || "Failed to create domain");
    }
  }

  async function toggleDomain(domain) {
    setDomainError("");
    try {
      await patchJson(`/api/super-admin/domains/${domain.id}`, { description: domain.description, active: !domain.active });
      await Promise.all([refreshDomains(), refreshAnalytics()]);
    } catch (e2) {
      setDomainError(e2.message || "Failed to update domain");
    }
  }

  async function deleteDomain(id) {
    if (!window.confirm("Delete this domain?")) return;
    setDomainError("");
    try {
      await apiFetch(`/api/super-admin/domains/${id}`, { method: "DELETE" });
      await Promise.all([refreshDomains(), refreshAnalytics()]);
    } catch (e2) {
      setDomainError(e2.message || "Failed to delete domain");
    }
  }

  return (
    <div className="dashboard-page">
      <div className="card dashboard-hero super-admin">
        <div>
          <div className="hero-eyebrow">Super Admin Control Center</div>
          <h1 className="dashboard-title">Monitor campus complaints and guide resolution with accountability.</h1>
          <p className="dashboard-subtitle">
            Manage domain admins, review student escalations, track overdue risk, and improve performance across every complaint category.
          </p>
          <div className="button-row hero-actions">
            <Link className="button-link button-link--primary" to="/super-admin?tab=escalations">
              Review escalations
            </Link>
            <Link className="button-link" to="/super-admin?tab=admins">
              Manage admins
            </Link>
            <Link className="button-link" to="/super-admin?tab=complaints">
              Open complaint board
            </Link>
          </div>
          <div className="hero-chip-row">
            <span className="hero-chip">{analytics?.totalComplaints ?? 0} total complaints</span>
            <span className="hero-chip">{adminSummary.enabled} active admins</span>
            <span className="hero-chip">{domainSummary.active} active domains</span>
            <span className="hero-chip">{analytics?.overdueCount ?? 0} overdue campus-wide</span>
          </div>
        </div>

        <div className="hero-panel">
          <div className="hero-panel-title">Leadership actions</div>
          <ul className="info-list">
            <li>Assign the right admin to the right complaint domain.</li>
            <li>Set deadlines, send warnings, and review escalated complaints quickly.</li>
            <li>Track category trends and admin performance before issues become overdue.</li>
          </ul>
        </div>
      </div>

      <div className="tab-switcher">
        <div className="tab-switcher-group">
          {TABS.map((item) => (
            <button
              key={item.id}
              className={`tab-button ${tab === item.id ? "active" : ""}`}
              onClick={() => {
                const next = new URLSearchParams(searchParams);
                next.set("tab", item.id);
                setSearchParams(next, { replace: true });
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button onClick={() => refreshAll().catch(() => {})}>Refresh all data</button>
      </div>

      {tab === "analytics" ? (
        <>
          <div className="stats-grid dashboard-metrics">
            <MetricCard value={analytics?.totalComplaints ?? 0} label="Total complaints" tone="neutral" />
            <MetricCard value={analytics?.pendingCount ?? 0} label="Pending / active" tone="accent" />
            <MetricCard value={analytics?.resolvedCount ?? 0} label="Resolved / closed" tone="ok" />
            <MetricCard value={analytics?.overdueCount ?? 0} label="Overdue" tone="danger" />
            <MetricCard value={analytics?.activeDomains ?? 0} label="Active domains" tone="warn" />
            <MetricCard value={formatHours(analytics?.averageResolutionHours)} label="Avg resolution (hrs)" tone="neutral" />
          </div>

          <div className="dashboard-grid dashboard-grid--two">
            <div className="card dashboard-section">
              <div className="section-header">
                <div>
                  <div className="section-eyebrow">Campus Snapshot</div>
                  <h3 style={{ margin: 0 }}>Governance overview</h3>
                </div>
              </div>
              {!analytics ? (
                <div className="empty-block">Loading analytics...</div>
              ) : (
                <div className="stack-list">
                  <InfoTile title="Campus complaint load" chip={`${analytics.totalComplaints} total`} body={`Pending: ${analytics.pendingCount} · Resolved: ${analytics.resolvedCount} · Overdue: ${analytics.overdueCount}`} />
                  <InfoTile title="Resolution speed" chip={`${formatHours(analytics.averageResolutionHours)} hrs`} body="Average time taken to resolve complaints across all active domains." />
                  <InfoTile title="Domain coverage" chip={`${domainSummary.uncovered} uncovered`} body={`${domainSummary.active} active domains with ${adminSummary.enabled} enabled admins currently available for assignment.`} />
                </div>
              )}
            </div>

            <div className="card dashboard-section">
              <div className="section-header">
                <div>
                  <div className="section-eyebrow">By Category</div>
                  <h3 style={{ margin: 0 }}>Complaint distribution</h3>
                </div>
              </div>
              {categoryBreakdown.length === 0 ? (
                <div className="empty-block">No category analytics yet.</div>
              ) : (
                <div className="stack-list">
                  {categoryBreakdown.map(([name, count]) => (
                    <div key={name} className="activity-card read">
                      <div className="activity-card-top">
                        <div className="activity-card-title">{name}</div>
                        <span className="hero-chip hero-chip--tiny">{count}</span>
                      </div>
                      <div className="progress-track">
                        <span style={{ width: `${Math.max(10, Math.round((count / Math.max(1, analytics?.totalComplaints || 1)) * 100))}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="dashboard-grid dashboard-grid--two">
            <div className="card dashboard-section">
              <div className="section-header">
                <div>
                  <div className="section-eyebrow">Top Performers</div>
                  <h3 style={{ margin: 0 }}>Admin performance highlights</h3>
                </div>
              </div>
              {topPerformers.length === 0 ? (
                <div className="empty-block">No admin performance data yet.</div>
              ) : (
                <div className="admin-grid">
                  {topPerformers.map((admin) => (
                    <div key={admin.adminId} className="admin-card">
                      <div className="admin-card-header">
                        <div>
                          <div className="work-card-title">{admin.adminName}</div>
                          <div className="muted">{admin.adminEmail}</div>
                        </div>
                        <span className="badge ok">{admin.department}</span>
                      </div>
                      <div className="kpi-inline">
                        <MiniStat label="Assigned" value={admin.assignedCount} />
                        <MiniStat label="Resolved" value={admin.resolvedCount} />
                        <MiniStat label="Overdue" value={admin.overdueCount} />
                      </div>
                      <div className="muted">Average resolution time: {formatHours(admin.averageResolutionHours)} hours</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card dashboard-section">
              <div className="section-header">
                <div>
                  <div className="section-eyebrow">Risk Watch</div>
                  <h3 style={{ margin: 0 }}>Complaints needing intervention</h3>
                </div>
              </div>
              <ComplaintStack complaints={criticalComplaints} emptyMessage="No active complaints currently need escalation." />
            </div>
          </div>

          <div className="card dashboard-section">
            <div className="section-header">
              <div>
                <div className="section-eyebrow">Performance Table</div>
                <h3 style={{ margin: 0 }}>All admin performance metrics</h3>
              </div>
            </div>
            {adminPerformance.length === 0 ? (
              <div className="empty-block">Admin performance data will appear once complaints are assigned and resolved.</div>
            ) : (
              <div className="table-wrap">
                <table className="table complaint-table">
                  <thead><tr><th>Admin</th><th>Department</th><th>Assigned</th><th>Resolved</th><th>Overdue</th><th>Avg hrs</th></tr></thead>
                  <tbody>
                    {adminPerformance.map((admin) => (
                      <tr key={admin.adminId}>
                        <td><div>{admin.adminName}</div><div className="muted">{admin.adminEmail}</div></td>
                        <td className="muted">{admin.department}</td>
                        <td>{admin.assignedCount}</td>
                        <td>{admin.resolvedCount}</td>
                        <td>{admin.overdueCount}</td>
                        <td>{formatHours(admin.averageResolutionHours)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
      {tab === "admins" ? (
        <>
          <div className="stats-grid dashboard-metrics">
            <MetricCard value={adminSummary.total} label="Total admins" tone="neutral" />
            <MetricCard value={adminSummary.enabled} label="Enabled" tone="ok" />
            <MetricCard value={adminSummary.disabled} label="Disabled" tone="danger" />
            <MetricCard value={adminSummary.domainCoverage} label="Domains covered" tone="accent" />
          </div>

          <div className="dashboard-grid dashboard-grid--two">
            <div className="card dashboard-section">
              <div className="section-header"><div><div className="section-eyebrow">Create Admin</div><h3 style={{ margin: 0 }}>Add a domain-specific admin</h3></div></div>
              <form onSubmit={createAdmin} className="dashboard-form">
                <div><label>Full name</label><input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g., Hostel Operations Lead" required /></div>
                <div className="row">
                  <div><label>Email</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@campus.local" required /></div>
                  <div><label>Password</label><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required /></div>
                </div>
                <div>
                  <label>Domain</label>
                  <select value={department} onChange={(e) => setDepartment(e.target.value)} required disabled={activeDomains.length === 0}>
                    {activeDomains.length === 0 ? <option value="">No active domains available</option> : null}
                    {activeDomains.map((domain) => <option key={domain.id} value={domain.name}>{domain.name}</option>)}
                  </select>
                </div>
                {error ? <div className="error">{error}</div> : null}
                <button className="primary" disabled={activeDomains.length === 0}>Create admin account</button>
              </form>
            </div>

            <div className="card dashboard-section">
              <div className="section-header"><div><div className="section-eyebrow">Admin Governance</div><h3 style={{ margin: 0 }}>Coverage and controls</h3></div></div>
              <div className="stack-list">
                <InfoTile title="Coverage summary" chip={`${adminSummary.domainCoverage}/${domainSummary.active}`} body={`Enabled admins currently cover ${adminSummary.domainCoverage} active complaint domains.`} />
                <InfoTile title="Suspended admins" chip={adminSummary.disabled} body="Disabled accounts remain visible for accountability and can be re-enabled when needed." />
                <InfoTile title="Uncovered domains" chip={domainSummary.uncovered} body="Add admins for uncovered domains so complaints can be assigned faster." />
              </div>
            </div>
          </div>

          <div className="card dashboard-section">
            <div className="section-header"><div><div className="section-eyebrow">Admin Directory</div><h3 style={{ margin: 0 }}>Manage enabled, disabled, and removable accounts</h3></div></div>
            {actionError ? <div className="error">{actionError}</div> : null}
            {admins.length === 0 ? (
              <div className="empty-block">No admin accounts found yet.</div>
            ) : (
              <div className="admin-grid">
                {admins.map((admin) => (
                  <div key={admin.id} className="admin-card">
                    <div className="admin-card-header">
                      <div><div className="work-card-title">{admin.fullName || admin.email}</div><div className="muted">{admin.email}</div></div>
                      <span className={`badge ${admin.enabled ? "ok" : "danger"}`}>{admin.enabled ? "Enabled" : "Disabled"}</span>
                    </div>
                    <div className="chip-group">
                      <span className="hero-chip hero-chip--tiny">{admin.department || "No domain"}</span>
                      <span className="hero-chip hero-chip--tiny">Created {formatDate(admin.createdAt)}</span>
                    </div>
                    <div className="admin-card-footer">
                      {admin.enabled ? (
                        <button className="danger" onClick={() => disableAdmin(admin.id)}>Disable</button>
                      ) : (
                        <button className="primary" onClick={() => enableAdmin(admin.id)}>Enable</button>
                      )}
                      <button className="danger ghost" onClick={() => deleteAdmin(admin.id)}>Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : null}
      {tab === "escalations" ? (
        <>
          <div className="stats-grid dashboard-metrics">
            <MetricCard value={escalationSummary.total} label="Escalated complaints" tone="warn" />
            <MetricCard value={escalationSummary.open} label="Still open" tone="accent" />
            <MetricCard value={escalationSummary.overdue} label="Overdue escalations" tone="danger" />
            <MetricCard value={escalationSummary.unassigned} label="Unassigned escalations" tone="warn" />
            <MetricCard value={escalationSummary.highPriority} label="High / urgent" tone="accent" />
            <MetricCard value={escalationSummary.resolved} label="Resolved / closed" tone="ok" />
          </div>

          <div className="dashboard-grid dashboard-grid--two">
            <div className="card dashboard-section">
              <div className="section-header">
                <div>
                  <div className="section-eyebrow">Escalation Queue</div>
                  <h3 style={{ margin: 0 }}>Student requests needing review</h3>
                </div>
              </div>
              <div className="dashboard-note-card escalation-callout">
                <div className="work-card-title">Why this matters</div>
                <ul className="info-list">
                  <li>Escalated complaints indicate the student is not satisfied with current handling.</li>
                  <li>Prioritize overdue, unassigned, and high-priority escalations first.</li>
                  <li>Open the complaint to review comments, evidence, assignment, and deadlines.</li>
                </ul>
              </div>
              <ComplaintStack complaints={escalatedComplaints.slice(0, 5)} emptyMessage="No student escalations right now." />
            </div>

            <div className="card dashboard-section">
              <div className="section-header">
                <div>
                  <div className="section-eyebrow">Escalation Filters</div>
                  <h3 style={{ margin: 0 }}>Refine the escalation queue</h3>
                </div>
              </div>
              <div className="dashboard-form">
                <div className="filter-bar">
                  <input
                    value={complaintSearch}
                    onChange={(e) => setComplaintSearch(e.target.value)}
                    placeholder="Search by complaint, category, student, or ID"
                  />
                  <select value={complaintStatus} onChange={(e) => setComplaintStatus(e.target.value)}>
                    <option value="">All statuses</option>
                    {STATUS_OPTIONS.map((value) => (
                      <option key={value} value={value}>
                        {formatLabel(value)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="row">
                  <div>
                    <label>Category</label>
                    <select value={complaintCategory} onChange={(e) => setComplaintCategory(e.target.value)}>
                      <option value="">All</option>
                      {domains.map((domain) => (
                        <option key={domain.id} value={domain.name}>
                          {domain.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label>Priority</label>
                    <select value={complaintPriority} onChange={(e) => setComplaintPriority(e.target.value)}>
                      <option value="">All</option>
                      {PRIORITY_OPTIONS.map((value) => (
                        <option key={value} value={value}>
                          {formatLabel(value)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label>Overdue only</label>
                    <select value={complaintOverdueOnly ? "true" : "false"} onChange={(e) => setComplaintOverdueOnly(e.target.value === "true")}>
                      <option value="false">No</option>
                      <option value="true">Yes</option>
                    </select>
                  </div>
                </div>
                <div className="button-row">
                  <button className="primary" onClick={() => refreshComplaints().catch(() => {})}>
                    Refresh escalations
                  </button>
                  <button
                    onClick={() => {
                      setComplaintSearch("");
                      setComplaintStatus("");
                      setComplaintCategory("");
                      setComplaintPriority("");
                      setComplaintOverdueOnly(false);
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="card dashboard-section" id="super-admin-escalations">
            <div className="section-header">
              <div>
                <div className="section-eyebrow">Escalated Board</div>
                <h3 style={{ margin: 0 }}>All complaints escalated to super admin</h3>
              </div>
            </div>
            {escalatedComplaints.length === 0 ? (
              <div className="empty-block">No complaints match the current escalation filters.</div>
            ) : (
              <div className="table-wrap">
                <table className="table complaint-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Student</th>
                      <th>Title</th>
                      <th>Category</th>
                      <th>Priority</th>
                      <th>Assigned</th>
                      <th>Status</th>
                      <th>Due</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {escalatedComplaints.map((complaint) => (
                      <tr key={complaint.id}>
                        <td>#{complaint.id}</td>
                        <td>
                          <div>{complaint.createdByName}</div>
                          <div className="muted">{complaint.createdByEmail}</div>
                        </td>
                        <td>
                          <div>{complaint.title}</div>
                          <div className="muted">Student requested super admin review</div>
                        </td>
                        <td className="muted">{complaint.category}</td>
                        <td>
                          <PriorityBadge priority={complaint.priority} />
                        </td>
                        <td className="muted">{complaint.assignedAdminName || "Unassigned"}</td>
                        <td>
                          <div className="badge-row">
                            <StatusBadge status={complaint.status} overdue={complaint.overdue} />
                            <span className="badge warn">Escalated</span>
                          </div>
                        </td>
                        <td className="muted">{formatDateTime(complaint.slaDueAt)}</td>
                        <td>
                          <Link to={`/complaints/${complaint.id}`}>Review</Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}

      {tab === "domains" ? (
        <>
          <div className="stats-grid dashboard-metrics">
            <MetricCard value={domainSummary.total} label="Total domains" tone="neutral" />
            <MetricCard value={domainSummary.active} label="Active domains" tone="ok" />
            <MetricCard value={domainSummary.disabled} label="Disabled domains" tone="danger" />
            <MetricCard value={domainSummary.uncovered} label="Active without admins" tone="warn" />
          </div>

          <div className="dashboard-grid dashboard-grid--two">
            <div className="card dashboard-section">
              <div className="section-header"><div><div className="section-eyebrow">Create Domain</div><h3 style={{ margin: 0 }}>Add complaint categories for assignment</h3></div></div>
              <form onSubmit={createDomain} className="dashboard-form">
                <div><label>Domain name</label><input value={domainName} onChange={(e) => setDomainName(e.target.value)} placeholder="e.g., Transport" required /></div>
                <div><label>Description</label><textarea value={domainDescription} onChange={(e) => setDomainDescription(e.target.value)} placeholder="Explain what types of complaints belong in this domain." /></div>
                {domainError ? <div className="error">{domainError}</div> : null}
                <button className="primary">Create domain</button>
              </form>
            </div>

            <div className="card dashboard-section">
              <div className="section-header"><div><div className="section-eyebrow">Domain Rules</div><h3 style={{ margin: 0 }}>How domains support operations</h3></div></div>
              <div className="dashboard-note-card">
                <ul className="info-list">
                  <li>Students submit complaints into a named domain like Hostel, Lab, or Infrastructure.</li>
                  <li>Super admins can activate or suspend domains without deleting complaint history.</li>
                  <li>Each enabled domain should have at least one enabled admin for smooth assignment.</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="card dashboard-section">
            <div className="section-header"><div><div className="section-eyebrow">Domain Directory</div><h3 style={{ margin: 0 }}>Enable, disable, or remove complaint domains</h3></div></div>
            {domainError ? <div className="error">{domainError}</div> : null}
            {domains.length === 0 ? (
              <div className="empty-block">No domains created yet.</div>
            ) : (
              <div className="domain-grid">
                {domains.map((domain) => {
                  const assignedAdmins = admins.filter((admin) => admin.department?.toLowerCase() === domain.name.toLowerCase()).length;
                  return (
                    <div key={domain.id} className="domain-card">
                      <div className="domain-card-top">
                        <div><div className="work-card-title">{domain.name}</div><div className="muted">{domain.description || "No description provided yet."}</div></div>
                        <span className={`badge ${domain.active ? "ok" : "danger"}`}>{domain.active ? "Active" : "Disabled"}</span>
                      </div>
                      <div className="chip-group">
                        <span className="hero-chip hero-chip--tiny">{assignedAdmins} admins linked</span>
                        <span className="hero-chip hero-chip--tiny">{domain.active ? "Accepting complaints" : "Hidden from new complaints"}</span>
                      </div>
                      <div className="domain-card-actions">
                        <button className={domain.active ? "danger" : "primary"} onClick={() => toggleDomain(domain)}>{domain.active ? "Disable" : "Enable"}</button>
                        <button className="danger ghost" onClick={() => deleteDomain(domain.id)}>Delete</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : null}
      {tab === "complaints" ? (
        <>
          <div className="stats-grid dashboard-metrics">
            <MetricCard value={boardSummary.total} label="Visible on board" tone="neutral" />
            <MetricCard value={boardSummary.open} label="Open complaints" tone="accent" />
            <MetricCard value={boardSummary.unassigned} label="Unassigned" tone="warn" />
            <MetricCard value={boardSummary.overdue} label="Overdue" tone="danger" />
            <MetricCard value={boardSummary.escalated} label="Student escalations" tone="warn" />
            <MetricCard value={boardSummary.highPriority} label="High / urgent" tone="accent" />
            <MetricCard value={boardSummary.resolved} label="Resolved / closed" tone="ok" />
          </div>

          <div className="dashboard-grid dashboard-grid--two">
            <div className="card dashboard-section">
              <div className="section-header"><div><div className="section-eyebrow">Board Filters</div><h3 style={{ margin: 0 }}>Control what the complaints board shows</h3></div></div>
              <div className="dashboard-form">
                <div className="filter-bar">
                  <input value={complaintSearch} onChange={(e) => setComplaintSearch(e.target.value)} placeholder="Search by complaint, category, student, or ID" />
                  <select value={complaintView} onChange={(e) => setComplaintView(e.target.value)}>
                    <option value="ALL">All visible complaints</option>
                    <option value="OPEN">Open complaints</option>
                    <option value="OVERDUE">Overdue only</option>
                    <option value="UNASSIGNED">Unassigned only</option>
                    <option value="ESCALATED">Escalated only</option>
                    <option value="HIGH_PRIORITY">High / urgent only</option>
                  </select>
                </div>
                <div className="row">
                  <div><label>Status</label><select value={complaintStatus} onChange={(e) => setComplaintStatus(e.target.value)}><option value="">All</option>{STATUS_OPTIONS.map((value) => <option key={value} value={value}>{formatLabel(value)}</option>)}</select></div>
                  <div><label>Category</label><select value={complaintCategory} onChange={(e) => setComplaintCategory(e.target.value)}><option value="">All</option>{domains.map((domain) => <option key={domain.id} value={domain.name}>{domain.name}</option>)}</select></div>
                  <div><label>Priority</label><select value={complaintPriority} onChange={(e) => setComplaintPriority(e.target.value)}><option value="">All</option>{PRIORITY_OPTIONS.map((value) => <option key={value} value={value}>{formatLabel(value)}</option>)}</select></div>
                  <div><label>Overdue only</label><select value={complaintOverdueOnly ? "true" : "false"} onChange={(e) => setComplaintOverdueOnly(e.target.value === "true")}><option value="false">No</option><option value="true">Yes</option></select></div>
                </div>
                <div className="button-row">
                  <button className="primary" onClick={() => refreshComplaints().catch(() => {})}>Apply server filters</button>
                  <button onClick={() => { setComplaintStatus(""); setComplaintCategory(""); setComplaintPriority(""); setComplaintOverdueOnly(false); setComplaintSearch(""); setComplaintView("ALL"); setTimeout(() => refreshComplaints().catch(() => {}), 0); }}>Reset filters</button>
                </div>
                {complaintError ? <div className="error">{complaintError}</div> : null}
              </div>
            </div>

            <div className="card dashboard-section">
              <div className="section-header"><div><div className="section-eyebrow">Risk Queue</div><h3 style={{ margin: 0 }}>Complaints to open first</h3></div></div>
              <ComplaintStack complaints={criticalComplaints} emptyMessage="No risk items are waiting right now." />
            </div>
          </div>

          <div className="card dashboard-section">
            <div className="section-header"><div><div className="section-eyebrow">Complaints Board</div><h3 style={{ margin: 0 }}>Monitor, assign, and open complaints for action</h3></div></div>
            {filteredComplaints.length === 0 ? (
              <div className="empty-block">No complaints match the current filters.</div>
            ) : (
              <div className="table-wrap">
                <table className="table complaint-table">
                  <thead><tr><th>ID</th><th>Student</th><th>Title</th><th>Category</th><th>Priority</th><th>Assigned</th><th>Status</th><th>Due</th><th>Proof</th><th></th></tr></thead>
                  <tbody>
                    {filteredComplaints.map((complaint) => (
                      <tr key={complaint.id}>
                        <td>#{complaint.id}</td>
                        <td><div>{complaint.createdByName}</div><div className="muted">{complaint.createdByEmail}</div></td>
                        <td>
                          <div>{complaint.title}</div>
                          {complaint.escalationRequested ? <div className="muted">Student requested super admin review</div> : null}
                        </td>
                        <td className="muted">{complaint.category}</td>
                        <td><PriorityBadge priority={complaint.priority} /></td>
                        <td className="muted">{complaint.assignedAdminName || "Unassigned"}</td>
                        <td>
                          <div className="badge-row">
                            <StatusBadge status={complaint.status} overdue={complaint.overdue} />
                            {complaint.escalationRequested ? <span className="badge warn">Escalated</span> : null}
                          </div>
                        </td>
                        <td className="muted">{formatDateTime(complaint.slaDueAt)}</td>
                        <td>{complaint.proofAvailable ? "Uploaded" : "Pending"}</td>
                        <td><Link to={`/complaints/${complaint.id}`}>Open</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

function ComplaintStack({ complaints, emptyMessage }) {
  if (!complaints.length) return <div className="empty-block">{emptyMessage}</div>;
  return (
    <div className="stack-list">
      {complaints.map((complaint) => (
        <Link key={complaint.id} to={`/complaints/${complaint.id}`} className="work-card-link">
          <div className="work-card">
            <div className="work-card-head">
              <div><div className="work-card-title">{complaint.title}</div><div className="muted">Complaint #{complaint.id} · {complaint.category}</div></div>
              <PriorityBadge priority={complaint.priority} />
            </div>
            <div className="work-card-meta"><span>{complaint.assignedAdminName || "Unassigned"}</span><span>Due {formatDateTime(complaint.slaDueAt)}</span></div>
            {complaint.escalationRequested ? <span className="badge warn">Student requested super admin review</span> : null}
            <StatusBadge status={complaint.status} overdue={complaint.overdue} />
          </div>
        </Link>
      ))}
    </div>
  );
}

function InfoTile({ title, chip, body }) {
  return (
    <div className="activity-card read">
      <div className="activity-card-top"><div className="activity-card-title">{title}</div><span className="hero-chip hero-chip--tiny">{chip}</span></div>
      <div className="muted">{body}</div>
    </div>
  );
}

function MiniStat({ label, value }) {
  return <div className="mini-stat"><strong>{value}</strong><span>{label}</span></div>;
}

function MetricCard({ value, label, tone }) {
  return <div className={`card stat-card tone-${tone || "neutral"}`}><div className="stat-value">{value}</div><div className="muted">{label}</div></div>;
}

function summarizeComplaints(items) {
  const total = items.length;
  const overdue = items.filter((complaint) => complaint.overdue).length;
  const unassigned = items.filter((complaint) => !complaint.assignedAdminId).length;
  const resolved = items.filter((complaint) => complaint.status === "RESOLVED" || complaint.status === "CLOSED").length;
  const open = items.filter((complaint) => complaint.status !== "RESOLVED" && complaint.status !== "CLOSED").length;
  const highPriority = items.filter((complaint) => complaint.priority === "HIGH" || complaint.priority === "URGENT").length;
  const escalated = items.filter((complaint) => complaint.escalationRequested).length;
  return { total, overdue, unassigned, resolved, open, highPriority, escalated };
}

function formatHours(value) {
  const number = Number(value || 0);
  return Number.isFinite(number) ? number.toFixed(1) : "0.0";
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString() : "-";
}

function formatDateTime(value) {
  return value ? new Date(value).toLocaleString() : "-";
}

function formatLabel(value) {
  return String(value || "").toLowerCase().split("_").filter(Boolean).map((part) => part[0].toUpperCase() + part.slice(1)).join(" ");
}
