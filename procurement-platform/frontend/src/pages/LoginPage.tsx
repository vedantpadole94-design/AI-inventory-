/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/LoginPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Authentication & Role Selection Gateway
 * WHY: Provides standard JWT authentication and 1-click demo role logins
 *      (Owner, Manager, Data Analyst, Worker) for effortless project evaluation.
 * USED BY: frontend/src/routes/index.tsx
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Imports and Setup
// ═══════════════════════════════════════════════════════════════════

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Layers, ShieldCheck, UserCheck, Eye, EyeOff, Sparkles, ArrowRight } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { authApi } from '@/services/api';
import { UserRole } from '@/types';
import { Button } from '@/design-system/components/Button';
import { Input } from '@/design-system/components/Input';
import { Badge } from '@/design-system/components/Badge';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('owner@smartprocure.ai');
  const [password, setPassword] = useState('Admin@123');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const { setAuth, switchDemoRole } = useAuthStore();
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const res = await authApi.login(email, password);
      setAuth(res.user, res.access_token);
      toast.success(`Welcome back, ${res.user.full_name}`);
      navigate('/dashboard');
    } catch (err: any) {
      toast.error('Authentication Failed', { description: err.message });
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickDemoLogin = async (role: UserRole) => {
    setIsLoading(true);
    try {
      await switchDemoRole(role);
      toast.success(`Logged in as ${role}`);
      navigate('/dashboard');
    } catch (err: any) {
      toast.error('Demo switch failed', { description: err.message });
    } finally {
      setIsLoading(false);
    }
  };

  const demoAccounts: Array<{
    role: UserRole;
    name: string;
    desc: string;
    variant: 'indigo' | 'blue' | 'emerald' | 'zinc';
  }> = [
    {
      role: 'OWNER',
      name: 'Owner (Admin)',
      desc: 'Full access, edit permissions, approval queue, user settings.',
      variant: 'indigo',
    },
    {
      role: 'MANAGER',
      name: 'Manager',
      desc: 'Operations view, CSV upload, proposes edit requests to Owner.',
      variant: 'blue',
    },
    {
      role: 'DATA_ANALYST',
      name: 'Data Analyst',
      desc: 'Read-only access to all analytics, forecasting & AI Copilot.',
      variant: 'emerald',
    },
    {
      role: 'WORKER',
      name: 'Worker',
      desc: 'Restricted access: Inventory/Stock counts only.',
      variant: 'zinc',
    },
  ];

  return (
    <div className="min-h-screen w-screen bg-[#FAFAF9] flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      {/* Brand Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex w-12 h-12 rounded-xl bg-[#4F46E5] items-center justify-center text-white shadow-card mb-3">
          <Layers className="w-6 h-6" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-zinc-900">SmartProcure AI</h2>
        <p className="mt-1 text-xs text-zinc-500">
          Intelligent Procurement &amp; Supplier Analytics Platform
        </p>
        <p className="text-[11px] font-mono text-zinc-400 mt-1">
          VIT Pune • Group 12 • Guide: Prof. Amruta Mankawade
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-lg">
        {/* Main Login Card */}
        <div className="bg-white py-8 px-6 shadow-card border border-zinc-200/80 rounded-2xl sm:px-10">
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
                placeholder="••••••••"
                required
              />
              <button
                type="button"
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

          {/* 1-Click Role Switcher Demo Cards */}
          <div className="mt-8 pt-6 border-t border-zinc-100">
            <div className="flex items-center gap-1.5 mb-3">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                1-Click Demo Evaluation Roles
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {demoAccounts.map((account) => (
                <button
                  key={account.role}
                  type="button"
                  onClick={() => handleQuickDemoLogin(account.role)}
                  className="p-3 text-left rounded-xl border border-zinc-200/80 bg-zinc-50/50 hover:bg-zinc-100/70 hover:border-zinc-300 transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-zinc-900 group-hover:text-indigo-600 transition-colors">
                      {account.name}
                    </span>
                    <Badge variant={account.variant} size="sm">
                      {account.role === 'DATA_ANALYST' ? 'ANALYST' : account.role}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-zinc-500 line-clamp-2 leading-relaxed">
                    {account.desc}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
