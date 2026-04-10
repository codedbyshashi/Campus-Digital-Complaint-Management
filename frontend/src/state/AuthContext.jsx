import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { apiFetch, postJson } from "../api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  async function refreshMe() {
    try {
      const me = await apiFetch("/api/auth/me");
      setUser(me);
    } catch (e) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshMe();
  }, []);

  async function login(email, password) {
    const res = await postJson("/api/auth/login", { email, password });
    setUser(res.user);
    return res.user;
  }

  async function register(fullName, email, password) {
    const res = await postJson("/api/auth/register", { fullName, email, password });
    setUser(res.user);
    return res.user;
  }

  async function logout() {
    await apiFetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  }

  const value = useMemo(() => ({ user, loading, login, register, logout, refreshMe }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

