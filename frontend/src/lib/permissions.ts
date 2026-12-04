/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/lib/permissions.ts
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Reusable Frontend RBAC Role-Permission Utilities
 * WHY: Mirrors backend ROLE_PERMISSIONS to control UI visibility cleanly
 *      (alongside mandatory backend enforcement).
 * ═══════════════════════════════════════════════════════════════════
 */

import { UserRole } from '@/types';

export type Permission =
  | 'dashboard:view'
  | 'suppliers:view'
  | 'suppliers:manage'
  | 'suppliers:delete'
  | 'orders:view'
  | 'orders:create'
  | 'orders:manage'
  | 'orders:approve'
  | 'orders:update_status'
  | 'inventory:view'
  | 'inventory:manage'
  | 'inventory:adjust'
  | 'inventory:delete'
  | 'risk:view'
  | 'forecasting:view'
  | 'analytics:view'
  | 'reports:export'
  | 'copilot:query'
  | 'uploads:manage'
  | 'admin:users'
  | 'admin:audit'
  | 'settings:manage';

const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  OWNER: [
    'dashboard:view',
    'suppliers:view',
    'suppliers:manage',
    'suppliers:delete',
    'orders:view',
    'orders:create',
    'orders:manage',
    'orders:approve',
    'orders:update_status',
    'inventory:view',
    'inventory:manage',
    'inventory:adjust',
    'inventory:delete',
    'risk:view',
    'forecasting:view',
    'analytics:view',
    'reports:export',
    'copilot:query',
    'uploads:manage',
    'admin:users',
    'admin:audit',
    'settings:manage',
  ],
  MANAGER: [
    'dashboard:view',
    'suppliers:view',
    'suppliers:manage',
    'orders:view',
    'orders:create',
    'orders:manage',
    'orders:approve',
    'orders:update_status',
    'inventory:view',
    'inventory:manage',
    'inventory:adjust',
    'risk:view',
    'forecasting:view',
    'analytics:view',
    'reports:export',
    'copilot:query',
    'uploads:manage',
  ],
  DATA_ANALYST: [
    'dashboard:view',
    'suppliers:view',
    'orders:view',
    'inventory:view',
    'risk:view',
    'forecasting:view',
    'analytics:view',
    'reports:export',
    'copilot:query',
  ],
  WORKER: [
    'dashboard:view',
    'suppliers:view',
    'orders:view',
    'orders:update_status',
    'inventory:view',
    'inventory:adjust',
    'copilot:query',
  ],
};

export function hasPermission(role: UserRole | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'OWNER':
      return 'Owner';
    case 'MANAGER':
      return 'Manager';
    case 'DATA_ANALYST':
      return 'Analyst';
    case 'WORKER':
      return 'Worker';
    default:
      return role;
  }
}
