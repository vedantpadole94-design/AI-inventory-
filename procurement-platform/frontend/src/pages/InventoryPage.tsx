/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/InventoryPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Warehouse Inventory & Physical Stock Management
 * WHY: Primary working view accessible to ALL authenticated roles,
 *      specifically configured for WORKER role stock inspection and replenishment.
 * USED BY: frontend/src/routes/index.tsx
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Imports and Setup
// ═══════════════════════════════════════════════════════════════════

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Boxes, Plus, Search, AlertTriangle, CheckCircle2, MapPin } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { inventoryApi } from '@/services/api';
import { InventoryItem } from '@/types';
import { Card } from '@/design-system/components/Card';
import { Button } from '@/design-system/components/Button';
import { Input } from '@/design-system/components/Input';
import { Badge } from '@/design-system/components/Badge';
import { Modal } from '@/design-system/components/Modal';
import { Skeleton } from '@/design-system/components/Skeleton';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell
} from '@/design-system/components/Table';
import { formatCurrency } from '@/lib/utils';

export const InventoryPage: React.FC = () => {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const isOwner = user?.role === 'OWNER';
  const isWorker = user?.role === 'WORKER';

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Form fields
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('Raw Materials');
  const [formStock, setFormStock] = useState(100);
  const [formROP, setFormROP] = useState(40);
  const [formPrice, setFormPrice] = useState(50.0);
  const [formLocation, setFormLocation] = useState('Warehouse A-01');

  // Query
  const { data: inventory, isLoading } = useQuery({
    queryKey: ['inventory', search, categoryFilter],
    queryFn: () =>
      inventoryApi.getAll({
        search: search || undefined,
        category: categoryFilter || undefined,
      }),
  });

  // Create mutation (Owner only)
  const createMutation = useMutation({
    mutationFn: (data: Partial<InventoryItem>) => inventoryApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      toast.success('Inventory SKU added successfully');
      setIsAddModalOpen(false);
      setFormName('');
    },
    onError: (err: any) => toast.error('Creation failed', { description: err.message }),
  });

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      item_name: formName,
      category: formCategory,
      stock_level: Number(formStock),
      reorder_point: Number(formROP),
      unit_price: Number(formPrice),
      warehouse_location: formLocation,
      status: Number(formStock) <= Number(formROP) ? 'Reorder Required' : 'In Stock',
    });
  };

  const statusVariant = (st: string): 'emerald' | 'amber' | 'rose' | 'zinc' => {
    if (st === 'In Stock') return 'emerald';
    if (st === 'Low Stock') return 'amber';
    return 'rose';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900">
            Warehouse Inventory &amp; Stock Levels
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Physical stock counts, buffer safety thresholds, and bin storage locations
          </p>
        </div>

        {isOwner && (
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => setIsAddModalOpen(true)}
          >
            Add Inventory SKU
          </Button>
        )}
      </div>

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            placeholder="Search items by name..."
            icon={<Search className="w-4 h-4" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-600"
          >
            <option value="">All Categories</option>
            <option value="Electronics">Electronics</option>
            <option value="Raw Materials">Raw Materials</option>
            <option value="Mechanical">Mechanical</option>
            <option value="Packaging">Packaging</option>
            <option value="Chemicals">Chemicals</option>
          </select>
        </div>
      </Card>

      {/* Inventory Table */}
      {isLoading ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : inventory && inventory.length > 0 ? (
        <Table>
          <TableHead>
            <tr>
              <TableHeaderCell>Item Description</TableHeaderCell>
              <TableHeaderCell>Category</TableHeaderCell>
              <TableHeaderCell>Warehouse Bin</TableHeaderCell>
              <TableHeaderCell>Current Stock</TableHeaderCell>
              <TableHeaderCell>Reorder Threshold (ROP)</TableHeaderCell>
              {!isWorker && <TableHeaderCell>Unit Value</TableHeaderCell>}
              <TableHeaderCell>Inventory Status</TableHeaderCell>
            </tr>
          </TableHead>
          <TableBody>
            {inventory.map((item) => {
              const isLow = item.stock_level <= item.reorder_point;
              return (
                <TableRow key={item.id} className={isLow ? 'bg-rose-50/20' : undefined}>
                  <TableCell>
                    <span className="font-semibold text-zinc-900">{item.item_name}</span>
                  </TableCell>
                  <TableCell>
                    <span className="text-zinc-700">{item.category}</span>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5 font-mono text-xs text-zinc-600">
                      <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                      <span>{item.warehouse_location}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className={`font-mono font-bold text-sm ${isLow ? 'text-rose-600' : 'text-zinc-900'}`}>
                      {new Intl.NumberFormat().format(item.stock_level)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-zinc-500">
                      {new Intl.NumberFormat().format(item.reorder_point)} units
                    </span>
                  </TableCell>
                  {!isWorker && (
                    <TableCell>
                      <span className="font-mono text-zinc-700">
                        {formatCurrency(item.unit_price)}
                      </span>
                    </TableCell>
                  )}
                  <TableCell>
                    <Badge variant={statusVariant(item.status)} size="sm">
                      {item.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      ) : (
        <Card className="py-12 text-center text-zinc-500 text-xs">
          No inventory records found.
        </Card>
      )}

      {/* Modal: Add Inventory SKU */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add Inventory SKU"
        description="Register a new warehouse item into the inventory control system."
      >
        <form onSubmit={handleCreateItem} className="space-y-3.5">
          <Input
            label="Item Name / Part Number"
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
            required
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Category</label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-600"
              >
                <option value="Raw Materials">Raw Materials</option>
                <option value="Electronics">Electronics</option>
                <option value="Mechanical">Mechanical</option>
                <option value="Packaging">Packaging</option>
                <option value="Chemicals">Chemicals</option>
              </select>
            </div>
            <Input
              label="Warehouse Bin Location"
              value={formLocation}
              onChange={(e) => setFormLocation(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Initial Stock"
              type="number"
              value={formStock}
              onChange={(e) => setFormStock(Number(e.target.value))}
              required
            />
            <Input
              label="Reorder Point (ROP)"
              type="number"
              value={formROP}
              onChange={(e) => setFormROP(Number(e.target.value))}
              required
            />
            <Input
              label="Unit Cost (USD)"
              type="number"
              step="0.01"
              value={formPrice}
              onChange={(e) => setFormPrice(Number(e.target.value))}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={createMutation.isPending}>
              Register SKU
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
