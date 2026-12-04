/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/services/api.ts
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Complete REST API Client for SmartProcure AI Backend
 * WHY: Encapsulates all backend communication, token injection,
 *      error parsing, and type-safe payload transmission.
 * USED BY: All React components, pages, TanStack Query hooks
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Base Fetch Setup & Interceptor
// ═══════════════════════════════════════════════════════════════════

import {
  AuthResponse,
  User,
  Supplier,
  PurchaseOrder,
  InventoryItem,
  RiskAssessment,
  MarketPrice,
  EditRequest,
  UploadedDataset,
  PlatformSettings,
  KPICardData,
} from '@/types';

const API_BASE = '/api';

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('smartprocure_token');
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  // Set default JSON Content-Type unless uploading FormData
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorMessage = `HTTP Error ${response.status}`;
    try {
      const errorData = await response.json();
      errorMessage = errorData.detail || errorMessage;
    } catch {
      // no JSON body
    }
    throw new Error(errorMessage);
  }

  return response.json();
}


// ═══════════════════════════════════════════════════════════════════
// SECTION: Auth Endpoints
// ═══════════════════════════════════════════════════════════════════

export const authApi = {
  login: (email: string, password: string) =>
    request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getMe: () => request<User>('/auth/me'),

  register: (userData: { email: string; password: string; full_name: string; role: string }) =>
    request<User>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    }),
};


// ═══════════════════════════════════════════════════════════════════
// SECTION: Custom Data & CSV Blending Endpoints
// ═══════════════════════════════════════════════════════════════════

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


// ═══════════════════════════════════════════════════════════════════
// SECTION: Admin & Owner Approval Endpoints
// ═══════════════════════════════════════════════════════════════════

