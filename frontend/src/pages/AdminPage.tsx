/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/AdminPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Owner-Only Administration, Role Governance & Edit Approval Center
 * WHY: Enforces strict enterprise RBAC:
 *      - User role assignment and identity provisioning
 *      - Manager Edit Request queue with live JSON change diff inspection
 *      - 1-click Approval with immediate database execution
 * USED BY: frontend/src/routes/index.tsx
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Imports and Setup
// ═══════════════════════════════════════════════════════════════════

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ShieldCheck,
  UserCheck,
  Check,
  X,
  Clock,
  UserPlus,
  AlertCircle,
  FileText
} from 'lucide-react';
import { adminApi, authApi } from '@/services/api';
import { User, EditRequest, UserRole } from '@/types';
import { Card, CardHeader } from '@/design-system/components/Card';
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

export const AdminPage: React.FC = () => {
  const queryClient = useQueryClient();

  // Modals state
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newPassword, setNewPassword] = useState('Password@123');
  const [newRole, setNewRole] = useState<UserRole>('DATA_ANALYST');

  // Query: Users
  const { data: users, isLoading: usersLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => adminApi.getUsers(),
  });

  // Query: Edit Requests
  const { data: editRequests, isLoading: requestsLoading } = useQuery({
    queryKey: ['admin-edit-requests'],
    queryFn: () => adminApi.getEditRequests(),
  });

  // Mutation: Update User Role
  const updateRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: number; role: string }) =>
      adminApi.updateUserRole(userId, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success('User role updated successfully');
    },
    onError: (err: any) => toast.error('Role update failed', { description: err.message }),
  });

  // Mutation: Provision New User
  const registerMutation = useMutation({
    mutationFn: () =>
      authApi.register({
        email: newEmail,
        password: newPassword,
        full_name: newFullName,
        role: newRole,
      }),
    onSuccess: (newUser) => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success(`User '${newUser.full_name}' provisioned as ${newUser.role}`);
      setIsInviteModalOpen(false);
      setNewEmail('');
      setNewFullName('');
    },
    onError: (err: any) => toast.error('User creation failed', { description: err.message }),
  });

  // Mutation: Approve Edit Request
  const approveMutation = useMutation({
    mutationFn: (requestId: number) => adminApi.approveEditRequest(requestId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-edit-requests'] });
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      toast.success('Edit request approved and applied to database');
    },
    onError: (err: any) => toast.error('Approval failed', { description: err.message }),
  });

  // Mutation: Reject Edit Request
  const rejectMutation = useMutation({
    mutationFn: (requestId: number) => adminApi.rejectEditRequest(requestId, 'Rejected by platform Owner.'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-edit-requests'] });
      toast.success('Edit request rejected');
    },
    onError: (err: any) => toast.error('Rejection failed', { description: err.message }),
  });

  const roleBadgeColor = (r: string): 'indigo' | 'blue' | 'emerald' | 'zinc' => {
    switch (r) {
      case 'OWNER': return 'indigo';
      case 'MANAGER': return 'blue';
      case 'DATA_ANALYST': return 'emerald';
      default: return 'zinc';
    }
  };

  const pendingRequests = editRequests?.filter((r) => r.status === 'PENDING') || [];
  const reviewedRequests = editRequests?.filter((r) => r.status !== 'PENDING') || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900">
            Owner Governance &amp; Administration
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Manage user roles, review pending Manager edit proposals, and execute approvals
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          icon={<UserPlus className="w-3.5 h-3.5" />}
          onClick={() => setIsInviteModalOpen(true)}
        >
          Provision User Account
        </Button>
      </div>

      {/* ─── PENDING MANAGER EDIT REQUESTS (APPROVAL QUEUE) ─── */}
      <Card className="border-indigo-100/80 bg-white">
        <CardHeader
          title={`Manager Approval Queue (${pendingRequests.length} Pending)`}
          subtitle="Proposed operational updates awaiting Owner validation before database write"
        />

        {requestsLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : pendingRequests.length > 0 ? (
          <div className="space-y-3">
            {pendingRequests.map((req) => {
              let parsedChanges: Record<string, any> = {};
              try {
                parsedChanges = JSON.parse(req.requested_changes);
              } catch {
                parsedChanges = { raw: req.requested_changes };
              }

              return (
                <div
                  key={req.id}
                  className="p-4 rounded-xl border border-zinc-200/90 bg-zinc-50/50 hover:bg-zinc-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 max-w-xl">
                    <div className="flex items-center gap-2">
                      <Badge variant="blue" size="sm">
                        {req.target_entity.toUpperCase()}
                      </Badge>
                      <span className="text-xs font-semibold text-zinc-900">
                        Target ID #{req.target_id || 'New Record'}
                      </span>
                      <span className="text-xs text-zinc-400">•</span>
                      <span className="text-xs text-zinc-500">
                        Proposed by <strong>{req.manager_name}</strong>
                      </span>
                    </div>

                    <p className="text-xs text-zinc-600">
                      <strong>Reason:</strong> {req.reason || 'No justification entered.'}
                    </p>

                    {/* Change Diff Preview */}
                    <div className="p-2.5 rounded-lg bg-white border border-zinc-200 font-mono text-[11px] text-zinc-800">
                      <div className="text-[10px] text-zinc-400 uppercase mb-1">Proposed Key/Value Changes:</div>
                      {Object.entries(parsedChanges).map(([k, v]) => (
                        <div key={k} className="flex gap-2">
                          <span className="text-indigo-600 font-semibold">{k}:</span>
                          <span>{String(v)}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex sm:flex-col gap-2 shrink-0">
                    <Button
                      variant="primary"
                      size="sm"
                      icon={<Check className="w-3.5 h-3.5" />}
                      isLoading={approveMutation.isPending}
                      onClick={() => approveMutation.mutate(req.id)}
                    >
                      Approve &amp; Execute
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-rose-600 hover:text-rose-700"
                      icon={<X className="w-3.5 h-3.5" />}
                      isLoading={rejectMutation.isPending}
                      onClick={() => rejectMutation.mutate(req.id)}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-zinc-500">
            No pending manager edit requests. All proposals have been resolved.
          </div>
        )}
      </Card>

      {/* ─── PLATFORM USER DIRECTORY & ROLE MANAGEMENT ─── */}
      <Card>
        <CardHeader
          title="Registered Users &amp; RBAC Roles"
          subtitle="Change account permissions between Owner, Manager, Data Analyst, and Worker"
        />

        {usersLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : users && users.length > 0 ? (
          <Table>
            <TableHead>
              <tr>
                <TableHeaderCell>User</TableHeaderCell>
                <TableHeaderCell>Role</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Created Date</TableHeaderCell>
                <TableHeaderCell className="text-right">Modify Role</TableHeaderCell>
              </tr>
            </TableHead>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <div className="font-semibold text-zinc-900">{u.full_name}</div>
                    <div className="text-xs text-zinc-400 font-mono">{u.email}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={roleBadgeColor(u.role)} size="sm">
                      {u.role}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-emerald-600 font-medium">Active</span>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs text-zinc-500">
                      {u.created_at ? u.created_at.slice(0, 10) : 'N/A'}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <select
                      value={u.role}
                      onChange={(e) => updateRoleMutation.mutate({ userId: u.id, role: e.target.value })}
                      className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs text-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-600"
                    >
                      <option value="OWNER">OWNER</option>
                      <option value="MANAGER">MANAGER</option>
                      <option value="DATA_ANALYST">DATA ANALYST</option>
                      <option value="WORKER">WORKER</option>
                    </select>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : null}
      </Card>

      {/* ─── HISTORICAL EDIT REQUEST AUDIT LOG ─── */}
      {reviewedRequests.length > 0 && (
        <Card>
          <CardHeader
            title="Resolved Approval Audit Log"
            subtitle="Archive of approved and rejected manager proposals"
          />

          <Table>
            <TableHead>
              <tr>
                <TableHeaderCell>Entity &amp; Target</TableHeaderCell>
                <TableHeaderCell>Manager</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Reviewed Date</TableHeaderCell>
              </tr>
            </TableHead>
            <TableBody>
              {reviewedRequests.slice(0, 5).map((req) => (
                <TableRow key={req.id}>
                  <TableCell>
                    <span className="font-semibold text-zinc-900 uppercase">
                      {req.target_entity} #{req.target_id}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="text-zinc-700">{req.manager_name}</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={req.status === 'APPROVED' ? 'emerald' : 'rose'} size="sm">
                      {req.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs text-zinc-500">
                      {req.reviewed_at ? req.reviewed_at.slice(0, 10) : 'N/A'}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Modal: Provision User */}
      <Modal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        title="Provision User Account"
        description="Create a new platform member and assign their RBAC access level."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            registerMutation.mutate();
          }}
          className="space-y-3.5"
        >
          <Input
            label="Full Name"
            value={newFullName}
            onChange={(e) => setNewFullName(e.target.value)}
            placeholder="e.g. Dr. Alex Mercer"
            required
          />

          <Input
            label="Enterprise Email"
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="alex@smartprocure.ai"
            required
          />

          <Input
            label="Temporary Password"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Assigned Role</label>
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as any)}
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-600"
            >
              <option value="OWNER">OWNER (Full Admin Access)</option>
              <option value="MANAGER">MANAGER (Operations &amp; Edit Proposals)</option>
              <option value="DATA_ANALYST">DATA ANALYST (Read-Only Analytics)</option>
              <option value="WORKER">WORKER (Inventory Stock Levels Only)</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsInviteModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={registerMutation.isPending}>
              Provision User
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
