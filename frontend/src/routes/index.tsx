/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/routes/index.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Application Router & RBAC Route Guard Matrix
 * ═══════════════════════════════════════════════════════════════════
 */

import React, { lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from '@/layouts/AppShell';
import { ProtectedRoute } from '@/layouts/ProtectedRoute';

import { LoginPage } from '@/pages/LoginPage';
const DashboardPage = lazy(() => import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const SuppliersPage = lazy(() => import('@/pages/SuppliersPage').then((m) => ({ default: m.SuppliersPage })));
const SupplierDetailPage = lazy(() => import('@/pages/SupplierDetailPage').then((m) => ({ default: m.SupplierDetailPage })));
const OrdersPage = lazy(() => import('@/pages/OrdersPage').then((m) => ({ default: m.OrdersPage })));
const InventoryPage = lazy(() => import('@/pages/InventoryPage').then((m) => ({ default: m.InventoryPage })));
const AnalyticsPage = lazy(() => import('@/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })));
const ForecastingPage = lazy(() => import('@/pages/ForecastingPage').then((m) => ({ default: m.ForecastingPage })));
const RiskPage = lazy(() => import('@/pages/RiskPage').then((m) => ({ default: m.RiskPage })));
const CopilotPage = lazy(() => import('@/pages/CopilotPage').then((m) => ({ default: m.CopilotPage })));
const UploadPage = lazy(() => import('@/pages/UploadPage').then((m) => ({ default: m.UploadPage })));
const AdminPage = lazy(() => import('@/pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const SettingsPage = lazy(() => import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />

        {/* Accessible to all authenticated roles */}
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="inventory" element={<InventoryPage />} />
        <Route
          path="suppliers"
          element={
            <ProtectedRoute allowedRoles={['OWNER', 'MANAGER', 'DATA_ANALYST']}>
              <SuppliersPage />
            </ProtectedRoute>
          }
        />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="copilot" element={<CopilotPage />} />

        {/* Accessible to OWNER, MANAGER, DATA_ANALYST */}
        <Route
          path="suppliers/:id"
          element={
            <ProtectedRoute allowedRoles={['OWNER', 'MANAGER', 'DATA_ANALYST']}>
              <SupplierDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="analytics"
          element={
            <ProtectedRoute allowedRoles={['OWNER', 'MANAGER', 'DATA_ANALYST']}>
              <AnalyticsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="forecasting"
          element={
            <ProtectedRoute allowedRoles={['OWNER', 'MANAGER', 'DATA_ANALYST']}>
              <ForecastingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="risk"
          element={
            <ProtectedRoute allowedRoles={['OWNER', 'MANAGER', 'DATA_ANALYST']}>
              <RiskPage />
            </ProtectedRoute>
          }
        />

        {/* Accessible to OWNER & MANAGER */}
        <Route
          path="upload"
          element={
            <ProtectedRoute allowedRoles={['OWNER', 'MANAGER']}>
              <UploadPage />
            </ProtectedRoute>
          }
        />

        {/* Accessible to OWNER only */}
        <Route
          path="admin"
          element={
            <ProtectedRoute allowedRoles={['OWNER']}>
              <AdminPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="settings"
          element={
            <ProtectedRoute allowedRoles={['OWNER']}>
              <SettingsPage />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};
