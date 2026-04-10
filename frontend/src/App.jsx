import React, { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./state/AuthContext.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import StudentDashboard from "./pages/StudentDashboard.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import SuperAdminDashboard from "./pages/SuperAdminDashboard.jsx";
import ComplaintDetailPage from "./pages/ComplaintDetailPage.jsx";
import TopBar from "./components/TopBar.jsx";
import { scrollToHash } from "./utils/hashNavigation.js";

function ScrollToHash() {
  const location = useLocation();

  useEffect(() => {
    if (!location.hash) return;

    const frame = window.requestAnimationFrame(() => {
      scrollToHash(location.hash);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [location.hash, location.pathname, location.search]);

  return null;
}

function HomeRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === "STUDENT") return <Navigate to="/student" replace />;
  if (user.role === "ADMIN") return <Navigate to="/admin" replace />;
  return <Navigate to="/super-admin?tab=analytics" replace />;
}

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="container">Loading...</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return children;
}

function RequireRole({ roles, children }) {
  const { user } = useAuth();
  if (!user) return null;
  if (!roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function Shell({ children }) {
  const { user } = useAuth();
  return (
    <div className={`container app-shell ${user ? "with-topbar" : "without-topbar"}`}>
      <ScrollToHash />
      {user ? <TopBar /> : null}
      <main className="page-content">{children}</main>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <Shell>
            <HomeRedirect />
          </Shell>
        }
      />
      <Route
        path="/login"
        element={
          <Shell>
            <LoginPage />
          </Shell>
        }
      />
      <Route
        path="/register"
        element={
          <Shell>
            <RegisterPage />
          </Shell>
        }
      />

      <Route
        path="/student"
        element={
          <RequireAuth>
            <RequireRole roles={["STUDENT"]}>
              <Shell>
                <StudentDashboard />
              </Shell>
            </RequireRole>
          </RequireAuth>
        }
      />
      <Route
        path="/admin"
        element={
          <RequireAuth>
            <RequireRole roles={["ADMIN", "SUPER_ADMIN"]}>
              <Shell>
                <AdminDashboard />
              </Shell>
            </RequireRole>
          </RequireAuth>
        }
      />
      <Route
        path="/super-admin"
        element={
          <RequireAuth>
            <RequireRole roles={["SUPER_ADMIN"]}>
              <Shell>
                <SuperAdminDashboard />
              </Shell>
            </RequireRole>
          </RequireAuth>
        }
      />
      <Route
        path="/complaints/:id"
        element={
          <RequireAuth>
            <Shell>
              <ComplaintDetailPage />
            </Shell>
          </RequireAuth>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
