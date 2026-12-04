/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/types/index.ts
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Global TypeScript Interfaces and Domain Models
 * WHY: Provides strict type definitions for all API models, RBAC roles,
 *      state stores, and visualization components.
 * USED BY: All components, pages, services, and store slices
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: RBAC & User Models
// ═══════════════════════════════════════════════════════════════════

export type UserRole = 'OWNER' | 'MANAGER' | 'DATA_ANALYST' | 'WORKER';

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at?: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}


// ═══════════════════════════════════════════════════════════════════
// SECTION: Domain Entity Interfaces
// ═══════════════════════════════════════════════════════════════════

export interface Supplier {
  id: number;
  name: string;
  country_code: string;
  industry: string;
  tier: string;
  quality_score: number;
  delivery_score: number;
  risk_level: 'Low' | 'Medium' | 'High' | 'Critical';
  spend_usd: number;
  lead_time_days: number;
  status: 'Active' | 'Onboarding' | 'Suspended' | 'Archived';
  contact_email?: string;
  created_at?: string;
}

export interface PurchaseOrder {
  id: number;
  supplier_id: number;
  supplier_name?: string;
  item_name: string;
  quantity: number;
  total_usd: number;
  status: 'Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Delayed' | 'Cancelled';
  order_date?: string;
  expected_delivery?: string;
}

export interface InventoryItem {
  id: number;
  item_name: string;
  stock_level: number;
  reorder_point: number;
  unit_price: number;
  category: string;
  warehouse_location: string;
  status: 'In Stock' | 'Low Stock' | 'Reorder Required' | 'Out of Stock';
  updated_at?: string;
}

export interface Customer {
  id: number;
  company_name: string;
  industry: string;
  tier: string;
  total_spend: number;
  satisfaction_score: number;
  created_at?: string;
}

export interface RiskAssessment {
  id: number;
  supplier_id: number;
  supplier_name?: string;
  industry?: string;
  tier?: string;
  financial_risk: number;
  operational_risk: number;
  geopolitical_risk: number;
  overall_risk_score: number;
  assessment_date?: string;
  mitigation_plan?: string;
}

export interface MarketPrice {
  id: number;
  commodity: string;
  price_usd: number;
  date: string;
  unit: string;
  change_pct: number;
}

export interface EditRequest {
  id: number;
  manager_id: number;
  manager_name?: string;
  manager_email?: string;
  target_entity: 'supplier' | 'order' | 'inventory' | 'settings';
  target_id?: number;
  action_type: 'UPDATE' | 'CREATE' | 'DELETE';
  requested_changes: string; // JSON string
  reason?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  owner_id?: number;
  owner_name?: string;
  review_comment?: string;
  created_at?: string;
  reviewed_at?: string;
}

export interface UploadedDataset {
  id: number;
  filename: string;
  original_name: string;
  uploaded_by: number;
  uploader_name?: string;
  upload_date: string;
  row_count: number;
  column_names: string[];
  blend_mode: 'REPLACE' | 'APPEND' | 'CUSTOM';
  target_table?: string;
}

export interface PlatformSettings {
  id: number;
  company_name: string;
  currency: string;
  theme: string;
  logo_url?: string;
  allow_manager_uploads: boolean;
  ai_model_name: string;
  institution: string;
  group_info: string;
  updated_at?: string;
}


// ═══════════════════════════════════════════════════════════════════
// SECTION: Analytics & Copilot Interfaces
// ═══════════════════════════════════════════════════════════════════

export interface KPICardData {
  id: string;
  label: string;
  value: number | string;
  prefix?: string;
  suffix?: string;
  change?: string;
  trend?: 'up' | 'down' | 'neutral';
  alert?: boolean;
  category: 'financial' | 'suppliers' | 'performance' | 'operations' | 'inventory';
}

export interface CopilotMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  chart_type?: 'bar' | 'line' | 'pie' | null;
  chart_data?: Array<Record<string, any>> | null;
  chart_title?: string | null;
  citations?: string[];
  blended_sources?: string[];
  timestamp: string;
}
