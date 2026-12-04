/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/services/api.ts
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Complete REST API Client for SmartProcure AI Backend
 * WHY: Centralizes Bearer token injection, 401 expiry handling, blob downloads
 *      for CSV/XLSX/PDF exports, and typed request helpers.
 * ═══════════════════════════════════════════════════════════════════
 */

import {
  AuditLog,
  AuthResponse,
  DemoAccountInfo,
  EditRequest,
  InventoryItem,
  InventoryMovement,
  KPICardData,
  MarketPrice,
  PaginatedResponse,
  PlatformSettings,
  PurchaseOrder,
  RiskAssessment,
  Supplier,
  UploadedDataset,
  User,
  UserRole,
} from '@/types';

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const API_BASE = (() => {
  if (!configuredApiUrl) return '/api';
  const normalized = configuredApiUrl.replace(/\/+$/, '');
  return normalized.endsWith('/api') ? normalized : `${normalized}/api`;
})();

export const API_BASE_URL = API_BASE;

type ApiUser = Omit<User, 'name'> & { name?: string };
type ApiAuthResponse = Omit<AuthResponse, 'user'> & { user: ApiUser };

const normalizeUser = (user: ApiUser): User => ({
  ...user,
  name: user.name ?? user.full_name,
});

const normalizeAuthResponse = (response: ApiAuthResponse): AuthResponse => ({
  ...response,
  user: normalizeUser(response.user),
});

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('smartprocure_token');
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401 && !endpoint.startsWith('/auth/login')) {
    localStorage.removeItem('smartprocure_token');
    if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
      window.location.href = '/login';
    }
  }

  if (!response.ok) {
    let errorMessage = `HTTP Error ${response.status}`;
    try {
      const errorData = await response.json();
      if (typeof errorData.detail === 'string') {
        errorMessage = errorData.detail;
      } else if (Array.isArray(errorData.detail)) {
        errorMessage = errorData.detail.map((e: any) => e.msg || JSON.stringify(e)).join(', ');
      }
    } catch {
      // ignore parse failure
    }
    throw new Error(errorMessage);
  }

  return response.json();
}

async function downloadFile(endpoint: string, fallbackFilename: string): Promise<void> {
  const token = localStorage.getItem('smartprocure_token');
  const headers = new Headers();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${API_BASE}${endpoint}`, { headers });
  if (!response.ok) {
    let msg = `Export failed (${response.status})`;
    try {
      const err = await response.json();
      msg = err.detail || msg;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition');
  const match = disposition?.match(/filename=([^;]+)/i);
  const filename = match ? match[1].replace(/"/g, '').trim() : fallbackFilename;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ─── Auth Endpoints ──────────────────────────────────────────────────────────

export const authApi = {
  login: (email: string, password: string) =>
    request<ApiAuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }).then(normalizeAuthResponse),

  logout: () => request<{ message: string }>('/auth/logout', { method: 'POST' }),

  getMe: () => request<ApiUser>('/auth/me').then(normalizeUser),

  getDemoAccounts: () =>
    request<{ demo_mode: boolean; disclaimer: string; accounts: DemoAccountInfo[] }>('/auth/demo-accounts'),

  demoLogin: (role: UserRole) =>
    request<ApiAuthResponse>('/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }).then(normalizeAuthResponse),

  register: (userData: { email: string; password: string; full_name: string; role: string }) =>
    request<ApiUser>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    }).then(normalizeUser),
};

// ─── Dashboard Endpoints ─────────────────────────────────────────────────────

export const dashboardApi = {
  getSummary: (dateRange: string = '1y') =>
    request<any>(`/dashboard/summary?date_range=${encodeURIComponent(dateRange)}`),
};

// ─── Custom Data & CSV Blending Endpoints ────────────────────────────────────

export const dataApi = {
  uploadCSV: (file: File, blendMode: string = 'CUSTOM', targetTable?: string) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('blend_mode', blendMode);
    if (targetTable) formData.append('target_table', targetTable);

    return request<{
      message: string;
      dataset: UploadedDataset;
      preview: any[];
      columns: string[];
      row_count: number;
      detected_target_table?: string;
    }>('/data/upload', {
      method: 'POST',
      body: formData,
    });
  },

  getUploads: () => request<UploadedDataset[]>('/data/uploads'),

  deleteUpload: (id: number) =>
    request<{ message: string; id: number }>(`/data/uploads/${id}`, {
      method: 'DELETE',
    }),
};

// ─── Admin & Governance Endpoints ────────────────────────────────────────────

export const adminApi = {
  getUsers: (params?: { search?: string; role?: string; is_active?: boolean }) => {
    const sp = new URLSearchParams();
    if (params?.search) sp.set('search', params.search);
    if (params?.role) sp.set('role', params.role);
    if (params?.is_active !== undefined) sp.set('is_active', String(params.is_active));
    const qs = sp.toString();
    return request<ApiUser[]>(qs ? `/admin/users?${qs}` : '/admin/users').then((users) =>
      users.map(normalizeUser)
    );
  },

  createUser: (payload: { email: string; password: string; full_name: string; role: UserRole }) =>
    request<ApiUser>('/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }).then(normalizeUser),

  updateUser: (userId: number, payload: { full_name?: string; role?: UserRole; is_active?: boolean }) =>
    request<ApiUser>(`/admin/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }).then(normalizeUser),

  updateUserRole: (userId: number, role: string) =>
    request<ApiUser>(`/admin/users/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    }).then(normalizeUser),

  resetPassword: (userId: number, newPassword: string) =>
    request<{ message: string }>(`/admin/users/${userId}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ new_password: newPassword }),
    }),

  getAuditLogs: (params?: { action?: string; entity_type?: string; limit?: number }) => {
    const sp = new URLSearchParams();
    if (params?.action) sp.set('action', params.action);
    if (params?.entity_type) sp.set('entity_type', params.entity_type);
    if (params?.limit) sp.set('limit', String(params.limit));
    const qs = sp.toString();
    return request<AuditLog[]>(qs ? `/admin/audit-logs?${qs}` : '/admin/audit-logs');
  },

  getEditRequests: (statusFilter?: string) =>
    request<EditRequest[]>(
      statusFilter ? `/admin/edit-requests?status_filter=${statusFilter}` : '/admin/edit-requests'
    ),

  approveEditRequest: (requestId: number, reviewComment?: string) =>
    request<EditRequest>(`/admin/edit-requests/${requestId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ review_comment: reviewComment }),
    }),

  rejectEditRequest: (requestId: number, reviewComment?: string) =>
    request<EditRequest>(`/admin/edit-requests/${requestId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ review_comment: reviewComment }),
    }),
};

