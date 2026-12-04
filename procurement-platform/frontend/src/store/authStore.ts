/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/store/authStore.ts
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Global Authentication and RBAC Zustand Store
 * WHY: Maintains current session identity, JWT access tokens, active role,
 *      and provides 1-click demo role switching for executive evaluations.
 * USED BY: ProtectedRoute, AppShell, LoginPage, all role-gated UI controls
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Store Definition
// ═══════════════════════════════════════════════════════════════════

import { create } from 'zustand';
import { User, UserRole } from '@/types';
import { authApi } from '@/services/api';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setAuth: (user: User, token: string) => void;
  logout: () => void;
  checkAuth: () => Promise<void>;
  switchDemoRole: (role: UserRole) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: localStorage.getItem('smartprocure_token'),
  isAuthenticated: !!localStorage.getItem('smartprocure_token'),
  isLoading: true,

  setAuth: (user: User, token: string) => {
    localStorage.setItem('smartprocure_token', token);
    set({ user, token, isAuthenticated: true, isLoading: false });
  },

  logout: () => {
    localStorage.removeItem('smartprocure_token');
    set({ user: null, token: null, isAuthenticated: false, isLoading: false });
  },

  checkAuth: async () => {
    const token = localStorage.getItem('smartprocure_token');
    if (!token) {
      set({ user: null, isAuthenticated: false, isLoading: false });
      return;
    }

    try {
      const user = await authApi.getMe();
      set({ user, isAuthenticated: true, isLoading: false });
    } catch {
      localStorage.removeItem('smartprocure_token');
      set({ user: null, token: null, isAuthenticated: false, isLoading: false });
    }
  },

  switchDemoRole: async (role: UserRole) => {
    set({ isLoading: true });
    const demoCredentials: Record<UserRole, { email: string; pass: string }> = {
      OWNER: { email: 'owner@smartprocure.ai', pass: 'Admin@123' },
      MANAGER: { email: 'manager@smartprocure.ai', pass: 'Manager@123' },
      DATA_ANALYST: { email: 'analyst@smartprocure.ai', pass: 'Analyst@123' },
      WORKER: { email: 'worker@smartprocure.ai', pass: 'Worker@123' },
    };

    const target = demoCredentials[role];
    try {
      const res = await authApi.login(target.email, target.pass);
      get().setAuth(res.user, res.access_token);
    } catch (err) {
      console.error(`Failed to switch demo role to ${role}:`, err);
      set({ isLoading: false });
    }
  },
}));
