/**
 * Authentication context.
 *
 * Stores the JWT and the safe user object in localStorage.
 * Provides login, logout, and register helpers plus an isAuthenticated flag.
 *
 * Token key: 'lms_token'  — single source of truth, never hardcoded elsewhere.
 */
import { createContext, useContext, useEffect, useState } from 'react';

const TOKEN_KEY = 'lms_token';
const USER_KEY = 'lms_user';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  // Keep localStorage in sync whenever token/user change.
  useEffect(() => {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  }, [token]);

  useEffect(() => {
    if (user) {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_KEY);
    }
  }, [user]);

  /**
   * Store the JWT and user returned by POST /auth/login.
   * Expected shape: { accessToken: string, user: SafeUser }
   */
  function saveSession({ accessToken, user: safeUser }) {
    setToken(accessToken);
    setUser(safeUser);
  }

  function logout() {
    setToken(null);
    setUser(null);
  }

  const isAuthenticated = Boolean(token);

  return (
    <AuthContext.Provider
      value={{ token, user, isAuthenticated, saveSession, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/** Convenience hook — throws if used outside <AuthProvider>. */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>.');
  return ctx;
}
