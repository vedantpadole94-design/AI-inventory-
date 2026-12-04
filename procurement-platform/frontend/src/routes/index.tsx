/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/routes/index.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Application Router & RBAC Route Guard Matrix
 * WHY: Configures URL paths, maps protected pages, and enforces
 *      role privileges (Owner, Manager, Data Analyst, Worker).
 * USED BY: frontend/src/App.tsx
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Imports and Router Setup
// ═══════════════════════════════════════════════════════════════════

import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from '@/layouts/AppShell';
import { ProtectedRoute } from '@/layouts/ProtectedRoute';

// Pages
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { SuppliersPage } from '@/pages/SuppliersPage';
import { OrdersPage } from '@/pages/OrdersPage';
import { InventoryPage } from '@/pages/InventoryPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { ForecastingPage } from '@/pages/ForecastingPage';
import { RiskPage } from '@/pages/RiskPage';
import { CopilotPage } from '@/pages/CopilotPage';
import { UploadPage } from '@/pages/UploadPage';
import { AdminPage } from '@/pages/AdminPage';
import { SettingsPage } from '@/pages/SettingsPage';

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Public Login Route */}
      <Route path="/login" element={<LoginPage />} />

      {/* Protected App Shell */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />

        {/* Accessible to all roles including WORKER */}
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="inventory" element={<InventoryPage />} />

        {/* Accessible to OWNER, MANAGER, DATA_ANALYST (WORKER blocked) */}
        <Route
          path="suppliers"
          element={
            <ProtectedRoute allowedRoles={['OWNER', 'MANAGER', 'DATA_ANALYST']}>
              <SuppliersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="orders"
          element={
            <ProtectedRoute allowedRoles={['OWNER', 'MANAGER', 'DATA_ANALYST']}>
              <OrdersPage />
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
        <Route
          path="copilot"
          element={
            <ProtectedRoute allowedRoles={['OWNER', 'MANAGER', 'DATA_ANALYST']}>
              <CopilotPage />
            </ProtectedRoute>
          }
        />

        {/* Accessible to OWNER & MANAGER only */}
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

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};
