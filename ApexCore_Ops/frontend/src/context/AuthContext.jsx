import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [employee, setEmployee] = useState(null);
  const [stepUpStatus, setStepUpStatus] = useState(null);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const res = await authService.me();
      const d = res.data;
      setUser(d.user);
      setEmployee(d.employee || null);
      setStepUpStatus(d.stepUpStatus || null);
      setMustChangePassword(Boolean(d.mustChangePassword));
      return d;
    } catch {
      setUser(null);
      setEmployee(null);
      setStepUpStatus(null);
      setMustChangePassword(false);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const login = async (identifier, password) => {
    const res = await authService.login({ identifier, password });
    const d = res.data;
    setUser(d.user);
    setEmployee(d.employee || null);
    setStepUpStatus(d.stepUpStatus || null);
    setMustChangePassword(Boolean(d.mustChangePassword));
    return d;
  };

  const register = async (payload) => {
    const res = await authService.register(payload);
    const d = res.data;
    setUser(d.user);
    setEmployee(d.employee || null);
    setStepUpStatus(d.stepUpStatus || null);
    setMustChangePassword(Boolean(d.mustChangePassword));
    return d;
  };

  const logout = async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
      setEmployee(null);
      setStepUpStatus(null);
      setMustChangePassword(false);
    }
  };

  const value = {
    user,
    employee,
    stepUpStatus,
    setStepUpStatus,
    mustChangePassword,
    setMustChangePassword,
    loading,
    isAuthenticated: Boolean(user),
    login,
    register,
    logout,
    refreshSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
