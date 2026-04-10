import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../state/AuthContext.jsx";

export default function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const user = await login(email, password);
      if (loc.state?.from) {
        nav(loc.state.from);
      } else if (user.role === "STUDENT") {
        nav("/student");
      } else if (user.role === "ADMIN") {
        nav("/admin");
      } else {
        nav("/super-admin?tab=analytics");
      }
    } catch (err) {
      setError(err.message || "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-layout">
      <div className="card auth-showcase">
        <div className="auth-badge">Campus Digital Complaint Management</div>
        <h1 className="auth-title">Faster complaint handling with transparency for students, admins, and super admins.</h1>
        <p className="auth-copy">
          Track complaint lifecycles, verify resolutions with proof, escalate unresolved issues, and monitor campus-wide response performance from one platform.
        </p>
        <div className="auth-feature-grid">
          <div className="auth-feature-card">
            <strong>Structured workflow</strong>
            <span>From new complaint to verified closure with proof and audit logs.</span>
          </div>
          <div className="auth-feature-card">
            <strong>Role-based actions</strong>
            <span>Students, department admins, and super admins each get the right workspace.</span>
          </div>
          <div className="auth-feature-card">
            <strong>SLA visibility</strong>
            <span>Highlight overdue complaints and make escalations visible immediately.</span>
          </div>
        </div>
      </div>

      <div className="card auth-card auth-surface">
        <div className="auth-form-header">
          <div className="auth-badge">Welcome back</div>
          <h2 style={{ margin: 0 }}>Sign in to your workspace</h2>
          <p className="muted auth-helper">Use your email and password to access your complaint dashboard.</p>
        </div>
        <form onSubmit={onSubmit} className="auth-form">
          <div>
            <label>Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </div>
          <div>
            <label>Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required minLength={8} />
          </div>
          {error ? <div className="error">{error}</div> : null}
          <button className="primary" disabled={busy}>
            {busy ? "Signing in..." : "Login"}
          </button>
        </form>
        <div className="muted auth-footer">
          No account? <Link to="/register">Register as a student</Link>
        </div>
      </div>
    </div>
  );
}
