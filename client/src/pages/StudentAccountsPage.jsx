import React, { useCallback, useEffect, useState } from 'react';
import {
  KeyRound,
  UserPlus,
  Search,
  Trash2,
  ShieldCheck,
  ShieldOff,
  Loader2,
  GraduationCap,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { EmptyState } from '@/components/shared/EmptyState';
import { LoadingState } from '@/components/shared/LoadingState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { buildQuery, formatDateTime } from '@/lib/utils';

export function StudentAccountsPage() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Create Account Dialog
  const [createTarget, setCreateTarget] = useState(null);
  const [createPassword, setCreatePassword] = useState('');
  const [createEmail, setCreateEmail] = useState('');
  const [saving, setSaving] = useState(false);

  // Reset Password Dialog
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  // Delete Account Dialog
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/student-accounts${buildQuery({ search })}`);
      setRows(res.data || []);
    } catch (err) {
      toast.error('Failed to load student accounts', err.message);
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    const t = setTimeout(loadRows, 200);
    return () => clearTimeout(t);
  }, [loadRows]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!createTarget) return;
    setSaving(true);
    try {
      const res = await api.post('/student-accounts', {
        registerNumber: createTarget.registerNumber,
        password: createPassword.trim(),
        email: createEmail.trim(),
        isActive: true,
      });
      toast.success('Student account created', res.message);
      setCreateTarget(null);
      setCreatePassword('');
      setCreateEmail('');
      loadRows();
    } catch (err) {
      toast.error('Could not create account', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateAllDefaults = async () => {
    setSaving(true);
    try {
      const res = await api.post('/student-accounts/generate-defaults');
      toast.success('Default student logins generated', res.message);
      loadRows();
    } catch (err) {
      toast.error('Bulk generation failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleResetToDefault = async (row) => {
    if (!row.account?._id) return;
    setSaving(true);
    try {
      const res = await api.put(`/student-accounts/${row.account._id}`, {
        resetToDefault: true,
      });
      toast.success('Reset to default password', res.message);
      loadRows();
    } catch (err) {
      toast.error('Default reset failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget?.account?._id) return;
    setSaving(true);
    try {
      const res = await api.put(`/student-accounts/${resetTarget.account._id}`, {
        password: newPassword,
      });
      toast.success('Password reset', res.message);
      setResetTarget(null);
      setNewPassword('');
      loadRows();
    } catch (err) {
      toast.error('Password reset failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (row) => {
    if (!row.account?._id) return;
    try {
      await api.put(`/student-accounts/${row.account._id}`, {
        isActive: !row.account.isActive,
      });
      toast.success(
        row.account.isActive ? 'Account deactivated' : 'Account activated',
        `${row.registerNumber} updated.`
      );
      loadRows();
    } catch (err) {
      toast.error('Update failed', err.message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget?.account?._id) return;
    setSaving(true);
    try {
      const res = await api.delete(`/student-accounts/${deleteTarget.account._id}`);
      toast.success('Login account removed', res.message);
      setDeleteTarget(null);
      loadRows();
    } catch (err) {
      toast.error('Delete failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  const createdCount = rows.filter((r) => Boolean(r.account)).length;

  return (
    <AppShell
      title="Student Portal Accounts"
      subtitle="Create student logins (Register Number + password), reset passwords, and manage access"
    >
      <div className="space-y-5">
        <Card>
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative max-w-sm w-full">
              <Search className="h-4 w-4 text-lavender-600/70 absolute left-3 top-3 pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search register no, name, or class..."
                className="pl-9"
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="lavender">
                {createdCount} / {rows.length} Accounts Created
              </Badge>
              {createdCount < rows.length && (
                <Button
                  size="sm"
                  onClick={handleGenerateAllDefaults}
                  disabled={saving}
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UserPlus className="h-3.5 w-3.5" />
                  )}
                  Generate Missing Logins
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {loading ? (
          <LoadingState rows={7} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="No students found"
            description="Add students in the Students Directory before creating Student Portal login accounts."
          />
        ) : (
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Register No</TableHead>
                    <TableHead>Student Name</TableHead>
                    <TableHead>Department & Class</TableHead>
                    <TableHead className="text-center">Portal Status</TableHead>
                    <TableHead>Last Login</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.registerNumber}>
                      <TableCell className="font-mono text-xs font-bold text-lavender-800">
                        {row.registerNumber}
                      </TableCell>
                      <TableCell>
                        <p className="font-semibold text-navy-900">{row.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {row.account?.email || row.studentEmail || 'No email set'}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs">
                        <p className="font-medium text-navy-800">{row.department}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {row.className} · {row.latestSemester}
                        </p>
                      </TableCell>
                      <TableCell className="text-center">
                        {!row.account ? (
                          <Badge variant="muted">No Login</Badge>
                        ) : !row.account.isActive ? (
                          <Badge variant="danger">Deactivated</Badge>
                        ) : row.account.mustChangePassword ? (
                          <Badge variant="warning">Default (Change Req.)</Badge>
                        ) : (
                          <Badge variant="success">Active</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {row.account ? formatDateTime(row.account.lastLoginAt) : '—'}
                      </TableCell>
                      <TableCell className="text-right">
                        {!row.account ? (
                          <Button
                            size="sm"
                            onClick={() => {
                              setCreateTarget(row);
                              setCreateEmail(row.studentEmail || '');
                              setCreatePassword('');
                            }}
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            Create Login
                          </Button>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleResetToDefault(row)}
                              disabled={saving}
                              title="Reset to default password (last 2 digits + @EASC)"
                            >
                              Reset Default
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setResetTarget(row);
                                setNewPassword('');
                              }}
                              title="Set custom password"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              Custom
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => handleToggleActive(row)}
                              title={row.account.isActive ? 'Deactivate login' : 'Activate login'}
                            >
                              {row.account.isActive ? (
                                <ShieldOff className="h-3.5 w-3.5 text-amber-600" />
                              ) : (
                                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-rose-600 hover:bg-rose-50"
                              onClick={() => setDeleteTarget(row)}
                              title="Delete login account"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Create Student Account Dialog */}
      <Dialog open={Boolean(createTarget)} onOpenChange={(o) => !o && setCreateTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Student Portal Login</DialogTitle>
            <DialogDescription>
              {createTarget?.registerNumber} · {createTarget?.name}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Register Number</Label>
              <Input value={createTarget?.registerNumber || ''} disabled className="font-mono" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stuEmail">Email (optional)</Label>
              <Input
                id="stuEmail"
                type="email"
                value={createEmail}
                onChange={(e) => setCreateEmail(e.target.value)}
                placeholder="student@college.edu"
              />
            </div>
            <div className="rounded-xl border border-lavender-200 bg-lavender-50 px-3.5 py-2.5 text-xs text-navy-800 space-y-1">
              <p className="font-bold text-lavender-900">Automatic Default Password Format</p>
              <p>
                Leave the password field blank to auto-generate:{' '}
                <code className="font-mono font-semibold text-lavender-800">
                  Last 2 digits of Register Number + @EASC
                </code>{' '}
                (e.g., <code className="font-mono">24CS001</code> →{' '}
                <code className="font-mono font-bold">01@EASC</code>). Stored securely with
                bcrypt; students must change it on first login.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stuPwd">Custom Initial Password (optional)</Label>
              <Input
                id="stuPwd"
                type="password"
                minLength={6}
                value={createPassword}
                onChange={(e) => setCreatePassword(e.target.value)}
                placeholder="Leave blank for default (@EASC format)"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  'Create Account'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reset Student Password Dialog */}
      <Dialog open={Boolean(resetTarget)} onOpenChange={(o) => !o && setResetTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Student Password</DialogTitle>
            <DialogDescription>
              Set a new Student Portal password for {resetTarget?.registerNumber} ({resetTarget?.name}).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="resetPwd">New Password *</Label>
              <Input
                id="resetPwd"
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setResetTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Resetting...
                  </>
                ) : (
                  'Reset Password'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Remove Student Login Account"
        description={`Remove Student Portal login access for ${deleteTarget?.registerNumber} (${deleteTarget?.name})? Academic student records and marks will NOT be deleted.`}
        confirmLabel="Remove Login"
        variant="destructive"
        loading={saving}
        onConfirm={handleDelete}
      />
    </AppShell>
  );
}

