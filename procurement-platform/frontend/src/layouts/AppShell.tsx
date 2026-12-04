/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/layouts/AppShell.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Global Application Layout Shell (Sidebar, Header, Main Content)
 * WHY: Provides unified navigation with role-aware menu filtering,
 *      smooth Framer Motion layoutId tab sliding, fast demo role switching,
 *      and academic attribution metadata.
 * USED BY: All protected application routes
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Imports and Setup
// ═══════════════════════════════════════════════════════════════════

import React from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Boxes,
  Truck,
  ShoppingCart,
  BarChart3,
  TrendingUp,
  ShieldAlert,
  Bot,
  UploadCloud,
  ShieldCheck,
  Settings,
  LogOut,
  ChevronRight,
  Sparkles,
  Layers,
  GraduationCap
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { UserRole } from '@/types';
import { Badge } from '@/design-system/components/Badge';
import { Button } from '@/design-system/components/Button';
import { pageTransition } from '@/lib/motion/presets';

interface NavItemConfig {
  label: string;
  path: string;
  icon: React.ReactNode;
  roles: UserRole[];
  badge?: string;
}

const NAV_ITEMS: NavItemConfig[] = [
  {
    label: 'Dashboard',
    path: '/dashboard',
    icon: <LayoutDashboard className="w-4 h-4" />,
    roles: ['OWNER', 'MANAGER', 'DATA_ANALYST', 'WORKER'],
  },
  {
    label: 'Inventory & Stock',
    path: '/inventory',
    icon: <Boxes className="w-4 h-4" />,
    roles: ['OWNER', 'MANAGER', 'DATA_ANALYST', 'WORKER'],
  },
  {
    label: 'Suppliers',
    path: '/suppliers',
    icon: <Truck className="w-4 h-4" />,
    roles: ['OWNER', 'MANAGER', 'DATA_ANALYST'],
  },
  {
    label: 'Purchase Orders',
    path: '/orders',
    icon: <ShoppingCart className="w-4 h-4" />,
    roles: ['OWNER', 'MANAGER', 'DATA_ANALYST'],
  },
  {
    label: 'Analytics',
    path: '/analytics',
    icon: <BarChart3 className="w-4 h-4" />,
    roles: ['OWNER', 'MANAGER', 'DATA_ANALYST'],
  },
  {
    label: 'ML Forecasting',
    path: '/forecasting',
    icon: <TrendingUp className="w-4 h-4" />,
    roles: ['OWNER', 'MANAGER', 'DATA_ANALYST'],
    badge: '7 Models',
  },
  {
    label: 'Risk Matrix',
    path: '/risk',
    icon: <ShieldAlert className="w-4 h-4" />,
    roles: ['OWNER', 'MANAGER', 'DATA_ANALYST'],
  },
  {
    label: 'AI Copilot',
    path: '/copilot',
    icon: <Bot className="w-4 h-4" />,
    roles: ['OWNER', 'MANAGER', 'DATA_ANALYST'],
    badge: 'Nemotron',
  },
  {
    label: 'CSV Upload & Blend',
    path: '/upload',
    icon: <UploadCloud className="w-4 h-4" />,
    roles: ['OWNER', 'MANAGER'],
  },
  {
    label: 'Admin & Approvals',
    path: '/admin',
    icon: <ShieldCheck className="w-4 h-4" />,
    roles: ['OWNER'],
    badge: 'Owner',
  },
  {
    label: 'Settings',
    path: '/settings',
    icon: <Settings className="w-4 h-4" />,
    roles: ['OWNER'],
  },
];


// ═══════════════════════════════════════════════════════════════════
// SECTION: Layout Component
// ═══════════════════════════════════════════════════════════════════

