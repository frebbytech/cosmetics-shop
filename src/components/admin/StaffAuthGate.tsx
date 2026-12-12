'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { ArrowLeft, KeyRound, Lock, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import type { UserRole } from '@/lib/auth';

interface StaffAuthGateProps {
  allowedRoles: UserRole[];
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function StaffAuthGate({
  allowedRoles,
  title,
  subtitle,
  children,
}: StaffAuthGateProps) {
  const { user, adminConfigured, loading, setSessionUser, logout } = useAuth();
  const [mode, setMode] = useState<'login' | 'claim'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading) {
      setMode(adminConfigured ? 'login' : 'claim');
    }
  }, [loading, adminConfigured]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4">
        <div className="rounded-2xl border border-[#E6E6E6] bg-white px-8 py-6 text-base font-medium text-[#5B5B5B]">
          Verifying staff session...
        </div>
      </div>
    );
  }

  if (user && allowedRoles.includes(user.role)) {
    return <>{children}</>;
  }

  if (user && !allowedRoles.includes(user.role)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4">
        <div className="w-full max-w-md rounded-2xl border border-[#E6E6E6] bg-white p-8 shadow-sm">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFEFF2] text-[#EE2D7A]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-5 font-sans-ui text-2xl font-bold text-[#0C0C0C]">
            Staff Authorization Required
          </h1>
          <p className="mt-2 text-base text-[#5B5B5B]">
            You are currently signed in as <strong>{user.email}</strong> ({user.role}). This
            workspace requires {allowedRoles.join(' or ')} permissions.
          </p>

          <div className="mt-6 flex flex-col gap-3">
            {user.role === 'cashier' && (
              <Link
                href="/admin/pos"
                className="flex items-center justify-center rounded-xl bg-[#EE2D7A] px-4 py-3 text-base font-bold text-white hover:bg-[#0C0C0C]"
              >
                Open POS
              </Link>
            )}
            <button
              type="button"
              onClick={logout}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#E6E6E6] bg-white px-4 py-3 text-base font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out & Switch Account</span>
            </button>
            <Link
              href="/"
              className="mt-1 inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-[#5B5B5B] hover:text-[#EE2D7A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Return to Storefront</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeMode = !adminConfigured && mode === 'claim' ? 'claim' : 'login';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload =
        activeMode === 'claim'
          ? { action: 'claim_admin', name: name.trim(), email: email.trim(), password }
          : { action: 'login', email: email.trim(), password };

      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.user) {
        setError(data.error || 'Authentication failed.');
        return;
      }
      setSessionUser(data.user, data.token ?? null);
      setPassword('');
    } catch {
      setError('Unable to reach authentication service.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4 py-12 font-sans-ui">
      <div className="w-full max-w-md rounded-2xl border border-[#E6E6E6] bg-white p-8 shadow-sm">
        <div className="flex items-center justify-between">
          <img loading="lazy" decoding="async"
            src="/assets/imgs/logo/logo.png"
            alt="BeauTen"
            className="h-8 w-auto object-contain"
            referrerPolicy="no-referrer"
          />
<div className="flex items-center gap-3">
<ThemeToggle className="theme-toggle--bordered" />
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#5B5B5B] hover:text-[#EE2D7A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Storefront</span>
          </Link>
</div>
        </div>

        <h1 className="mt-6 text-2xl font-bold text-[#0C0C0C]">{title}</h1>
        <p className="mt-1 text-base text-[#5B5B5B]">{subtitle}</p>

        {!adminConfigured && (
          <div className="mt-5 flex rounded-xl border border-[#E6E6E6] bg-[#FAF9F6] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('claim');
                setError(null);
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-bold transition-colors ${
                activeMode === 'claim' ? 'bg-[#0C0C0C] text-white' : 'text-[#5B5B5B]'
              }`}
            >
              First-time admin setup
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-bold transition-colors ${
                activeMode === 'login' ? 'bg-[#0C0C0C] text-white' : 'text-[#5B5B5B]'
              }`}
            >
              Staff sign in
            </button>
          </div>
        )}

        {activeMode === 'claim' && !adminConfigured && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#EE2D7A]/20 bg-[#FFEFF2]/70 p-3 text-sm text-[#0C0C0C]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#EE2D7A]" />
            <span>
              No administrator exists yet. Create the store owner account below to unlock the Admin
              Dashboard and POS register.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {activeMode === 'claim' && !adminConfigured && (
            <div>
              <label className="mb-1 block text-sm font-bold uppercase tracking-wider text-[#464646]">
                Store owner name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="BeauTen Store Admin"
                className="w-full rounded-xl border border-[#DADADA] px-3.5 py-2.5 text-base text-[#0C0C0C] focus:border-[#EE2D7A] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-bold uppercase tracking-wider text-[#464646]">
              Staff email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@beauten.store"
              className="w-full rounded-xl border border-[#DADADA] px-3.5 py-2.5 text-base text-[#0C0C0C] focus:border-[#EE2D7A] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-bold uppercase tracking-wider text-[#464646]">
              Password
            </label>
            <input
              type="password"
              required
              minLength={activeMode === 'claim' ? 6 : 4}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={activeMode === 'claim' ? 'Minimum 6 characters' : 'Enter password or bootstrap passcode'}
              className="w-full rounded-xl border border-[#DADADA] px-3.5 py-2.5 text-base text-[#0C0C0C] focus:border-[#EE2D7A] focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#EE2D7A] px-4 py-3 text-base font-bold text-white transition-colors hover:bg-[#0C0C0C] disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" />
            <span>
              {submitting
                ? 'Authenticating...'
                : activeMode === 'claim' && !adminConfigured
                  ? 'Create admin account'
                  : 'Sign In to Staff Workspace'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
