import { createContext, useContext, useEffect, useState } from "react";
import { authApi } from "../api/authApi";

const STORAGE_KEY = "synthesis_homeo_auth";
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      if (auth?.token) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, [auth]);

  function clearAuth() {
    setAuth(null);
  }

  async function login(email, password) {
    const data = await authApi.login({ email, password });
    setAuth(data);
    return data;
  }

  async function sendRegistrationOtp(email) {
    return authApi.sendStudentOtp(email);
  }

  async function verifyAndRegisterStudent(payload) {
    const data = await authApi.verifyAndRegisterStudent(payload);
    setAuth(data);
    return data;
  }

  async function createTeacher(payload) {
    if (!auth?.token) throw new Error("Admin token missing");
    return authApi.createTeacher(payload, auth.token);
  }

  async function checkSession() {
    if (!auth?.token) throw new Error("Not authenticated");
    try {
      return await authApi.getMe(auth.token);
    } catch (err) {
      if (err.status === 401) {
        clearAuth();
      }
      throw err;
    }
  }

  async function logout() {
    try {
      if (auth?.token) {
        await authApi.logout(auth.token);
      }
    } finally {
      clearAuth();
    }
  }

  return (
    <AuthContext.Provider
      value={{
        auth,
        isAuthenticated: Boolean(auth?.token),
        login,
        sendRegistrationOtp,
        verifyAndRegisterStudent,
        createTeacher,
        checkSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
