/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/layouts/AppShell.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Global Enterprise SaaS Shell (Collapsible Sidebar, Mobile Drawer,
 *          Top Bar with Breadcrumbs, Search Jump, Notifications, Theme & Profile)
 * ═══════════════════════════════════════════════════════════════════
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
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
  Sparkles,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Bell,
  Search,
  Sun,
  Moon,
  ChevronRight,
  AlertTriangle,
  Database,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useThemeStore } from '@/store/themeStore';
import { inventoryApi } from '@/services/api';
import { UserRole } from '@/types';
import { Badge } from '@/design-system/components/Badge';
import { pageTransition } from '@/lib/motion/presets';
import { getRoleLabel } from '@/lib/permissions';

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
    icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
    roles: ['OWNER', 'MANAGER', 'DATA_ANALYST', 'WORKER'],
  },
  {
    label: 'Suppliers',
    path: '/suppliers',
    icon: <Truck className="w-4 h-4 shrink-0" />,
    roles: ['OWNER', 'MANAGER', 'DATA_ANALYST'],
  },
  {
    label: 'Purchase Orders',
    path: '/orders',
    icon: <ShoppingCart className="w-4 h-4 shrink-0" />,
    roles: ['OWNER', 'MANAGER', 'DATA_ANALYST', 'WORKER'],
  },
  {
    label: 'Inventory',
    path: '/inventory',
    icon: <Boxes className="w-4 h-4 shrink-0" />,
    roles: ['OWNER', 'MANAGER', 'DATA_ANALYST', 'WORKER'],
  },
  {
    label: 'Risk Intelligence',
    path: '/risk',
    icon: <ShieldAlert className="w-4 h-4 shrink-0" />,
    roles: ['OWNER', 'MANAGER', 'DATA_ANALYST'],
  },
  {
    label: 'Forecasting',
    path: '/forecasting',
    icon: <TrendingUp className="w-4 h-4 shrink-0" />,
    roles: ['OWNER', 'MANAGER', 'DATA_ANALYST'],
    badge: 'ML',
  },
  {
    label: 'Analytics',
    path: '/analytics',
    icon: <BarChart3 className="w-4 h-4 shrink-0" />,
    roles: ['OWNER', 'MANAGER', 'DATA_ANALYST'],
  },
  {
    label: 'AI Copilot',
    path: '/copilot',
    icon: <Bot className="w-4 h-4 shrink-0" />,
    roles: ['OWNER', 'MANAGER', 'DATA_ANALYST', 'WORKER'],
  },
  {
    label: 'CSV Blend',
    path: '/upload',
    icon: <UploadCloud className="w-4 h-4 shrink-0" />,
    roles: ['OWNER', 'MANAGER'],
  },
  {
    label: 'Administration',
    path: '/admin',
    icon: <ShieldCheck className="w-4 h-4 shrink-0" />,
    roles: ['OWNER'],
  },
  {
    label: 'Settings',
    path: '/settings',
    icon: <Settings className="w-4 h-4 shrink-0" />,
    roles: ['OWNER'],
  },
];

