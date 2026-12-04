/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/LoginPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Authentication & Role Selection Gateway
 * WHY: Provides standard JWT authentication and demo-account selector cards
 *      that populate credentials fetched from backend demo mode (never
 *      hardcoding passwords in frontend source code) for review & submit.
 * ═══════════════════════════════════════════════════════════════════
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Layers, Eye, EyeOff, Sparkles, AlertCircle } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { authApi } from '@/services/api';
import { DemoAccountInfo, UserRole } from '@/types';
import { Button } from '@/design-system/components/Button';
import { Input } from '@/design-system/components/Input';
import { Badge } from '@/design-system/components/Badge';

const ROLE_DESCRIPTIONS: Record<UserRole, { label: string; desc: string; variant: 'indigo' | 'blue' | 'emerald' | 'zinc' }> = {
  OWNER: {
    label: 'Owner (Admin)',
    desc: 'Complete platform access, user management, settings, audit logs.',
    variant: 'indigo',
  },
  MANAGER: {
    label: 'Manager',
    desc: 'Manage suppliers, POs, inventory, approvals, forecasting & exports.',
    variant: 'blue',
  },
  DATA_ANALYST: {
    label: 'Data Analyst',
    desc: 'Read-only dashboards, ML predictions, risk & report exports.',
    variant: 'emerald',
  },
  WORKER: {
    label: 'Worker',
    desc: 'Warehouse inventory updates, operational order status tracking.',
    variant: 'zinc',
  },
};

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountInfo[]>([]);

  const { setAuth } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    authApi
      .getDemoAccounts()
      .then((res) => {
        if (active && res?.demo_mode && Array.isArray(res.accounts)) {
          setDemoAccounts(res.accounts);
        }
      })
      .catch(() => {
        // Demo endpoint disabled in production
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const res = await authApi.login(email.trim(), password);
      setAuth(res.user, res.access_token);
      toast.success(`Welcome back, ${res.user.full_name}`);
      navigate('/dashboard');
    } catch (err: any) {
      const msg = err.message || 'Invalid credentials';
      setErrorMessage(msg);
      toast.error('Authentication Failed', { description: msg });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectDemoAccount = (account: DemoAccountInfo) => {
    setErrorMessage(null);
    setEmail(account.email);
    setPassword(account.password);
    toast.info(`Populated ${ROLE_DESCRIPTIONS[account.role]?.label || account.role} credentials`, {
      description: 'Review the credentials below and click Sign In to Dashboard.',
    });
  };

  return (
    <main className="min-h-screen w-full bg-[#F6F7FB] dark:bg-[#0b1120] grid lg:grid-cols-[minmax(0,1fr)_minmax(480px,600px)]">
      <section className="hidden lg:flex relative overflow-hidden flex-col justify-between bg-[#111827] p-12 xl:p-16 text-white">
        <div className="absolute -right-28 -top-28 h-[500px] w-[500px] rounded-full border border-indigo-300/10" />
        <div className="absolute -right-12 -top-12 h-[360px] w-[360px] rounded-full border border-indigo-300/10" />
        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500"><Layers className="h-5 w-5" /></div>
          <div><p className="text-xs font-bold tracking-[.15em]">SMARTPROCURE</p><p className="mt-1 text-[9px] tracking-[.16em] text-slate-400">AI PROCUREMENT INTELLIGENCE</p></div>
        </div>
        <div className="relative max-w-xl py-12">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-300/20 bg-indigo-400/10 px-3 py-1.5 text-[11px] text-indigo-200"><Sparkles className="h-3.5 w-3.5" /> Intelligence for modern procurement</div>
          <h1 className="text-4xl font-semibold leading-tight tracking-[-.04em] xl:text-5xl">Make every purchasing decision with clarity.</h1>
          <p className="mt-5 max-w-lg text-sm leading-7 text-slate-300">Bring supplier performance, order activity, inventory health, and risk signals into one focused workspace.</p>
          <div className="mt-10 grid grid-cols-3 gap-3">
            {[['01', 'Supplier insight'], ['02', 'Operational control'], ['03', 'Grounded forecasts']].map(([n, label]) => <div key={n} className="rounded-xl border border-white/10 bg-white/[.04] p-4"><p className="font-mono text-[10px] text-indigo-300">{n}</p><p className="mt-2 text-xs font-medium text-slate-200">{label}</p></div>)}
          </div>
        </div>
        <p className="relative text-[10px] tracking-wide text-slate-500">SMARTPROCURE · INTELLIGENT PROCUREMENT OPERATIONS</p>
      </section>
      <section className="flex min-h-screen flex-col justify-center px-4 py-10 sm:px-8 lg:px-12 xl:px-16">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center lg:text-left">
        <div className="inline-flex w-12 h-12 rounded-xl bg-[#4F46E5] items-center justify-center text-white shadow-card mb-3">
          <Layers className="w-6 h-6" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-zinc-900">SmartProcure AI</h2>
        <p className="mt-1 text-xs text-zinc-500">
          AI Procurement Intelligence &amp; Supplier Analytics Platform
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="bg-white dark:bg-[#111a2b] py-8 px-6 shadow-card border border-zinc-200/80 rounded-2xl sm:px-10">
          {errorMessage && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleLogin}>
            <Input
              label="Enterprise Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@smartprocure.ai"
              required
            />

            <div className="relative">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-8 text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <Button type="submit" variant="primary" className="w-full mt-2" isLoading={isLoading}>
              Sign In to Dashboard
            </Button>
          </form>

          {demoAccounts.length > 0 && (
            <div className="mt-8 pt-6 border-t border-zinc-100">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Academic Demo Accounts
                  </h3>
                </div>
                <span className="text-[10px] font-mono text-zinc-400">Click to populate form</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {demoAccounts.map((account) => {
                  const meta = ROLE_DESCRIPTIONS[account.role];
                  const isSelected = email === account.email;
                  return (
                    <button
                      key={account.role}
                      type="button"
                      onClick={() => handleSelectDemoAccount(account)}
                      className={`p-3 text-left rounded-xl border transition-all cursor-pointer group ${
                        isSelected
                          ? 'border-indigo-500 bg-indigo-50/60'
                          : 'border-zinc-200/80 bg-zinc-50/50 hover:bg-zinc-100/70 hover:border-zinc-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-semibold text-zinc-900 group-hover:text-indigo-600 transition-colors">
                          {meta?.label || account.role}
                        </span>
                        <Badge variant={meta?.variant || 'zinc'} size="sm">
                          {account.role === 'DATA_ANALYST' ? 'ANALYST' : account.role}
                        </Badge>
                      </div>
                      <p className="text-[11px] font-mono text-zinc-500 truncate">{account.email}</p>
                      <p className="text-[10px] text-zinc-400 line-clamp-2 mt-1 leading-relaxed">
                        {meta?.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
      </section>
    </main>
  );
};
