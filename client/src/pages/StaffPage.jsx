import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Search, UserCog } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { buildQuery, formatDateTime } from '@/lib/utils';

const EMPTY = {
  name: '',
  email: '',
  employeeId: '',
  department: 'Computer Science',
  designation: 'Assistant Professor',
  phone: '',
  role: 'staff',
  password: '',
  isActive: true,
};

export function StaffPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [staff, setStaff] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/staff${buildQuery({ search })}`);
      setStaff(res.data || []);
    } catch (err) {
      toast.error('Failed to load staff', err.message);
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    const t = setTimeout(loadStaff, 200);
    return () => clearTimeout(t);
  }, [loadStaff]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setDialogOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setForm({
      name: u.name,
      email: u.email,
      employeeId: u.employeeId || '',
      department: u.department,
      designation: u.designation || '',
      phone: u.phone || '',
      role: u.role,
      password: '',
      isActive: u.isActive !== false,
    });
    setDialogOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/staff/${editing._id}`, form);
        toast.success('Account updated', `${form.name} updated.`);
      } else {
        await api.post('/staff', form);
        toast.success('Account created', `${form.name} can now log in.`);
      }
      setDialogOpen(false);
      loadStaff();
    } catch (err) {
      toast.error('Save failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/staff/${deleteTarget._id}`);
      toast.success('User deleted', `${deleteTarget.name} removed.`);
      setDeleteTarget(null);
      loadStaff();
    } catch (err) {
      toast.error('Delete failed', err.message);
    }
  };

  return (
    <AppShell
      title="Staff & User Management"
      subtitle="Create and manage faculty accounts, roles, and access permissions"
    >
      <div className="space-y-5">
        <Card>
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative max-w-sm w-full">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search faculty name, email, or ID..."
                className="pl-9"
              />
            </div>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add Staff / Admin
            </Button>
          </CardContent>
        </Card>

        {loading ? (
          <LoadingState rows={5} />
        ) : staff.length === 0 ? (
          <EmptyState
            icon={UserCog}
            title="No staff accounts found"
            description="Add faculty members so they can be assigned subjects and enter marks."
          />
        ) : (
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Employee ID</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead className="text-center">Role</TableHead>
                    <TableHead className="text-center">Subjects</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead>Last Login</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {staff.map((u) => (
                    <TableRow key={u._id}>
                      <TableCell>
                        <p className="font-semibold text-slate-900">{u.name}</p>
                        <p className="text-[11px] text-muted-foreground">{u.email}</p>
                      </TableCell>
                      <TableCell className="font-mono text-xs font-bold text-slate-700">
                        {u.employeeId || '—'}
                      </TableCell>
                      <TableCell className="text-xs">
                        <p>{u.department}</p>
                        <p className="text-[11px] text-muted-foreground">{u.designation}</p>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant={u.role === 'admin' ? 'lavender' : 'default'} className="capitalize">
                          {u.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center font-bold tabular-nums text-xs">
                        {u.assignedSubjectCount ?? 0}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant={u.isActive ? 'success' : 'muted'}>
                          {u.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDateTime(u.lastLoginAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(u)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          {u._id !== currentUser?._id && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-rose-600 hover:bg-rose-50"
                              onClick={() => setDeleteTarget(u)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit User Account' : 'Create Staff / Admin Account'}</DialogTitle>
            <DialogDescription>
              {editing ? 'Leave password blank to keep the existing password.' : 'Password will be securely hashed with bcrypt.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Full Name *</Label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Employee ID</Label>
                <Input
                  value={form.employeeId}
                  onChange={(e) => setForm((p) => ({ ...p, employeeId: e.target.value.toUpperCase() }))}
                  placeholder="FAC105"
                  className="font-mono uppercase"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Institutional Email *</Label>
                <Input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Department *</Label>
                <Input
                  required
                  value={form.department}
                  onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Designation</Label>
                <Input
                  value={form.designation}
                  onChange={(e) => setForm((p) => ({ ...p, designation: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Role *</Label>
                <Select value={form.role} onValueChange={(v) => setForm((p) => ({ ...p, role: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="staff">Staff (Faculty)</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{editing ? 'New Password (optional)' : 'Password *'}</Label>
                <Input
                  type="password"
                  required={!editing}
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder={editing ? 'Unchanged' : 'Min 6 characters'}
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-lavender-50 p-3">
              <Label htmlFor="staff-active">Account Active</Label>
              <Switch
                id="staff-active"
                checked={form.isActive}
                onCheckedChange={(v) => setForm((p) => ({ ...p, isActive: v }))}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : editing ? 'Update Account' : 'Create Account'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete User Account"
        description={`Delete ${deleteTarget?.name} (${deleteTarget?.email})? Subjects assigned to them will be marked unassigned.`}
        confirmLabel="Delete Account"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </AppShell>
  );
}

