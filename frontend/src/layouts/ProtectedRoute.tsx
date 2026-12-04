/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/layouts/ProtectedRoute.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Role-Based Route Guard Component
 * WHY: Verifies authentication and checks whether the user's role is
 *      allowed to view the route. Redirects unauthorized users to /dashboard
 *      with an informative toast message.
 * USED BY: frontend/src/routes/index.tsx
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Component Definition
// ═══════════════════════════════════════════════════════════════════

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuthStore } from '@/store/authStore';
import { UserRole } from '@/types';
import { Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowedRoles,
}) => {
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#FAFAF9] gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#4F46E5]" />
        <p className="text-xs font-mono text-zinc-500">Authenticating SmartProcure AI session...</p>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Check role authorization
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    toast.error('Access Restricted', {
      description: `Role '${user.role}' lacks permission to access this module. Redirected to Dashboard.`,
    });
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};
