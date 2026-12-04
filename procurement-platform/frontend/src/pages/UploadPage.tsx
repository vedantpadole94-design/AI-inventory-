/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/UploadPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: CSV Ingestion, Preview & Blending Configuration Portal
 * WHY: Enables Owners and Managers to upload external CSV files,
 *      inspect schema columns via PapaParse, choose blend modes
 *      (Replace, Append, or Custom Dataset), and persist datasets.
 * USED BY: frontend/src/routes/index.tsx
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Imports and Setup
// ═══════════════════════════════════════════════════════════════════

import React, { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Papa from 'papaparse';
import { toast } from 'sonner';
import {
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  Trash2,
  Database,
  ArrowRight,
  Layers,
  AlertCircle
} from 'lucide-react';
import { dataApi } from '@/services/api';
import { UploadedDataset } from '@/types';
import { Card, CardHeader } from '@/design-system/components/Card';
import { Button } from '@/design-system/components/Button';
import { Badge } from '@/design-system/components/Badge';
import { Skeleton } from '@/design-system/components/Skeleton';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell
} from '@/design-system/components/Table';

export const UploadPage: React.FC = () => {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [blendMode, setBlendMode] = useState<'CUSTOM' | 'APPEND' | 'REPLACE'>('CUSTOM');
  const [targetTable, setTargetTable] = useState('suppliers');
  const [clientPreview, setClientPreview] = useState<{ columns: string[]; rows: any[] } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Fetch list of active uploaded datasets
  const { data: datasets, isLoading } = useQuery({
    queryKey: ['uploaded-datasets'],
    queryFn: () => dataApi.getUploads(),
  });

  // Upload mutation
  const uploadMutation = useMutation({
    mutationFn: () => {
      if (!selectedFile) throw new Error('No file selected');
      return dataApi.uploadCSV(selectedFile, blendMode, targetTable);
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['uploaded-datasets'] });
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-kpis'] });
      toast.success('CSV dataset successfully uploaded and blended!', {
        description: `Blended ${res.row_count} rows with mode: ${blendMode}`,
      });
      setSelectedFile(null);
      setClientPreview(null);
    },
    onError: (err: any) => toast.error('Upload failed', { description: err.message }),
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => dataApi.deleteUpload(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['uploaded-datasets'] });
      toast.success('Dataset deleted successfully');
    },
    onError: (err: any) => toast.error('Delete failed', { description: err.message }),
  });

  // Client-side CSV file selection & PapaParse preview
  const handleFileChange = (file: File) => {
    if (!file.name.endsWith('.csv')) {
      toast.error('Only comma-separated (.csv) files are supported');
      return;
    }
    setSelectedFile(file);

    // Fast PapaParse client preview
    Papa.parse(file, {
      header: true,
      preview: 5,
      complete: (results) => {
        setClientPreview({
          columns: results.meta.fields || [],
          rows: results.data,
        });
      },
      error: (err) => {
        toast.error('Failed to parse CSV preview', { description: err.message });
      },
    });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.[0]) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-zinc-900">
          CSV Upload &amp; Data Blending Portal
        </h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Ingest external supplier logs, stock audits, or contracts to blend with core databases and AI Copilot
        </p>
      </div>

      {/* ─── UPLOAD ZONE & PREVIEW ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Drag & Drop Zone */}
        <Card className="lg:col-span-5 space-y-4">
          <CardHeader
            title="Upload CSV File"
            subtitle="Drag &amp; drop or browse local files"
          />

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-colors ${
              isDragging
                ? 'border-indigo-600 bg-indigo-50/50'
                : 'border-zinc-300 hover:border-zinc-400 bg-zinc-50/50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={(e) => e.target.files?.[0] && handleFileChange(e.target.files[0])}
              className="hidden"
            />
            <div className="w-12 h-12 rounded-xl bg-white border border-zinc-200 shadow-2xs flex items-center justify-center text-indigo-600 mx-auto mb-3">
              <UploadCloud className="w-6 h-6" />
            </div>
            <p className="text-xs font-semibold text-zinc-900">
              {selectedFile ? selectedFile.name : 'Click to browse or drag CSV file here'}
            </p>
            <p className="text-[11px] text-zinc-400 mt-1">
              Supports standard CSV formatting with column headers
            </p>
          </div>

          {selectedFile && (
            <div className="space-y-4 pt-2">
              {/* Blending Mode Selection */}
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Blending Mode Strategy
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'CUSTOM', label: 'Custom Dataset', desc: 'Separate blended file' },
                    { id: 'APPEND', label: 'Append Rows', desc: 'Merge with table' },
                    { id: 'REPLACE', label: 'Replace Table', desc: 'Overwrite data' },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setBlendMode(mode.id as any)}
                      className={`p-2.5 text-left rounded-xl border text-xs transition-all cursor-pointer ${
                        blendMode === mode.id
                          ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900 font-semibold'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                      }`}
                    >
                      <span className="block">{mode.label}</span>
                      <span className="text-[10px] text-zinc-400 font-normal">{mode.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Target Table Dropdown */}
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Target Entity
                </label>
                <select
                  value={targetTable}
                  onChange={(e) => setTargetTable(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-600"
                >
                  <option value="suppliers">Suppliers (Match on name, quality, spend)</option>
                  <option value="inventory">Inventory (Match on item_name, stock)</option>
                  <option value="purchase_orders">Purchase Orders</option>
                  <option value="custom">Custom Analytical Dataset</option>
                </select>
              </div>

              <Button
                variant="primary"
                className="w-full"
                isLoading={uploadMutation.isPending}
                onClick={() => uploadMutation.mutate()}
              >
                Confirm &amp; Blend Dataset
              </Button>
            </div>
          )}
        </Card>

        {/* Right: Client Preview Pane */}
        <Card className="lg:col-span-7">
          <CardHeader
            title="Data Preview (First 5 Rows)"
            subtitle={
              selectedFile
                ? `Inspecting schema for ${selectedFile.name}`
                : 'Select or drop a CSV file to inspect columns and preview rows'
            }
          />

          {clientPreview ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                <span className="text-zinc-400">Detected Columns:</span>
                {clientPreview.columns.map((col, idx) => (
                  <span
                    key={idx}
                    className="bg-zinc-100 text-zinc-700 px-2 py-0.5 rounded border border-zinc-200"
                  >
                    {col}
                  </span>
                ))}
              </div>

              <div className="overflow-x-auto border border-zinc-200 rounded-lg">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-600 font-semibold">
                    <tr>
                      {clientPreview.columns.slice(0, 5).map((col) => (
                        <th key={col} className="p-2.5 truncate max-w-[120px]">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {clientPreview.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-zinc-50/60 font-mono text-[11px]">
                        {clientPreview.columns.slice(0, 5).map((col) => (
                          <td key={col} className="p-2.5 truncate max-w-[120px] text-zinc-700">
                            {row[col] ?? '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center text-zinc-400 text-xs">
              <FileSpreadsheet className="w-8 h-8 mb-2 text-zinc-300 stroke-[1.5]" />
              <p>No active file chosen for preview.</p>
              <p className="text-[11px] text-zinc-400 mt-1">
                Tip: You can use sample CSVs in <code>backend/data/sample_uploads/</code>
              </p>
            </div>
          )}
        </Card>
      </div>

      {/* ─── ACTIVE UPLOADED DATASETS TABLE ─── */}
      <Card>
        <CardHeader
          title="Active Uploaded &amp; Blended Datasets"
          subtitle="All files currently available to the AI Copilot and statistical engines"
        />

        {isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : datasets && datasets.length > 0 ? (
          <Table>
            <TableHead>
              <tr>
                <TableHeaderCell>Filename</TableHeaderCell>
                <TableHeaderCell>Uploader</TableHeaderCell>
                <TableHeaderCell>Rows</TableHeaderCell>
                <TableHeaderCell>Columns</TableHeaderCell>
                <TableHeaderCell>Blend Mode</TableHeaderCell>
                <TableHeaderCell>Upload Date</TableHeaderCell>
                <TableHeaderCell className="text-right">Actions</TableHeaderCell>
              </tr>
            </TableHead>
            <TableBody>
              {datasets.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                      <span className="font-semibold text-zinc-900">{d.original_name}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-zinc-700">{d.uploader_name || 'System Admin'}</span>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-zinc-700">{d.row_count} rows</span>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs text-zinc-500">
                      {d.column_names.slice(0, 3).join(', ')}
                      {d.column_names.length > 3 && ` +${d.column_names.length - 3} more`}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={d.blend_mode === 'REPLACE' ? 'rose' : 'indigo'} size="sm">
                      {d.blend_mode}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs text-zinc-500">
                      {d.upload_date ? d.upload_date.slice(0, 10) : 'N/A'}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <button
                      onClick={() => deleteMutation.mutate(d.id)}
                      className="text-zinc-400 hover:text-rose-600 transition-colors p-1"
                      title="Delete Dataset"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="py-8 text-center text-xs text-zinc-500">
            No custom CSV datasets uploaded yet. Core system tables are active.
          </div>
        )}
      </Card>
    </div>
  );
};