export const AppShell: React.FC = () => {
  const { user, logout, switchDemoRole } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) return null;

  // Filter navigation items by current user role
  const visibleNavItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  const roleColors: Record<UserRole, 'indigo' | 'emerald' | 'blue' | 'zinc'> = {
    OWNER: 'indigo',
    MANAGER: 'blue',
    DATA_ANALYST: 'emerald',
    WORKER: 'zinc',
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#FAFAF9]">
      {/* ─── SIDEBAR ─── */}
      <aside className="w-64 border-r border-zinc-200/80 bg-white flex flex-col justify-between shrink-0 select-none">
        <div>
          {/* Logo Brand Header */}
          <div className="h-16 px-5 flex items-center gap-3 border-b border-zinc-100">
            <div className="w-8 h-8 rounded-lg bg-[#4F46E5] flex items-center justify-center text-white shadow-xs">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight text-zinc-900 flex items-center gap-1.5">
                SmartProcure AI
                <span className="text-[10px] font-mono bg-indigo-50 text-indigo-700 px-1 rounded border border-indigo-200/50">
                  v1.0
                </span>
              </h1>
              <p className="text-[11px] text-zinc-400 font-normal">Intelligent Analytics</p>
            </div>
          </div>

          {/* User Profile Card with Role Badge */}
          <div className="p-3 mx-3 my-3 rounded-xl bg-zinc-50/80 border border-zinc-200/60">
            <div className="flex items-center justify-between">
              <div className="truncate pr-2">
                <p className="text-xs font-semibold text-zinc-900 truncate">{user.full_name}</p>
                <p className="text-[11px] text-zinc-400 truncate">{user.email}</p>
              </div>
              <Badge variant={roleColors[user.role]} size="sm">
                {user.role}
              </Badge>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="px-3 space-y-1 mt-1">
            {visibleNavItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    `relative flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                      isActive
                        ? 'text-indigo-700 font-semibold'
                        : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100/70'
                    }`
                  }
                >
                  <div className="flex items-center gap-2.5 z-10">
                    <span className={isActive ? 'text-indigo-600' : 'text-zinc-400'}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </div>

                  {item.badge && (
                    <span className="z-10 text-[10px] font-mono bg-zinc-100 text-zinc-600 px-1.5 py-0.5 rounded border border-zinc-200/70">
                      {item.badge}
                    </span>
                  )}

                  {/* Active Sliding Indicator with Framer Motion layoutId */}
                  {isActive && (
                    <motion.div
                      layoutId="activeNavIndicator"
                      className="absolute inset-0 bg-indigo-50/90 rounded-lg border border-indigo-100"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* ─── SIDEBAR FOOTER & ATTRIBUTION ─── */}
        <div className="p-3 border-t border-zinc-100 space-y-2">
          {/* Academic Attribution Badge */}
          <div className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200/50">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-700 mb-0.5">
              <GraduationCap className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>VIT Pune | Group 12</span>
            </div>
            <p className="text-[10px] text-zinc-400">Guide: Prof. Amruta Mankawade</p>
          </div>

          {/* Logout Button */}
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-zinc-500 hover:text-rose-600 hover:bg-rose-50/70 rounded-lg transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-zinc-300" />
          </button>
        </div>
      </aside>

      {/* ─── MAIN CONTENT CONTAINER ─── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Executive App Bar */}
        <header className="h-16 px-6 bg-white border-b border-zinc-200/80 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold text-zinc-900 tracking-tight">
              {visibleNavItems.find((n) => n.path === location.pathname)?.label || 'SmartProcure AI'}
            </h2>
          </div>

          {/* 1-Click Interactive Demo Role Switcher */}
          <div className="flex items-center gap-2">
            <div className="hidden md:flex items-center gap-1 text-[11px] text-zinc-400 font-mono mr-1">
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>Demo Role Switcher:</span>
            </div>
            {(['OWNER', 'MANAGER', 'DATA_ANALYST', 'WORKER'] as UserRole[]).map((r) => (
              <button
                key={r}
                onClick={() => switchDemoRole(r)}
                className={`text-[11px] px-2.5 py-1 rounded-md font-mono transition-all cursor-pointer ${
                  user.role === r
                    ? 'bg-zinc-900 text-white font-semibold shadow-xs'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                }`}
              >
                {r === 'DATA_ANALYST' ? 'ANALYST' : r}
              </button>
            ))}
          </div>
        </header>

        {/* Scrollable View Area with Smooth Page Transition */}
        <main className="flex-1 overflow-y-auto p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              variants={pageTransition}
              initial="initial"
              animate="animate"
              exit="exit"
              className="max-w-7xl mx-auto"
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};