export const adminApi = {
  getUsers: () => request<User[]>('/admin/users'),

  updateUserRole: (userId: number, role: string) =>
    request<User>(`/admin/users/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    }),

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


// ═══════════════════════════════════════════════════════════════════
// SECTION: Manager Endpoints
// ═══════════════════════════════════════════════════════════════════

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


// ═══════════════════════════════════════════════════════════════════
// SECTION: Suppliers Endpoints
// ═══════════════════════════════════════════════════════════════════

export const suppliersApi = {
  getAll: (params?: { search?: string; industry?: string; tier?: string; risk_level?: string }) => {
    const searchParams = new URLSearchParams();
    if (params?.search) searchParams.set('search', params.search);
    if (params?.industry) searchParams.set('industry', params.industry);
    if (params?.tier) searchParams.set('tier', params.tier);
    if (params?.risk_level) searchParams.set('risk_level', params.risk_level);
    const qs = searchParams.toString();
    return request<Supplier[]>(qs ? `/suppliers?${qs}` : '/suppliers');
  },

  getById: (id: number) => request<Supplier>(`/suppliers/${id}`),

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

  delete: (id: number) =>
    request<{ message: string; id: number }>(`/suppliers/${id}`, {
      method: 'DELETE',
    }),
};


// ═══════════════════════════════════════════════════════════════════
// SECTION: Orders Endpoints
// ═══════════════════════════════════════════════════════════════════

export const ordersApi = {
  getAll: (params?: { status?: string; supplier_id?: number }) => {
    const searchParams = new URLSearchParams();
    if (params?.status) searchParams.set('status', params.status);
    if (params?.supplier_id) searchParams.set('supplier_id', String(params.supplier_id));
    const qs = searchParams.toString();
    return request<PurchaseOrder[]>(qs ? `/orders?${qs}` : '/orders');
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
};


// ═══════════════════════════════════════════════════════════════════
// SECTION: Inventory Endpoints (Accessible to all roles)
// ═══════════════════════════════════════════════════════════════════

export const inventoryApi = {
  getAll: (params?: { category?: string; status_filter?: string; search?: string }) => {
    const searchParams = new URLSearchParams();
    if (params?.category) searchParams.set('category', params.category);
    if (params?.status_filter) searchParams.set('status_filter', params.status_filter);
    if (params?.search) searchParams.set('search', params.search);
    const qs = searchParams.toString();
    return request<InventoryItem[]>(qs ? `/inventory?${qs}` : '/inventory');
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

  delete: (id: number) =>
    request<{ message: string; id: number }>(`/inventory/${id}`, {
      method: 'DELETE',
    }),
};


// ═══════════════════════════════════════════════════════════════════
// SECTION: Analytics Endpoints
// ═══════════════════════════════════════════════════════════════════

export const analyticsApi = {
  getKPIs: () => request<{ role: string; kpis: KPICardData[] }>('/analytics/kpis'),

  getSpendByTier: () => request<Array<{ tier: string; spend: number }>>('/analytics/spend-by-tier'),

  getSpendByIndustry: () =>
    request<Array<{ industry: string; spend: number }>>('/analytics/spend-by-industry'),

  getSupplierScorecards: () =>
    request<
      Array<{
        name: string;
        quality: number;
        delivery: number;
        tier: string;
        spend: number;
        risk: string;
      }>
    >('/analytics/supplier-scorecards'),

  getRiskMatrix: () => request<RiskAssessment[]>('/analytics/risk-matrix'),

  getCommodityPrices: () => request<MarketPrice[]>('/analytics/commodity-prices'),
};


// ═══════════════════════════════════════════════════════════════════
// SECTION: ML Forecasting Endpoints
// ═══════════════════════════════════════════════════════════════════

export const forecastingApi = {
  predictDelay: (payload: {
    lead_time_days: number;
    delivery_score: number;
    quality_score: number;
    order_quantity: number;
    overall_risk: number;
  }) =>
    request<{
      predicted_delay_days: number;
      delay_probability: number;
      risk_status: string;
      confidence_score: number;
      key_drivers: Array<{ factor: string; weight: number }>;
    }>('/forecasting/delivery-delay', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCommodityForecast: (commodity: string = 'Lithium Carbonate', horizon: number = 30) =>
    request<{
      commodity: string;
      current_price: number;
      unit: string;
      forecast: Array<{
        date: string;
        predicted_price: number;
        lower_bound: number;
        upper_bound: number;
        trend: string;
      }>;
    }>(`/forecasting/commodity-trend?commodity=${encodeURIComponent(commodity)}&horizon=${horizon}`),

  getOrderAnomalies: () => request<any[]>('/forecasting/order-anomalies'),

  getSupplierClusters: () => request<any[]>('/forecasting/supplier-clusters'),

  getInventoryROP: (itemId?: number) =>
    request<any>(itemId ? `/forecasting/inventory-rop?item_id=${itemId}` : '/forecasting/inventory-rop'),

  getBundleSavings: () =>
    request<{
      total_analyzed_spend: number;
      potential_annual_savings: number;
      savings_percentage: string;
      recommendations: Array<{
        strategy: string;
        estimated_savings_usd: number;
        action: string;
      }>;
    }>('/forecasting/bundle-savings'),
};


// ═══════════════════════════════════════════════════════════════════
// SECTION: AI Copilot Endpoints
// ═══════════════════════════════════════════════════════════════════

export const copilotApi = {
  query: (prompt: string, datasetIds?: number[]) =>
    request<{
      answer: string;
      chart_type?: 'bar' | 'line' | 'pie' | null;
      chart_data?: Array<Record<string, any>> | null;
      chart_title?: string | null;
      citations: string[];
      blended_sources: string[];
    }>('/copilot/query', {
      method: 'POST',
      body: JSON.stringify({ prompt, dataset_ids: datasetIds }),
    }),
};


// ═══════════════════════════════════════════════════════════════════
// SECTION: Settings Endpoints
// ═══════════════════════════════════════════════════════════════════

export const settingsApi = {
  get: () => request<PlatformSettings>('/settings'),

  update: (data: Partial<PlatformSettings>) =>
    request<PlatformSettings>('/settings', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
};
