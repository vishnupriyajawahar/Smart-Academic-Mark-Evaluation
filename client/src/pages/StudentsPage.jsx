import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Pencil, Trash2, Users, FileBadge2 } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { StatusBadge } from '@/components/shared/StatusBadge';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useAuth } from '@/context/AuthContext';
import { useAcademic } from '@/context/AcademicContext';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { buildQuery } from '@/lib/utils';

const EMPTY_FORM = {
  registerNumber: '',
  name: '',
  email: '',
  phone: '',
  department: '',
  className: '',
  batch: '',
  academicYear: '',
  semester: '',
  status: 'active',
};

export function StudentsPage() {
  const { isAdmin } = useAuth();
  const { academicYears, semesters, settings, currentYear, currentSemester } = useAcademic();
  const toast = useToast();

  const [filters, setFilters] = useState({
    academicYear: '',
    semester: '',
    department: 'all',
    className: 'all',
  });
  const [search, setSearch] = useState('');
  const [meta, setMeta] = useState({ departments: [], classes: [] });
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (currentYear && !filters.academicYear) {
      setFilters((p) => ({
        ...p,
        academicYear: currentYear._id,
        semester: currentSemester?._id || 'all',
      }));
    }
  }, [currentYear, currentSemester, filters.academicYear]);

  const filterSemesters = useMemo(() => {
    if (!filters.academicYear || filters.academicYear === 'all') return semesters;
    return semesters.filter(
      (s) => (s.academicYear?._id || s.academicYear) === filters.academicYear
    );
  }, [semesters, filters.academicYear]);

  const formSemesters = useMemo(() => {
    if (!form.academicYear) return semesters;
    return semesters.filter(
      (s) => (s.academicYear?._id || s.academicYear) === form.academicYear
    );
  }, [semesters, form.academicYear]);

  const loadStudents = useCallback(async () => {
    if (!filters.academicYear) return;
    setLoading(true);
    try {
      const qs = buildQuery({ ...filters, search, limit: 250 });
      const [stuRes, metaRes] = await Promise.all([
        api.get(`/students${qs}`),
        api.get(
          `/students/meta/filters${buildQuery({
            academicYear: filters.academicYear,
            semester: filters.semester,
          })}`
        ),
      ]);
      setStudents(stuRes.data || []);
      setMeta(metaRes.data || { departments: [], classes: [] });
    } catch (err) {
      toast.error('Failed to load students', err.message);
    } finally {
      setLoading(false);
    }
  }, [filters, search, toast]);

  useEffect(() => {
    const t = setTimeout(loadStudents, 200);
    return () => clearTimeout(t);
  }, [loadStudents]);

  const openCreate = () => {
    setEditingStudent(null);
    setForm({
      ...EMPTY_FORM,
      department: settings?.departments?.[0] || 'Computer Science',
      academicYear: filters.academicYear !== 'all' ? filters.academicYear : currentYear?._id || '',
      semester: filters.semester !== 'all' ? filters.semester : currentSemester?._id || '',
    });
    setDialogOpen(true);
  };

  const openEdit = (stu) => {
    setEditingStudent(stu);
    setForm({
      registerNumber: stu.registerNumber,
      name: stu.name,
      email: stu.email || '',
      phone: stu.phone || '',
      department: stu.department,
      className: stu.className,
      batch: stu.batch || '',
      academicYear: stu.academicYear?._id || stu.academicYear,
      semester: stu.semester?._id || stu.semester,
      status: stu.status || 'active',
    });
    setDialogOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingStudent) {
        await api.put(`/students/${editingStudent._id}`, form);
        toast.success('Student updated', `${form.registerNumber} saved successfully.`);
      } else {
        await api.post('/students', form);
        toast.success('Student added', `${form.registerNumber} enrolled successfully.`);
      }
      setDialogOpen(false);
      loadStudents();
    } catch (err) {
      toast.error('Could not save student', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/students/${deleteTarget._id}?force=true`);
      toast.success('Student deleted', `${deleteTarget.registerNumber} removed.`);
      setDeleteTarget(null);
      loadStudents();
    } catch (err) {
      toast.error('Delete failed', err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell
      title="Students Directory"
      subtitle="Manage student records scoped by academic year, semester, department, and class"
    >
      <div className="space-y-5">
        <Card>
          <CardContent className="p-4 flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div className="space-y-1">
                <Label>Academic Year</Label>
                <Select
                  value={filters.academicYear || 'all'}
                  onValueChange={(v) =>
                    setFilters((p) => ({ ...p, academicYear: v, semester: 'all' }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Years</SelectItem>
                    {academicYears.map((y) => (
                      <SelectItem key={y._id} value={y._id}>
                        {y.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label>Semester</Label>
                <Select
                  value={filters.semester || 'all'}
                  onValueChange={(v) => setFilters((p) => ({ ...p, semester: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Semesters</SelectItem>
                    {filterSemesters.map((s) => (
                      <SelectItem key={s._id} value={s._id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label>Department</Label>
                <Select
                  value={filters.department}
                  onValueChange={(v) => setFilters((p) => ({ ...p, department: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Departments</SelectItem>
                    {meta.departments.map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label>Search</Label>
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Reg no or name..."
                    className="pl-8"
                  />
                </div>
              </div>

              {isAdmin && (
                <Button onClick={openCreate} className="w-full">
                  <Plus className="h-4 w-4" />
                  Add Student
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {loading ? (
          <LoadingState rows={7} />
        ) : students.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No students found"
            description="Adjust your filters or add a new student to this academic year and semester."
            action={
              isAdmin && (
                <Button onClick={openCreate}>
                  <Plus className="h-4 w-4" />
                  Add First Student
                </Button>
              )
            }
          />
        ) : (
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Register No</TableHead>
                    <TableHead>Student Name</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>Academic Context</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {students.map((stu) => (
                    <TableRow key={stu._id}>
                      <TableCell className="font-mono text-xs font-bold text-erpblue-700">
                        {stu.registerNumber}
                      </TableCell>
                      <TableCell>
                        <p className="font-semibold text-slate-900">{stu.name}</p>
                        {stu.email && (
                          <p className="text-[11px] text-muted-foreground">{stu.email}</p>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">{stu.department}</TableCell>
                      <TableCell className="text-xs font-medium">{stu.className}</TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {stu.academicYear?.name} · {stu.semester?.name}
                      </TableCell>
                      <TableCell className="text-center">
                        <StatusBadge status={stu.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button asChild variant="ghost" size="icon" className="h-8 w-8" title="Marksheet">
                            <Link to={`/marksheet/${encodeURIComponent(stu.registerNumber)}`}>
                              <FileBadge2 className="h-3.5 w-3.5" />
                            </Link>
                          </Button>
                          {isAdmin && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => openEdit(stu)}
                                title="Edit student"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                onClick={() => setDeleteTarget(stu)}
                                title="Delete student"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </>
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

      {/* Add/Edit Student Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingStudent ? 'Edit Student' : 'Add New Student'}</DialogTitle>
            <DialogDescription>
              Register numbers are enforced as unique within each academic year and semester.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Register Number *</Label>
                <Input
                  required
                  value={form.registerNumber}
                  onChange={(e) => setForm((p) => ({ ...p, registerNumber: e.target.value.toUpperCase() }))}
                  placeholder="24CS013"
                  className="font-mono uppercase"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Full Name *</Label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Student full name"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Department *</Label>
                <Input
                  required
                  list="dept-options"
                  value={form.department}
                  onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                  placeholder="Computer Science"
                />
                <datalist id="dept-options">
                  {(settings?.departments || []).map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>
              </div>
              <div className="space-y-1.5">
                <Label>Class / Section *</Label>
                <Input
                  required
                  value={form.className}
                  onChange={(e) => setForm((p) => ({ ...p, className: e.target.value }))}
                  placeholder="II B.Sc CS - A"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Academic Year *</Label>
                <Select
                  value={form.academicYear}
                  onValueChange={(v) => setForm((p) => ({ ...p, academicYear: v, semester: '' }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select year" />
                  </SelectTrigger>
                  <SelectContent>
                    {academicYears.map((y) => (
                      <SelectItem key={y._id} value={y._id}>
                        {y.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Semester *</Label>
                <Select
                  value={form.semester}
                  onValueChange={(v) => setForm((p) => ({ ...p, semester: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select semester" />
                  </SelectTrigger>
                  <SelectContent>
                    {formSemesters.map((s) => (
                      <SelectItem key={s._id} value={s._id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="student@college.edu"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Batch</Label>
                <Input
                  value={form.batch}
                  onChange={(e) => setForm((p) => ({ ...p, batch: e.target.value }))}
                  placeholder="2024-2027"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving || !form.academicYear || !form.semester}>
                {saving ? 'Saving...' : editingStudent ? 'Update Student' : 'Add Student'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete Student Record"
        description={`Remove ${deleteTarget?.registerNumber} (${deleteTarget?.name}) and all associated internal mark entries?`}
        confirmLabel="Delete Student"
        variant="destructive"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </AppShell>
  );
}

