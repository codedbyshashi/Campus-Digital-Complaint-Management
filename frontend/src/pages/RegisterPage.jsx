import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../state/AuthContext.jsx";

export default function RegisterPage() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await register(fullName, email, password);
      nav("/student");
    } catch (err) {
      setError(err.message || "Registration failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-layout">
      <div className="card auth-showcase">
        <div className="auth-badge">Student Registration</div>
        <h1 className="auth-title">Create your complaint portal account and report campus issues with proof.</h1>
        <p className="auth-copy">
          Submit hostel, lab, classroom, and infrastructure complaints, get notified on every update, and request super admin review if a resolution is not satisfactory.
        </p>
        <div className="auth-feature-grid">
          <div className="auth-feature-card">
            <strong>Upload evidence</strong>
            <span>Attach images or videos right from the start of your complaint.</span>
          </div>
          <div className="auth-feature-card">
            <strong>Track status live</strong>
            <span>See assignment, lifecycle movement, and proof-backed resolution updates.</span>
          </div>
          <div className="auth-feature-card">
            <strong>Escalate when needed</strong>
            <span>Request super admin review if the handling does not meet expectations.</span>
          </div>
        </div>
      </div>

      <div className="card auth-card auth-surface">
        <div className="auth-form-header">
          <div className="auth-badge">Get started</div>
          <h2 style={{ margin: 0 }}>Create a student account</h2>
          <p className="muted auth-helper">Use your college email so you can submit and track complaints securely.</p>
        </div>
        <form onSubmit={onSubmit} className="auth-form">
          <div>
            <label>Full name</label>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" required />
          </div>
          <div>
            <label>Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </div>
          <div>
            <label>Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required minLength={8} />
          </div>
          {error ? <div className="error">{error}</div> : null}
          <button className="primary" disabled={busy}>
            {busy ? "Creating..." : "Create account"}
          </button>
        </form>
        <div className="muted auth-footer">
          Already have an account? <Link to="/login">Login</Link>
        </div>
      </div>
    </div>
  );
}
