/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/CopilotPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: AI Procurement Copilot with Dynamic CSV Data Blending
 * WHY: Delivers conversational intelligence over core database records
 *      and blended custom CSV uploads with NVIDIA Nemotron synthesis,
 *      inline dynamic charts, source citations, and RBAC governance.
 * USED BY: frontend/src/routes/index.tsx
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Imports and Setup
// ═══════════════════════════════════════════════════════════════════

import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Bot,
  User as UserIcon,
  Send,
  UploadCloud,
  FileSpreadsheet,
  Sparkles,
  Database,
  ArrowRight,
  ShieldAlert,
  Loader2
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { copilotApi, dataApi } from '@/services/api';
import { CopilotMessage, UploadedDataset } from '@/types';
import { Card } from '@/design-system/components/Card';
import { Button } from '@/design-system/components/Button';
import { Badge } from '@/design-system/components/Badge';
import { AnimatedBarChart } from '@/design-system/charts/AnimatedBarChart';
import { AnimatedPieChart } from '@/design-system/charts/AnimatedPieChart';
import { AnimatedLineChart } from '@/design-system/charts/AnimatedLineChart';

export const CopilotPage: React.FC = () => {
  const { user } = useAuthStore();
  const isWorker = user?.role === 'WORKER';
  const canUpload = user?.role === 'OWNER' || user?.role === 'MANAGER';

  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: (
        `Intelligence for every procurement decision.\n\n` +
        `Explore procurement records, investigate supplier risks, and understand operational trends. ` +
        `Answers are generated from the connected platform data and include available source citations.\n\n` +
        `Try a question about suppliers, orders, inventory, or uploaded CSV datasets.`
      ),
      citations: ['SmartProcure Blended Core Engine'],
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Fetch active uploaded datasets for blending indicator
  const { data: uploads, refetch: refetchUploads } = useQuery({
    queryKey: ['copilot-uploads'],
    queryFn: () => dataApi.getUploads(),
  });

  // Auto-scroll chat to bottom
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Copilot Query Mutation
  const queryMutation = useMutation({
    mutationFn: (text: string) => copilotApi.query(text),
    onSuccess: (data) => {
      const assistantMsg: CopilotMessage = {
        id: `msg-${Date.now()}`,
        sender: 'assistant',
        text: data.answer,
        chart_type: data.chart_type,
        chart_data: data.chart_data,
        chart_title: data.chart_title,
        citations: data.citations,
        blended_sources: data.blended_sources,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    },
    onError: (err: any) => {
      toast.error('Query Failed', { description: err.message });
      const errorMsg: CopilotMessage = {
        id: `msg-${Date.now()}`,
        sender: 'assistant',
        text: `⚠️ **Processing Error:** ${err.message}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    },
  });

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || queryMutation.isPending) return;

    const userMsg: CopilotMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: prompt,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    const currentPrompt = prompt;
    setPrompt('');
    queryMutation.mutate(currentPrompt);
  };

  // Direct CSV upload in chat
  const handleChatFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const res = await dataApi.uploadCSV(file, 'CUSTOM');
      await refetchUploads();
      toast.success(`Blended dataset '${file.name}' successfully!`);

      // Add notification to chat
      const uploadNotice: CopilotMessage = {
        id: `upload-${Date.now()}`,
        sender: 'assistant',
        text: (
          `📁 **Blended New CSV Dataset: \`${file.name}\`**\n\n` +
          `• **Rows ingested:** ${res.row_count}\n` +
          `• **Columns detected:** ${res.columns.join(', ')}\n` +
          `• **Blend Target:** ${res.detected_target_table || 'Custom Blended Locus'}\n\n` +
          `You can now ask questions about this combined dataset!`
        ),
        citations: [`Uploaded CSV: ${file.name}`],
        blended_sources: [`Uploaded CSV: ${file.name}`],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, uploadNotice]);
    } catch (err: any) {
      toast.error('Upload failed', { description: err.message });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-9rem)] min-h-[440px] max-w-5xl mx-auto space-y-4">
      {/* ─── COPILOT HEADER & BLENDED DATA INDICATOR ─── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-zinc-200/80">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-card ring-4 ring-indigo-100/70">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-zinc-900 tracking-tight flex items-center gap-2">
              Intelligence for every procurement decision
              <span className="hidden sm:inline-flex text-[10px] font-mono bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full border border-indigo-200/60">
                DATA CONNECTED
              </span>
            </h1>
            <p className="text-xs text-zinc-500">
              Discover insights, investigate supplier risks, and optimize procurement operations with grounded answers.
            </p>
          </div>
        </div>

        {/* Active blended sources count */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-zinc-50 border border-zinc-200 text-xs text-zinc-600 font-mono">
            <Database className="w-3.5 h-3.5 text-indigo-600" />
              <span>Connected sources: <strong>{1 + (uploads?.length || 0)}</strong></span>
          </div>

          {canUpload && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleChatFileUpload}
                className="hidden"
              />
              <Button
                variant="outline"
                size="sm"
                icon={<UploadCloud className="w-3.5 h-3.5 text-indigo-600" />}
                onClick={() => fileInputRef.current?.click()}
                isLoading={isUploading}
              >
                Blend CSV in Chat
              </Button>
            </>
          )}
        </div>
      </div>

      {/* ─── CHAT MESSAGES SCROLL AREA ─── */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1">
        {messages.length === 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pb-2">
            {['Analyze our supplier performance', 'Identify high-risk suppliers', 'Predict upcoming delivery delays', 'Explain our procurement spending', 'Identify inventory shortages'].map((question) => (
              <button key={question} type="button" onClick={() => setPrompt(question)} className="surface-card flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-xs font-medium text-zinc-700 transition-colors hover:border-indigo-300 hover:text-indigo-700">
                <span>{question}</span><ArrowRight className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
              </button>
            ))}
          </div>
        )}
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
            >
              {/* Avatar */}
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0 mt-0.5 ${
                  isUser ? 'bg-zinc-800' : 'bg-indigo-600'
                }`}
              >
                {isUser ? <UserIcon className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              {/* Message Bubble */}
              <div
                className={`max-w-2xl rounded-2xl p-4 text-[13px] leading-relaxed ${
                  isUser
                    ? 'bg-zinc-900 text-white rounded-tr-xs'
                    : 'bg-white border border-zinc-200/90 text-zinc-800 shadow-2xs rounded-tl-xs'
                }`}
              >
                {/* Text Content */}
                <div className="space-y-2 whitespace-pre-wrap">
                  {msg.text.split('\n').map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                </div>

                {/* Inline Chart Rendering */}
                {msg.chart_data && msg.chart_type && (
                  <div className="mt-4 pt-3 border-t border-zinc-100 bg-zinc-50/70 p-3 rounded-xl border">
                    {msg.chart_title && (
                      <p className="text-xs font-semibold text-zinc-900 mb-2 font-sans">
                        📊 {msg.chart_title}
                      </p>
                    )}
                    {msg.chart_type === 'bar' && (
                      <AnimatedBarChart data={msg.chart_data as any} height={200} />
                    )}
                    {msg.chart_type === 'pie' && (
                      <AnimatedPieChart data={msg.chart_data as any} height={200} />
                    )}
                    {msg.chart_type === 'line' && (
                      <AnimatedLineChart
                        data={msg.chart_data}
                        dataKey="value"
                        height={200}
                      />
                    )}
                  </div>
                )}

                {/* Source Citations */}
                {msg.citations && msg.citations.length > 0 && (
                  <div className="mt-3 pt-2 border-t border-zinc-100/80 flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-400">
                    <span className="font-mono uppercase">Sources:</span>
                    {msg.citations.map((c, idx) => (
                      <span
                        key={idx}
                        className="font-mono bg-zinc-100 text-zinc-600 px-1.5 py-0.5 rounded border border-zinc-200"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                )}

                <div className={`text-[10px] text-right mt-1.5 ${isUser ? 'text-zinc-400' : 'text-zinc-400'}`}>
                  {msg.timestamp}
                </div>
              </div>
            </div>
          );
        })}

        {queryMutation.isPending && (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="p-3 bg-white border border-zinc-200 rounded-2xl flex items-center gap-2 text-xs text-zinc-500 shadow-2xs">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              <span>Checking connected procurement data…</span>
            </div>
          </div>
        )}

        <div ref={chatBottomRef} />
      </div>

      {/* ─── PROMPT INPUT BAR ─── */}
      <form onSubmit={handleSendMessage} className="relative">
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={
            isWorker
              ? 'Ask warehouse stock & inventory questions...'
              : 'Ask questions across suppliers, spend, risk, or uploaded CSVs...'
          }
          className="w-full rounded-2xl border border-zinc-200 bg-white py-3.5 pl-4 pr-12 text-xs text-zinc-900 placeholder:text-zinc-400 shadow-sm focus:border-indigo-600 focus:outline-none focus:ring-1 focus:ring-indigo-600"
        />
        <button
          type="submit"
          disabled={!prompt.trim() || queryMutation.isPending}
          className="absolute right-2 top-2 p-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
