const permissions: Record<string, readonly string[]> = {
  owner: ['read', 'write', 'delete', 'admin', 'upload'],
  manager: ['read', 'upload', 'request-edit'],
  analyst: ['read'],
  worker: ['read-inventory'],
};

const restrictedPages: Record<string, readonly string[]> = {
  '/admin': ['owner'],
  '/settings': ['owner'],
  '/upload': ['owner', 'manager'],
  '/analytics': ['owner', 'manager', 'analyst'],
  '/forecasting': ['owner', 'manager', 'analyst'],
  '/risk': ['owner', 'manager', 'analyst'],
  '/copilot': ['owner', 'manager', 'analyst'],
  '/suppliers': ['owner', 'manager', 'analyst'],
  '/orders': ['owner', 'manager', 'analyst'],
  '/customers': ['owner', 'manager', 'analyst'],
  '/inventory': ['owner', 'manager', 'analyst', 'worker'],
  '/dashboard': ['owner', 'manager', 'analyst', 'worker'],
};

const normalizeRole = (role: string): string => role.toLowerCase();

export const can = (role: string, action: string): boolean =>
  permissions[normalizeRole(role)]?.includes(action) ?? false;

export const canAccessPage = (role: string, path: string): boolean =>
  restrictedPages[path]?.includes(normalizeRole(role)) ?? true;
