/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/App.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Root Application Component
 * WHY: Provides TanStack Query client, BrowserRouter, Sonner toast notifications,
 *      and initializes auth state on startup.
 * USED BY: frontend/src/main.tsx
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Imports and Setup
// ═══════════════════════════════════════════════════════════════════

import React, { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { useAuthStore } from '@/store/authStore';
import { AppRoutes } from '@/routes';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 1000 * 60 * 2, // 2 minutes
    },
  },
});

export const App: React.FC = () => {
  const { checkAuth } = useAuthStore();

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AppRoutes />
        <Toaster
          position="bottom-right"
          richColors
          toastOptions={{
            style: {
              borderRadius: '12px',
              border: '1px solid #E4E4E7',
              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.08)',
              fontFamily: "'Inter', sans-serif",
              fontSize: '12px',
            },
          }}
        />
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;