// ─── Manager Endpoints ───────────────────────────────────────────────────────

export const managerApi = {
  submitEditRequest: (payload: {
    target_entity: string;
    target_id?: number;
    action_type?: string;
    requested_changes: Record<string, any>;
    reason?: string;
  }) =>
    request<EditRequest>('/manager/edit-request', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getOwnRequests: () => request<EditRequest[]>('/manager/edit-requests'),
};

// ─── Suppliers Endpoints ─────────────────────────────────────────────────────

export const suppliersApi = {
  getAll: (params?: { search?: string; country_code?: string; industry?: string; tier?: string; risk_level?: string; status_filter?: string }) => {
    const sp = new URLSearchParams();
    if (params?.search) sp.set('search', params.search);
    if (params?.country_code) sp.set('country_code', params.country_code);
    if (params?.industry) sp.set('industry', params.industry);
    if (params?.tier) sp.set('tier', params.tier);
    if (params?.risk_level) sp.set('risk_level', params.risk_level);
    if (params?.status_filter) sp.set('status_filter', params.status_filter);
    const qs = sp.toString();
    return request<Supplier[]>(qs ? `/suppliers?${qs}` : '/suppliers');
  },

  getPaginated: (params: {
    search?: string;
    country_code?: string;
    industry?: string;
    tier?: string;
    risk_level?: string;
    status_filter?: string;
    sort_by?: string;
    sort_dir?: 'asc' | 'desc';
    page?: number;
    page_size?: number;
  }) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') sp.set(k, String(v));
    });
    return request<PaginatedResponse<Supplier>>(`/suppliers/paginated?${sp.toString()}`);
  },

  exportCSV: (params?: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v) sp.set(k, v);
      });
    }
    const qs = sp.toString();
    return downloadFile(qs ? `/suppliers/export?${qs}` : '/suppliers/export', 'smartprocure_suppliers.csv');
  },

  getById: (id: number) => request<Supplier>(`/suppliers/${id}`),

  getDetails: (id: number) => request<any>(`/suppliers/${id}/details`),

  create: (data: Partial<Supplier>) =>
    request<Supplier>('/suppliers', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (id: number, data: Partial<Supplier>) =>
    request<Supplier>(`/suppliers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deactivate: (id: number) =>
    request<Supplier>(`/suppliers/${id}/deactivate`, {
      method: 'POST',
    }),

  delete: (id: number) =>
    request<{ message: string; id: number }>(`/suppliers/${id}`, {
      method: 'DELETE',
    }),
};

// ─── Orders Endpoints ────────────────────────────────────────────────────────

export const ordersApi = {
  getAll: (params?: { status?: string; supplier_id?: number; limit?: number }) => {
    const sp = new URLSearchParams();
    if (params?.status) sp.set('status', params.status);
    if (params?.supplier_id) sp.set('supplier_id', String(params.supplier_id));
    if (params?.limit) sp.set('limit', String(params.limit));
    const qs = sp.toString();
    return request<PurchaseOrder[]>(qs ? `/orders?${qs}` : '/orders');
  },

  getPaginated: (params: {
    status?: string;
    supplier_id?: number;
    commodity?: string;
    search?: string;
    date_from?: string;
    date_to?: string;
    sort_by?: string;
    sort_dir?: 'asc' | 'desc';
    page?: number;
    page_size?: number;
  }) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') sp.set(k, String(v));
    });
    return request<PaginatedResponse<PurchaseOrder>>(`/orders/paginated?${sp.toString()}`);
  },

  exportCSV: (params?: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v) sp.set(k, v);
      });
    }
    const qs = sp.toString();
    return downloadFile(qs ? `/orders/export?${qs}` : '/orders/export', 'smartprocure_purchase_orders.csv');
  },

  getById: (id: number) => request<PurchaseOrder>(`/orders/${id}`),

  create: (data: Partial<PurchaseOrder>) =>
    request<PurchaseOrder>('/orders', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (id: number, data: Partial<PurchaseOrder>) =>
    request<PurchaseOrder>(`/orders/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  approve: (id: number) => request<PurchaseOrder>(`/orders/${id}/approve`, { method: 'POST' }),

  reject: (id: number) => request<PurchaseOrder>(`/orders/${id}/reject`, { method: 'POST' }),

  cancel: (id: number) => request<PurchaseOrder>(`/orders/${id}/cancel`, { method: 'POST' }),

  transitionStatus: (id: number, status: string, notes?: string) =>
    request<PurchaseOrder>(`/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes }),
    }),
};

// ─── Inventory Endpoints ─────────────────────────────────────────────────────

export const inventoryApi = {
  getAll: (params?: { category?: string; status_filter?: string; search?: string }) => {
    const sp = new URLSearchParams();
    if (params?.category) sp.set('category', params.category);
    if (params?.status_filter) sp.set('status_filter', params.status_filter);
    if (params?.search) sp.set('search', params.search);
    const qs = sp.toString();
    return request<InventoryItem[]>(qs ? `/inventory?${qs}` : '/inventory');
  },

  getMovements: (params?: { inventory_id?: number; movement_type?: string; limit?: number }) => {
    const sp = new URLSearchParams();
    if (params?.inventory_id) sp.set('inventory_id', String(params.inventory_id));
    if (params?.movement_type) sp.set('movement_type', params.movement_type);
    if (params?.limit) sp.set('limit', String(params.limit));
    const qs = sp.toString();
    return request<InventoryMovement[]>(qs ? `/inventory/movements?${qs}` : '/inventory/movements');
  },

  getRecommendations: () => request<any[]>('/inventory/recommendations'),

  exportCSV: (params?: { category?: string; status_filter?: string }) => {
    const sp = new URLSearchParams();
    if (params?.category) sp.set('category', params.category);
    if (params?.status_filter) sp.set('status_filter', params.status_filter);
    const qs = sp.toString();
    return downloadFile(qs ? `/inventory/export?${qs}` : '/inventory/export', 'smartprocure_inventory.csv');
  },

  getById: (id: number) => request<InventoryItem>(`/inventory/${id}`),

  create: (data: Partial<InventoryItem>) =>
    request<InventoryItem>('/inventory', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (id: number, data: Partial<InventoryItem>) =>
    request<InventoryItem>(`/inventory/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  adjust: (id: number, payload: { movement_type: 'IN' | 'OUT' | 'ADJUST'; quantity: number; reference?: string; reason?: string }) =>
    request<{ item: InventoryItem; movement: InventoryMovement }>(`/inventory/${id}/adjust`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  delete: (id: number) =>
    request<{ message: string; id: number }>(`/inventory/${id}`, {
      method: 'DELETE',
    }),
};

// ─── Risk Intelligence Endpoints ─────────────────────────────────────────────

export const riskApi = {
  getOverview: () => request<any>('/risk/overview'),
  getSupplierRisk: (supplierId: number) => request<any>(`/risk/supplier/${supplierId}`),
};

// ─── Analytics & Reports Endpoints ───────────────────────────────────────────

export const analyticsApi = {
  getKPIs: () => request<{ role: string; kpis: KPICardData[] }>('/analytics/kpis'),
  getComprehensive: (params?: { date_from?: string; date_to?: string; commodity?: string; industry?: string }) => {
    const sp = new URLSearchParams();
    if (params?.date_from) sp.set('date_from', params.date_from);
    if (params?.date_to) sp.set('date_to', params.date_to);
    if (params?.commodity) sp.set('commodity', params.commodity);
    if (params?.industry) sp.set('industry', params.industry);
    const qs = sp.toString();
    return request<any>(qs ? `/analytics/comprehensive?${qs}` : '/analytics/comprehensive');
  },
  getSpendByTier: () => request<Array<{ tier: string; spend: number }>>('/analytics/spend-by-tier'),
  getSpendByIndustry: () => request<Array<{ industry: string; spend: number }>>('/analytics/spend-by-industry'),
  getSupplierScorecards: () =>
    request<Array<{ name: string; quality: number; delivery: number; tier: string; spend: number; risk: string }>>(
      '/analytics/supplier-scorecards'
    ),
  getRiskMatrix: () => request<RiskAssessment[]>('/analytics/risk-matrix'),
  getCommodityPrices: () => request<MarketPrice[]>('/analytics/commodity-prices'),
};

export const reportsApi = {
  exportReport: (
    format: 'csv' | 'xlsx' | 'pdf',
    params?: { date_from?: string; date_to?: string; commodity?: string; industry?: string }
  ) => {
    const sp = new URLSearchParams({ format });
    if (params?.date_from) sp.set('date_from', params.date_from);
    if (params?.date_to) sp.set('date_to', params.date_to);
    if (params?.commodity) sp.set('commodity', params.commodity);
    if (params?.industry) sp.set('industry', params.industry);
    return downloadFile(`/reports/export?${sp.toString()}`, `smartprocure_report.${format}`);
  },
};

// ─── ML Forecasting & Recommendation Endpoints ───────────────────────────────

export const forecastingApi = {
  getCommodities: () => request<string[]>('/forecasting/commodities'),

  predictDelay: (payload: {
    lead_time_days: number;
    delivery_score: number;
    quality_score: number;
    order_quantity: number;
    overall_risk: number;
    total_usd?: number;
    tier_num?: number;
  }) =>
    request<any>('/forecasting/delivery-delay', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getOrdersAtRisk: (limit: number = 25) => request<any>(`/forecasting/orders-at-risk?limit=${limit}`),

  getCommodityForecast: (commodity: string = 'Lithium Carbonate', horizon: number = 6) =>
    request<any>(`/forecasting/commodity-trend?commodity=${encodeURIComponent(commodity)}&horizon=${horizon}`),

  recommendSuppliers: (payload: {
    commodity: string;
    required_quantity: number;
    target_lead_time_days: number;
    weight_price: number;
    weight_quality: number;
    weight_delivery: number;
    weight_risk: number;
    weight_lead_time: number;
  }) =>
    request<any>('/forecasting/recommend-suppliers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getSupplierScores: (weights?: Record<string, number>) => {
    const sp = new URLSearchParams();
    if (weights) {
      Object.entries(weights).forEach(([k, v]) => sp.set(k, String(v)));
    }
    const qs = sp.toString();
    return request<any[]>(qs ? `/forecasting/supplier-scores?${qs}` : '/forecasting/supplier-scores');
  },

  getOrderAnomalies: () => request<any[]>('/forecasting/order-anomalies'),

  getSupplierClusters: () => request<any[]>('/forecasting/supplier-clusters'),

  getInventoryROP: (itemId?: number) =>
    request<any>(itemId ? `/forecasting/inventory-rop?item_id=${itemId}` : '/forecasting/inventory-rop'),

  getBundleSavings: () => request<any>('/forecasting/bundle-savings'),
};

// ─── AI Copilot Endpoints ────────────────────────────────────────────────────

export const copilotApi = {
  query: (prompt: string, datasetIds?: number[]) =>
    request<{
      answer: string;
      chart_type?: 'bar' | 'line' | 'pie' | null;
      chart_data?: Array<Record<string, any>> | null;
      chart_title?: string | null;
      table_columns?: string[] | null;
      table_rows?: Array<Record<string, any>> | null;
      citations: string[];
      blended_sources: string[];
      mode?: string;
    }>('/copilot/query', {
      method: 'POST',
      body: JSON.stringify({ prompt, dataset_ids: datasetIds }),
    }),
};

// ─── Settings Endpoints ──────────────────────────────────────────────────────

export const settingsApi = {
  get: () => request<PlatformSettings>('/settings'),

  update: (data: Partial<PlatformSettings>) =>
    request<PlatformSettings>('/settings', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
};