export const AppShell: React.FC = () => {
  const { user, logout, switchDemoRole } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const quickSearchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        quickSearchRef.current?.focus();
      }
      if (event.key === 'Escape') {
        setQuickQuery('');
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  const { data: invAlerts } = useQuery({
    queryKey: ['shell-alerts'],
    queryFn: () => inventoryApi.getRecommendations(),
    enabled: !!user,
    staleTime: 60000,
  });

  if (!user) return null;

  const visibleNavItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  const roleColors: Record<UserRole, 'indigo' | 'emerald' | 'blue' | 'zinc'> = {
    OWNER: 'indigo',
    MANAGER: 'blue',
    DATA_ANALYST: 'emerald',
    WORKER: 'zinc',
  };

  const currentNav = visibleNavItems.find((n) => location.pathname.startsWith(n.path));
  const pageTitle = location.pathname.startsWith('/suppliers/')
    ? 'Supplier Profile'
    : currentNav?.label || 'SmartProcure AI';

  const quickMatches = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return [];
    return visibleNavItems.filter((item) => item.label.toLowerCase().includes(q));
  }, [quickQuery, visibleNavItems]);

  const alertCount = invAlerts?.length || 0;

  const renderSidebarContent = (isMobile: boolean = false) => (
    <div className="app-sidebar flex flex-col h-full justify-between">
      <div>
        {/* Brand Header */}
        <div className="h-[76px] px-4 flex items-center justify-between border-b border-zinc-100">
          <Link to="/dashboard" className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-500 flex items-center justify-center text-white shadow-xs shrink-0 ring-1 ring-white/15">
              <Layers className="w-4 h-4" />
            </div>
            {(!collapsed || isMobile) && (
              <div className="truncate">
                <h1 className="brand-title text-[11px] font-bold flex items-center gap-1.5">
                  SMARTPROCURE
                </h1>
                <p className="brand-caption text-[8px] font-medium mt-1">AI PROCUREMENT INTELLIGENCE</p>
              </div>
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100"
              aria-label="Close navigation menu"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 hidden lg:flex"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="px-3 space-y-1 mt-5" aria-label="Primary Navigation">
          {visibleNavItems.map((item, index) => {
            const section = item.label === 'Dashboard' ? 'WORKSPACE' : item.label === 'Suppliers' ? 'PROCUREMENT' : item.label === 'Risk Intelligence' ? 'INTELLIGENCE' : item.label === 'CSV Blend' || item.label === 'Administration' ? 'ADMINISTRATION' : null;
            const isActive = location.pathname === item.path || (item.path === '/suppliers' && location.pathname.startsWith('/suppliers/'));
            return (
              <React.Fragment key={item.path}>
              {section && (!collapsed || isMobile) && <p className={`px-3 ${index === 0 ? 'mt-0' : 'mt-5'} mb-2 text-[9px] font-semibold tracking-[.16em] text-slate-500`}>{section}</p>}
              <NavLink
                to={item.path}
                onClick={() => setMobileOpen(false)}
                title={collapsed && !isMobile ? item.label : undefined}
                aria-label={item.label}
                className={`nav-item relative flex items-center justify-between px-3 py-2.5 rounded-lg text-[12px] font-medium transition-colors ${isActive ? 'is-active font-semibold' : ''}`}
              >
                <div className="flex items-center gap-2.5 z-10 min-w-0">
                  <span className="nav-icon">
                    {item.icon}
                  </span>
                  {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                </div>

                {(!collapsed || isMobile) && item.badge && (
                  <span className="z-10 text-[10px] font-mono bg-zinc-100 text-zinc-600 px-1.5 py-0.5 rounded border border-zinc-200/70">
                    {item.badge}
                  </span>
                )}

                {isActive && (
                  <motion.div
                    layoutId={isMobile ? 'activeNavMobile' : 'activeNavIndicator'}
                    className="nav-active-bg absolute inset-0 rounded-lg border"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
              </NavLink>
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      {/* Bottom Synthetic Data Disclosure + Role Card */}
      <div className="p-3 space-y-2 border-t border-zinc-100">
        {(!collapsed || isMobile) && (
          <div className="sidebar-card px-2.5 py-2 rounded-lg border text-[10px] flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <span className="leading-tight">Synthetic academic dataset active</span>
          </div>
        )}
        <div className={`sidebar-user p-2.5 rounded-xl border flex items-center ${collapsed && !isMobile ? 'justify-center' : 'justify-between'}`}>
          {(!collapsed || isMobile) ? (
            <>
              <div className="truncate pr-2">
                <p className="text-xs font-semibold text-zinc-900 truncate">{user.full_name}</p>
                <p className="text-[10px] text-zinc-400 truncate">{user.email}</p>
              </div>
              <Badge variant={roleColors[user.role]} size="sm">
                {getRoleLabel(user.role)}
              </Badge>
            </>
          ) : (
            <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-semibold" title={`${user.full_name} (${user.role})`}>
              {user.full_name.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="app-shell flex h-[100dvh] w-full overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className={`app-sidebar ${collapsed ? 'w-16' : 'w-[258px]'} hidden lg:flex border-r flex-col shrink-0 select-none transition-all duration-200`}>
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-zinc-900/40" onClick={() => setMobileOpen(false)} />
          <aside className="app-sidebar relative w-64 max-w-[80vw] border-r z-10 flex flex-col">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Executive Bar */}
        <header className="app-topbar h-[68px] px-4 sm:px-7 border-b flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-zinc-600 hover:bg-zinc-100"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1 text-[11px] text-zinc-400">
                <span>SmartProcure</span>
                <ChevronRight className="w-3 h-3" />
                {location.pathname.startsWith('/suppliers/') && (
                  <>
                    <Link to="/suppliers" className="hover:text-zinc-700">Suppliers</Link>
                    <ChevronRight className="w-3 h-3" />
                  </>
                )}
                <span className="text-zinc-600 font-medium truncate">{pageTitle}</span>
              </div>
              <h2 className="text-sm font-semibold text-zinc-900 tracking-tight truncate">{pageTitle}</h2>
            </div>
          </div>

          {/* Quick Jump + Demo Switcher + Notifications + Theme + Profile */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Quick Nav Search */}
            <div className="relative hidden md:block w-48">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
              <input
                ref={quickSearchRef}
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Search workspace..."
                aria-label="Quick navigation search"
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 pl-8 pr-10 py-2 text-xs text-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-600"
              />
              <kbd className="pointer-events-none absolute right-2 top-[7px] rounded border border-zinc-200 bg-white px-1 py-0.5 text-[9px] font-mono text-zinc-400">⌘K</kbd>
              {quickMatches.length > 0 && (
                <div className="absolute left-0 right-0 mt-1 bg-white border border-zinc-200 rounded-xl shadow-lg z-40 py-1">
                  {quickMatches.map((m) => (
                    <button
                      key={m.path}
                      type="button"
                      onClick={() => {
                        navigate(m.path);
                        setQuickQuery('');
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-zinc-700 hover:bg-indigo-50 hover:text-indigo-700 flex items-center gap-2"
                    >
                      {m.icon}
                      <span>{m.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Demo Role Switcher */}
            <div className="hidden xl:flex items-center gap-1 border-r border-zinc-200 pr-3">
              <Sparkles className="w-3 h-3 text-amber-500 mr-0.5" />
              {(['OWNER', 'MANAGER', 'DATA_ANALYST', 'WORKER'] as UserRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => switchDemoRole(r)}
                  className={`text-[10px] px-2 py-1 rounded-md font-mono transition-all cursor-pointer ${
                    user.role === r
                      ? 'bg-zinc-900 text-white font-semibold'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                  }`}
                >
                  {getRoleLabel(r).toUpperCase()}
                </button>
              ))}
            </div>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  setProfileOpen(false);
                }}
                className="relative p-2 rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {alertCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono flex items-center justify-center">
                    {alertCount > 9 ? '9+' : alertCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white border border-zinc-200 rounded-xl shadow-lg z-40 p-3">
                  <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
                    <span className="text-xs font-semibold text-zinc-900">Operational Alerts</span>
                    <Badge variant={alertCount > 0 ? 'rose' : 'emerald'} size="sm">{alertCount} active</Badge>
                  </div>
                  <div className="max-h-60 overflow-y-auto divide-y divide-zinc-100 mt-1">
                    {alertCount > 0 ? (
                      invAlerts!.slice(0, 5).map((a: any) => (
                        <button
                          key={a.inventory_id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            navigate('/inventory');
                          }}
                          className="w-full text-left py-2 flex items-start gap-2 hover:bg-zinc-50 rounded px-1"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-zinc-900 truncate">{a.item_name}</p>
                            <p className="text-[10px] text-zinc-500">
                              Stock {a.current_stock} &le; ROP {a.reorder_point} ({a.status})
                            </p>
                          </div>
                        </button>
                      ))
                    ) : (
                      <p className="py-4 text-center text-xs text-zinc-500">All inventory levels healthy.</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
              aria-label="Toggle light/dark theme"
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {/* Profile Dropdown & Logout */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(!profileOpen);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-zinc-100 transition-colors"
                aria-label="Profile menu"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                  {user.full_name.trim().charAt(0).toUpperCase()}
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-xs font-medium text-zinc-900 leading-tight">{user.full_name}</p>
                  <p className="text-[10px] font-mono text-zinc-500">{getRoleLabel(user.role)}</p>
                </div>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white border border-zinc-200 rounded-xl shadow-lg z-40 p-2">
                  <div className="px-2.5 py-2 border-b border-zinc-100">
                    <p className="text-xs font-semibold text-zinc-900">{user.full_name}</p>
                    <p className="text-[11px] text-zinc-500 truncate">{user.email}</p>
                    <div className="mt-1.5">
                      <Badge variant={roleColors[user.role]} size="sm">{user.role}</Badge>
                    </div>
                  </div>
                  {user.role === 'OWNER' && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate('/settings');
                      }}
                      className="w-full text-left px-2.5 py-2 mt-1 rounded-lg text-xs text-zinc-700 hover:bg-zinc-100 flex items-center gap-2"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      Platform Settings
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      setProfileOpen(false);
                      await logout();
                      navigate('/login');
                    }}
                    className="w-full text-left px-2.5 py-2 mt-1 rounded-lg text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Main Content */}
        <main className="app-content flex-1 overflow-y-auto p-4 sm:p-7">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              variants={pageTransition}
              initial="initial"
              animate="animate"
              exit="exit"
              className="max-w-[1440px] mx-auto"
            >
              <React.Suspense fallback={<div className="flex min-h-72 items-center justify-center text-xs text-zinc-500">Loading workspace…</div>}>
                <Outlet />
              </React.Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};
