import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, BookOpen, ClipboardEdit, Users } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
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
import { EmptyState } from '@/components/shared/EmptyState';
import { LoadingState } from '@/components/shared/LoadingState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useAuth } from '@/context/AuthContext';
import { useAcademic } from '@/context/AcademicContext';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { buildQuery, formatScore } from '@/lib/utils';

const EMPTY_FORM = {
  code: '',
  name: '',
  department: '',
  className: '',
  credits: 4,
  subjectType: 'elective',
  academicYear: '',
  semester: '',
  assignedStaff: '',
};

export function SubjectsPage() {
  const { isAdmin } = useAuth();
  const { academicYears, semesters, settings, currentYear, currentSemester } = useAcademic();
  const toast = useToast();

  const [yearId, setYearId] = useState('');
  const [semesterId, setSemesterId] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [subjects, setSubjects] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (currentYear && !yearId) {
      setYearId(currentYear._id);
      setSemesterId(currentSemester?._id || 'all');
    }
  }, [currentYear, currentSemester, yearId]);

  const availableSemesters = useMemo(() => {
    if (!yearId || yearId === 'all') return semesters;
    return semesters.filter((s) => (s.academicYear?._id || s.academicYear) === yearId);
  }, [semesters, yearId]);

  const formSemesters = useMemo(() => {
    if (!form.academicYear) return semesters;
    return semesters.filter((s) => (s.academicYear?._id || s.academicYear) === form.academicYear);
  }, [semesters, form.academicYear]);

  const loadSubjects = useCallback(async () => {
    if (!yearId) return;
    setLoading(true);
    try {
      const qs = buildQuery({ academicYear: yearId, semester: semesterId });
      const res = await api.get(`/subjects${qs}`);
      setSubjects(res.data || []);
    } catch (err) {
      toast.error('Failed to load subjects', err.message);
    } finally {
      setLoading(false);
    }
  }, [yearId, semesterId, toast]);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  useEffect(() => {
    if (isAdmin) {
      api
        .get('/staff?activeOnly=true')
        .then((res) => setStaffList(res.data || []))
        .catch(() => { });
    }
  }, [isAdmin]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      department: settings?.departments?.[0] || 'Computer Science',
      academicYear: yearId !== 'all' ? yearId : currentYear?._id || '',
      semester: semesterId !== 'all' ? semesterId : currentSemester?._id || '',
    });
    setDialogOpen(true);
  };

  const openEdit = (sub) => {
    setEditing(sub);
    setForm({
      code: sub.code,
      name: sub.name,
      department: sub.department,
      className: sub.className,
      credits: sub.credits ?? 4,
      subjectType:
        String(sub.subjectType || '').trim().toLowerCase() === 'lab' ? 'lab' : 'elective',
      academicYear: sub.academicYear?._id || sub.academicYear,
      semester: sub.semester?._id || sub.semester,
      assignedStaff: sub.assignedStaff?._id || sub.assignedStaff || '',
    });
    setDialogOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        credits: Number(form.credits),
        assignedStaff: form.assignedStaff || null,
      };
      if (editing) {
        await api.put(`/subjects/${editing._id}`, payload);
        toast.success('Subject updated', `${form.code} saved.`);
      } else {
        await api.post('/subjects', payload);
        toast.success('Subject created', `${form.code} added.`);
      }
      setDialogOpen(false);
      loadSubjects();
    } catch (err) {
      toast.error('Save failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/subjects/${deleteTarget._id}?force=true`);
      toast.success('Subject deleted', `${deleteTarget.code} removed.`);
      setDeleteTarget(null);
      loadSubjects();
    } catch (err) {
      toast.error('Delete failed', err.message);
    } finally {
      setDeleting(false);
    }
  };

  const visibleSubjects = useMemo(() => {
    if (typeFilter === 'all') return subjects;
    if (typeFilter === 'lab') {
      return subjects.filter((s) => String(s.subjectType || '').trim().toLowerCase() === 'lab');
    }
    return subjects.filter((s) => String(s.subjectType || '').trim().toLowerCase() !== 'lab');
  }, [subjects, typeFilter]);

  return (
    <AppShell
      title="Subjects & Staff Assignment"
      subtitle={isAdmin ? 'Create subjects and assign faculty members per semester and class' : 'Subjects assigned to you'}
    >
      <div className="space-y-5">
        <Card>
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1 max-w-2xl">
              <div className="space-y-1">
                <Label>Academic Year</Label>
                <Select
                  value={yearId || 'all'}
                  onValueChange={(v) => {
                    setYearId(v);
                    setSemesterId('all');
                  }}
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
                <Select value={semesterId || 'all'} onValueChange={setSemesterId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Semesters</SelectItem>
                    {availableSemesters.map((s) => (
                      <SelectItem key={s._id} value={s._id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Subject Type</Label>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="elective">Elective (Theory Only)</SelectItem>
                    <SelectItem value="lab">Theory + Practical</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {isAdmin && (
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Add Subject
              </Button>
            )}
          </CardContent>
        </Card>

        {loading ? (
          <LoadingState rows={5} />
        ) : visibleSubjects.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No subjects found"
            description="No subjects are configured for this academic year, semester, and type filter."
            action={
              isAdmin && (
                <Button onClick={openCreate}>
                  <Plus className="h-4 w-4" />
                  Create Subject
                </Button>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {visibleSubjects.map((sub) => {
              const progress =
                sub.studentCount > 0
                  ? Math.round((sub.submittedCount / sub.studentCount) * 100)
                  : 0;
              return (
                <Card key={sub._id} className="flex flex-col justify-between">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="lavender" className="font-mono">
                          {sub.code}
                        </Badge>
                        <Badge
                          variant={
                            String(sub.subjectType || '').trim().toLowerCase() === 'lab'
                              ? 'default'
                              : 'muted'
                          }
                        >
                          {String(sub.subjectType || '').trim().toLowerCase() === 'lab'
                            ? 'Theory + Practical'
                            : 'Elective (Theory Only)'}
                        </Badge>
                        {String(sub.subjectType || '').trim().toLowerCase() === 'lab' && (
                          <Badge variant="outline" className="text-[10px]">
                            Internal /25 · Practical /40
                          </Badge>
                        )}
                      </div>
                      {isAdmin && (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => openEdit(sub)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-rose-600 hover:bg-rose-50"
                            onClick={() => setDeleteTarget(sub)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </div>
                    <CardTitle className="mt-2">{sub.name}</CardTitle>
                    <CardDescription>
                      {sub.department} · {sub.className}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="rounded-lg bg-lavender-50/70 border border-lavender-100 p-2.5 text-xs space-y-1">
                      <p className="text-slate-500">
                        Faculty:{' '}
                        <span className="font-bold text-slate-900">
                          {sub.assignedStaff?.name || 'Unassigned'}
                        </span>
                      </p>
                      <p className="text-slate-500">
                        Term:{' '}
                        <span className="font-semibold text-slate-800">
                          {sub.academicYear?.name} · {sub.semester?.name}
                        </span>
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <Users className="h-3.5 w-3.5" />
                          {sub.submittedCount}/{sub.studentCount} submitted
                        </span>
                        <span className="font-bold text-lavender-700 tabular-nums">
                          Avg: {sub.averageMark !== null ? `${formatScore(sub.averageMark)}/25` : '—'}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-lavender-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-lavender-800 via-lavender-600 to-erpblue-500 transition-all"
                          style={{ width: `${Math.min(100, progress)}%` }}
                        />
                      </div>
                    </div>

                    <Button asChild variant="secondary" size="sm" className="w-full">
                      <Link
                        to={`/marks-entry${buildQuery({
                          subjectId: sub._id,
                          academicYear: sub.academicYear?._id || sub.academicYear,
                          semester: sub.semester?._id || sub.semester,
                        })}`}
                      >
                        <ClipboardEdit className="h-3.5 w-3.5" />
                        Open Marks Entry
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Subject' : 'Add New Subject'}</DialogTitle>
            <DialogDescription>
              Assign the faculty member responsible for entering and submitting internal marks.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Subject Code *</Label>
                <Input
                  required
                  value={form.code}
                  onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                  placeholder="CS304"
                  className="font-mono uppercase"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Credits</Label>
                <Input
                  type="number"
                  min="0"
                  max="12"
                  value={form.credits}
                  onChange={(e) => setForm((p) => ({ ...p, credits: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Subject Name *</Label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Software Engineering"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Subject Type *</Label>
                <Select
                  value={form.subjectType}
                  onValueChange={(v) => setForm((p) => ({ ...p, subjectType: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="elective">Theory Only — Internal /25</SelectItem>
                    <SelectItem value="lab">Theory + Practical — Internal /25 + Practical /40</SelectItem>
                  </SelectContent>
                </Select>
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
                    <SelectValue placeholder="Year" />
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
                    <SelectValue placeholder="Semester" />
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
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Assigned Faculty Staff</Label>
                <Select
                  value={form.assignedStaff || 'unassigned'}
                  onValueChange={(v) =>
                    setForm((p) => ({ ...p, assignedStaff: v === 'unassigned' ? '' : v }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select faculty" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">— Unassigned —</SelectItem>
                    {staffList.map((u) => (
                      <SelectItem key={u._id} value={u._id}>
                        {u.name} ({u.department})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving || !form.academicYear || !form.semester}>
                {saving ? 'Saving...' : editing ? 'Update Subject' : 'Create Subject'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete Subject"
        description={`Delete ${deleteTarget?.code} (${deleteTarget?.name}) and all marks entered under it?`}
        confirmLabel="Delete Subject"
        variant="destructive"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </AppShell>
  );
}

