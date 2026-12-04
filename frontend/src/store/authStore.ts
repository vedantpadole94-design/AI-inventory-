/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/store/authStore.ts
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Global Authentication and RBAC Zustand Store
 * WHY: Maintains current session identity, JWT access tokens, active role,
 *      and session persistence without storing any passwords in frontend code.
 * ═══════════════════════════════════════════════════════════════════
 */

import { create } from 'zustand';
import { User, UserRole } from '@/types';
import { authApi } from '@/services/api';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setAuth: (user: User, token: string) => void;
  logout: () => Promise<void>;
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

  logout: async () => {
    const token = localStorage.getItem('smartprocure_token');
    if (token) {
      try {
        await authApi.logout();
      } catch {
        // Ignore network errors on logout cleanup
      }
    }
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
    try {
      const res = await authApi.demoLogin(role);
      get().setAuth(res.user, res.access_token);
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },
}));
