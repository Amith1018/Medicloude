import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { tokenStore } from '@/services/api';
import { authApi } from '@/services/endpoints';

const AuthContext = createContext(null);

export const ROLE_HOME_ROUTES = {
  SUPER_ADMIN: '/super-admin',
  HOSPITAL_ADMIN: '/hospital-admin',
  DOCTOR: '/doctor',
  RECEPTIONIST: '/receptionist',
  LAB_TECHNICIAN: '/laboratory',
  PHARMACIST: '/pharmacist',
  ACCOUNTANT: '/accountant',
  PATIENT: '/patient',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [activeRole, setActiveRole] = useState(() => sessionStorage.getItem('mc_active_role') || null);
  const [activeHospitalId, setActiveHospitalId] = useState(() => {
    const raw = tokenStore.getHospitalId();
    return raw ? Number(raw) : null;
  });
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    const token = tokenStore.getAccess();
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await authApi.me();
      setUser(res.data.user);
      setActiveRole(res.data.active_role);
      setActiveHospitalId(res.data.active_hospital_id);
      if (res.data.active_role) sessionStorage.setItem('mc_active_role', res.data.active_role);
    } catch {
      tokenStore.clear();
      setUser(null);
      setActiveRole(null);
      setActiveHospitalId(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
    const handleExpired = () => {
      setUser(null);
      setActiveRole(null);
      setActiveHospitalId(null);
    };
    window.addEventListener('mc:session-expired', handleExpired);
    return () => window.removeEventListener('mc:session-expired', handleExpired);
  }, [loadSession]);

  const login = async (credentials) => {
    try {
      await authApi.csrf();
    } catch {
      // Non-fatal if CSRF endpoint unavailable in mocked tests
    }
    const res = await authApi.login(credentials);
    const data = res.data;
    tokenStore.setTokens(
      data.access_token,
      data.refresh_token,
      data.active_hospital_id,
      Boolean(data.cookie_auth)
    );
    sessionStorage.setItem('mc_active_role', data.active_role);
    setUser(data.user);
    setActiveRole(data.active_role);
    setActiveHospitalId(data.active_hospital_id);
    return data;
  };

  const logout = async () => {
    try {
      if (tokenStore.getAccess()) {
        await authApi.logout();
      }
    } catch {
      // Ignore network errors on logout
    } finally {
      tokenStore.clear();
      setUser(null);
      setActiveRole(null);
      setActiveHospitalId(null);
    }
  };

  const switchHospital = async (hospitalId) => {
    const res = await authApi.switchHospital(hospitalId);
    const data = res.data;
    tokenStore.setTokens(
      data.access_token,
      data.refresh_token,
      data.active_hospital_id,
      Boolean(data.cookie_auth)
    );
    sessionStorage.setItem('mc_active_role', data.active_role);
    setUser(data.user);
    setActiveRole(data.active_role);
    setActiveHospitalId(data.active_hospital_id);
    return data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        activeRole,
        activeHospitalId,
        loading,
        isAuthenticated: Boolean(user && activeRole),
        login,
        logout,
        switchHospital,
        refreshUser: loadSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
