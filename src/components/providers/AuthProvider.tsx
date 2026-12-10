'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { UserRole } from '@/lib/auth';

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: UserRole;
}

interface AuthContextValue {
  user: AuthUser | null;
  adminConfigured: boolean;
  loading: boolean;
  bearerToken: string | null;
  refreshSession: () => Promise<void>;
  setSessionUser: (user: AuthUser | null, token?: string | null) => void;
  logout: () => Promise<void>;
}

const TOKEN_STORAGE_KEY = 'beauten_staff_token';
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [adminConfigured, setAdminConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [bearerToken, setBearerToken] = useState<string | null>(null);

  const fetchSessionWithToken = useCallback(async (tokenOverride?: string | null) => {
    try {
      let token = tokenOverride;
      if (token === undefined && typeof window !== 'undefined') {
        token = window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
        if (token) setBearerToken(token);
      }

      const headers: HeadersInit = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch('/api/auth/session', { headers, cache: 'no-store' });
      const data = await res.json();
      if (res.ok) {
        setUser(data.user ?? null);
        setAdminConfigured(Boolean(data.adminConfigured));
        if (!data.user && typeof window !== 'undefined') {
          window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
          setBearerToken(null);
        }
      }
    } catch {
      // ignore network transient
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshSession = useCallback(async () => {
    await fetchSessionWithToken(bearerToken ?? undefined);
  }, [bearerToken, fetchSessionWithToken]);

  useEffect(() => {
    fetchSessionWithToken();
  }, [fetchSessionWithToken]);

  const setSessionUser = useCallback((nextUser: AuthUser | null, token?: string | null) => {
    setUser(nextUser);
    if (token !== undefined) {
      setBearerToken(token);
      if (typeof window !== 'undefined') {
        if (token) {
          window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
        } else {
          window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
        }
      }
    }
    if (nextUser?.role === 'admin') {
      setAdminConfigured(true);
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    });
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
    setUser(null);
    setBearerToken(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        adminConfigured,
        loading,
        bearerToken,
        refreshSession,
        setSessionUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
