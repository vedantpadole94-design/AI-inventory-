/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/types/index.ts
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Global TypeScript Interfaces and Domain Models
 * ═══════════════════════════════════════════════════════════════════
 */

export type UserRole = 'OWNER' | 'MANAGER' | 'DATA_ANALYST' | 'WORKER';
export type Language = 'en' | 'hi' | 'es';

export interface User {
  id: number;
  name: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  last_login?: string | null;
  created_at?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  type?: string;
}

export interface Preferences {
  language: Language;
  notifications: boolean;
  theme: 'light' | 'dark' | 'system';
  compactMode: boolean;
  showTips: boolean;
  accentColor: string;
  enableRealtime: boolean;
  density: 'comfortable' | 'compact';
}

export interface SupplierScorecard {
  name: string;
  country: string;
  score: number;
  quality: number;
  delivery: number;
  cost: number;
  sustainability: number;
  risk: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
  permissions?: string[];
}

export interface DemoAccountInfo {
  role: UserRole;
  email: string;
  password: string;
  full_name: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface Supplier {
  id: number;
  supplier_code?: string;
  name: string;
  country_code: string;
  country_name?: string;
  industry: string;
  commodity?: string;
  tier: string;
  quality_score: number;
  delivery_score: number;
  risk_level: 'Low' | 'Medium' | 'High' | 'Critical';
  spend_usd: number;
  lead_time_days: number;
  capacity_units?: number;
  status: 'Active' | 'Onboarding' | 'Suspended' | 'Inactive' | 'Archived';
  contact_email?: string;
  created_at?: string;
}

export type OrderStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'In Transit'
  | 'Delivered'
  | 'Delayed'
  | 'Rejected'
  | 'Cancelled';

export interface PurchaseOrder {
  id: number;
  po_number?: string;
  supplier_id: number;
  supplier_name?: string;
  item_name: string;
  commodity?: string;
  quantity: number;
  unit_price?: number;
  total_usd: number;
  status: OrderStatus;
  payment_status?: string;
  order_date?: string;
  expected_delivery?: string;
  actual_delivery?: string;
  approved_by?: number;
  approved_at?: string;
  notes?: string;
  delay_probability?: number;
  delivery_prediction?: string;
}

export interface InventoryItem {
  id: number;
  material_code?: string;
  item_name: string;
  supplier_id?: number;
  supplier_name?: string;
  commodity?: string;
  stock_level: number;
  available_stock?: number;
  reserved_quantity?: number;
  avg_daily_demand?: number;
  reorder_point: number;
  reorder_quantity?: number;
  unit_price: number;
  category: string;
  warehouse_location: string;
  status: 'Healthy' | 'Low Stock' | 'Critical' | 'Out of Stock' | 'In Stock' | 'Reorder Required';
  updated_at?: string;
}

export interface InventoryMovement {
  id: number;
  inventory_id: number;
  item_name?: string;
  movement_type: 'IN' | 'OUT' | 'ADJUST';
  quantity_change: number;
  previous_stock: number;
  new_stock: number;
  reference?: string;
  reason?: string;
  performed_by?: number;
  performed_by_name?: string;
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
  requested_changes: string;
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

export interface AuditLog {
  id: number;
  user_id?: number;
  user_email: string;
  user_role: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  details?: string;
  ip_address?: string;
  created_at?: string;
}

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
  table_columns?: string[] | null;
  table_rows?: Array<Record<string, any>> | null;
  citations?: string[];
  blended_sources?: string[];
  mode?: string;
  timestamp: string;
}
