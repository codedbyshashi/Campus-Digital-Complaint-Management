import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { apiFetch } from "../api.js";
import { useAuth } from "../state/AuthContext.jsx";
import { handleSamePageHashNavigation } from "../utils/hashNavigation.js";

const ROLE_COPY = {
  STUDENT: "Student Workspace",
  ADMIN: "Admin Operations",
  SUPER_ADMIN: "Super Admin Control",
};

export default function TopBar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);

  const unreadCount = useMemo(() => notifications.filter((item) => !item.read).length, [notifications]);
  const navItems = useMemo(() => buildRoleNavigation(user?.role), [user?.role]);

  async function refreshNotifications() {
    setNotifications(await apiFetch("/api/notifications"));
  }

  useEffect(() => {
    refreshNotifications().catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return undefined;

    const eventSource = new EventSource("/api/notifications/stream");
    eventSource.addEventListener("notification", (event) => {
      try {
        const notification = JSON.parse(event.data);
        setNotifications((current) => [notification, ...current]);
      } catch {
      }
    });

    return () => eventSource.close();
  }, [user?.id, user]);

  useEffect(() => {
    if (!open) return undefined;

    function handlePointerDown(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") setOpen(false);
    }

    function handleScroll() {
      setOpen(false);
    }

    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleEscape);
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleEscape);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [open]);

  async function markRead(id) {
    await apiFetch(`/api/notifications/${id}/read`, { method: "PATCH" });
    setNotifications((current) => current.map((item) => (item.id === id ? { ...item, read: true } : item)));
  }

  async function onLogout() {
    await logout();
    navigate("/login");
  }

  const home =
    user?.role === "STUDENT" ? "/student" : user?.role === "ADMIN" ? "/admin" : user?.role === "SUPER_ADMIN" ? "/super-admin?tab=analytics" : "/";

  return (
    <div ref={rootRef} className={`topbar-shell ${open ? "open" : ""}`}>
      <div className="topbar card">
        <div className="topbar-header">
          <div className="topbar-main">
            <Link to={home} className="brand-mark">
              <span className="brand-icon">CC</span>
              <span>
                <span className="brand-title">Campus Complaints</span>
                <span className="brand-subtitle">{ROLE_COPY[user?.role] || "Digital Complaint Management System"}</span>
              </span>
            </Link>

            <div className="profile-pill">
              <div className="profile-name">{user?.fullName}</div>
              <div className="profile-meta">
                {user?.role}
                {user?.department ? ` · ${user.department}` : ""}
              </div>
            </div>
          </div>

          <div className="topbar-actions">
            <button className={`topbar-notify ${open ? "active" : ""}`} onClick={() => setOpen((value) => !value)} title="Notifications">
              Notifications
              <span className="topbar-counter">{unreadCount}</span>
            </button>
            <button className="danger" onClick={onLogout}>
              Logout
            </button>
          </div>
        </div>

        {navItems.length > 0 ? (
          <nav className="topbar-nav" aria-label="Role navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.label}
                to={item.to}
                className={`topbar-nav-link ${isNavItemActive(item, location) ? "active" : ""}`}
                onClick={(event) => handleSamePageHashNavigation(event, navigate, location, item.to)}
              >
                <span className="topbar-nav-label">{item.label}</span>
                <span className="topbar-nav-hint">{item.hint}</span>
              </NavLink>
            ))}
          </nav>
        ) : null}
      </div>

      {open ? (
        <div className="topbar-panel">
          <div className="card topbar-panel-card">
            <div className="panel-header">
              <div>
                <div className="panel-title">Latest notifications</div>
                <div className="muted">Updates for complaint assignments, status changes, warnings, escalations, and feedback.</div>
              </div>
              <button onClick={() => refreshNotifications().catch(() => {})}>Refresh</button>
            </div>

            {notifications.length === 0 ? (
              <div className="muted">No notifications yet.</div>
            ) : (
              <div className="notification-list">
                {notifications.slice(0, 8).map((notification) => (
                  <div key={notification.id} className={`notification-item ${notification.read ? "read" : "unread"}`}>
                    <div className="notification-row">
                      <div>
                        <div className="notification-message">{notification.message}</div>
                        <div className="muted notification-time">{formatTimeAgo(notification.createdAt)}</div>
                      </div>
                      {!notification.read ? (
                        <button onClick={() => markRead(notification.id).catch(() => {})}>Mark read</button>
                      ) : (
                        <span className="badge ok">Read</span>
                      )}
                    </div>
                    {notification.complaintId ? (
                      <div style={{ marginTop: 6 }}>
                        <Link to={`/complaints/${notification.complaintId}`} onClick={() => setOpen(false)}>
                          Open complaint #{notification.complaintId}
                        </Link>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function buildRoleNavigation(role) {
  if (role === "STUDENT") {
    return [
      { label: "Overview", hint: "Submit & track", to: "/student" },
      { label: "Submit", hint: "New issue", to: "/student#submit-complaint" },
      { label: "Tracker", hint: "My complaints", to: "/student#complaint-board" },
    ];
  }

  if (role === "ADMIN") {
    return [
      { label: "Overview", hint: "Department view", to: "/admin" },
      { label: "Focus Queue", hint: "Priority items", to: "/admin#focus-queue" },
      { label: "Complaint Board", hint: "Workboard", to: "/admin#admin-board" },
    ];
  }

  if (role === "SUPER_ADMIN") {
    return [
      { label: "Analytics", hint: "Campus health", to: "/super-admin?tab=analytics" },
      { label: "Escalations", hint: "Student review", to: "/super-admin?tab=escalations" },
      { label: "Admins", hint: "Accounts", to: "/super-admin?tab=admins" },
      { label: "Domains", hint: "Categories", to: "/super-admin?tab=domains" },
      { label: "Board", hint: "Complaint queue", to: "/super-admin?tab=complaints" },
    ];
  }

  return [];
}

function isNavItemActive(item, location) {
  const itemUrl = new URL(item.to, "http://localhost");
  const currentUrl = new URL(`${location.pathname}${location.search}${location.hash}`, "http://localhost");
  return itemUrl.pathname === currentUrl.pathname && itemUrl.search === currentUrl.search && itemUrl.hash === currentUrl.hash;
}

function formatTimeAgo(value) {
  const diffMs = Date.now() - new Date(value).getTime();
  const diffMinutes = Math.max(1, Math.round(diffMs / 60000));

  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.round(diffHours / 24);
  return `${diffDays}d ago`;
}
