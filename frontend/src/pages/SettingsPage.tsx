/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/SettingsPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Enterprise Platform Configuration & Academic Attribution
 * WHY: Allows the Owner to customize company branding, active currency,
 *      AI models, and displays academic attribution for Vishwakarma
 *      Institute of Technology (Group 12, Guide: Prof. Amruta Mankawade).
 * USED BY: frontend/src/routes/index.tsx
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Imports and Setup
// ═══════════════════════════════════════════════════════════════════

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Settings as SettingsIcon, Save, Sparkles, Building2, GraduationCap, ShieldCheck } from 'lucide-react';
import { settingsApi } from '@/services/api';
import { Card, CardHeader } from '@/design-system/components/Card';
import { Button } from '@/design-system/components/Button';
import { Input } from '@/design-system/components/Input';
import { Badge } from '@/design-system/components/Badge';
import { Skeleton } from '@/design-system/components/Skeleton';

export const SettingsPage: React.FC = () => {
  const queryClient = useQueryClient();

  const { data: settings, isLoading } = useQuery({
    queryKey: ['system-settings'],
    queryFn: () => settingsApi.get(),
  });

  const [companyName, setCompanyName] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [theme, setTheme] = useState('light');
  const [logoUrl, setLogoUrl] = useState('');
  const [allowManagerUploads, setAllowManagerUploads] = useState(true);
  const [aiModelName, setAiModelName] = useState('meta/llama-3.1-70b-instruct');

  useEffect(() => {
    if (settings) {
      setCompanyName(settings.company_name);
      setCurrency(settings.currency);
      setTheme(settings.theme);
      setLogoUrl(settings.logo_url || '');
      setAllowManagerUploads(settings.allow_manager_uploads);
      setAiModelName(settings.ai_model_name);
    }
  }, [settings]);

  const updateMutation = useMutation({
    mutationFn: () =>
      settingsApi.update({
        company_name: companyName,
        currency,
        theme,
        logo_url: logoUrl || undefined,
        allow_manager_uploads: allowManagerUploads,
        ai_model_name: aiModelName,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['system-settings'] });
      toast.success('Enterprise configuration updated successfully');
    },
    onError: (err: any) => toast.error('Update failed', { description: err.message }),
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate();
  };

  if (isLoading) {
    return <Skeleton className="h-96 w-full rounded-2xl" />;
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-zinc-900">
          Enterprise Settings &amp; Customization
        </h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Owner-exclusive parameters for branding, currency formats, and AI Copilot configurations
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Branding & Entity Settings */}
        <Card className="space-y-4">
          <CardHeader
            title="Enterprise Branding"
            subtitle="Configure organization title, logo, and active currency"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Organization / Company Name"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              required
            />

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Reporting Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-600"
              >
                <option value="USD">USD ($) — United States Dollar</option>
                <option value="EUR">EUR (€) — Euro</option>
                <option value="GBP">GBP (£) — British Pound</option>
                <option value="INR">INR (₹) — Indian Rupee</option>
                <option value="JPY">JPY (¥) — Japanese Yen</option>
              </select>
            </div>
          </div>

          <Input
            label="Logo URL (Optional)"
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            placeholder="https://example.com/logo.svg"
          />
        </Card>

        {/* AI & Governance Knobs */}
        <Card className="space-y-4">
          <CardHeader
            title="AI Model &amp; Data Permissions"
            subtitle="Copilot model orchestration and role upload allowances"
          />

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              Active LLM Architecture (NVIDIA API)
            </label>
            <select
              value={aiModelName}
              onChange={(e) => setAiModelName(e.target.value)}
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-600"
            >
              <option value="meta/llama-3.1-70b-instruct">meta/llama-3.1-70b-instruct (Recommended)</option>
              <option value="nvidia/nemotron-4-340b-instruct">nvidia/nemotron-4-340b-instruct</option>
              <option value="mistralai/mixtral-8x22b-instruct-v0.1">mistralai/mixtral-8x22b-instruct-v0.1</option>
            </select>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 border border-zinc-200/80">
            <div>
              <p className="text-xs font-semibold text-zinc-900">Allow Manager Role CSV Uploads</p>
              <p className="text-[11px] text-zinc-500">
                When enabled, Managers can upload and blend external CSV datasets.
              </p>
            </div>
            <input
              type="checkbox"
              checked={allowManagerUploads}
              onChange={(e) => setAllowManagerUploads(e.target.checked)}
              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-zinc-300"
            />
          </div>
        </Card>

        <div className="flex justify-end">
          <Button
            type="submit"
            variant="primary"
            icon={<Save className="w-3.5 h-3.5" />}
            isLoading={updateMutation.isPending}
          >
            Save Configuration Changes
          </Button>
        </div>
      </form>

      {/* ─── ACADEMIC CAPSTONE ATTRIBUTION (VIT PUNE GROUP 12) ─── */}
      <Card className="bg-gradient-to-r from-indigo-50/40 via-white to-white border-indigo-100">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-zinc-900">Project Identity &amp; Institution</h3>
              <Badge variant="indigo" size="sm">
                Final Year Project
              </Badge>
            </div>
            <p className="text-xs text-zinc-600">
              <strong>Institution:</strong> {settings?.institution || 'Vishwakarma Institute of Technology'}
            </p>
            <p className="text-xs text-zinc-600">
              <strong>Academic Team:</strong> {settings?.group_info || 'Group 12 | Guide: Prof. Amruta Mankawade'}
            </p>
            <p className="text-[11px] text-zinc-400 font-mono mt-2 pt-2 border-t border-zinc-100">
              SmartProcure AI • Enterprise Autonomous Supply Chain Architecture • 2025
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
};
