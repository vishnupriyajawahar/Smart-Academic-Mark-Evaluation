import React, { useState } from 'react';
import { Plus, CalendarRange, Pencil, Trash2, Star } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { useAcademic } from '@/context/AcademicContext';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/utils';

export function AcademicPage() {
  const { academicYears, refreshAcademicData } = useAcademic();
  const toast = useToast();

  const [yearDialog, setYearDialog] = useState(false);
  const [editingYear, setEditingYear] = useState(null);
  const [yearForm, setYearForm] = useState({
    name: '',
    startDate: '',
    endDate: '',
    isCurrent: false,
    isActive: true,
    notes: '',
  });

  const [semDialog, setSemDialog] = useState(false);
  const [editingSem, setEditingSem] = useState(null);
  const [semForm, setSemForm] = useState({
    academicYear: '',
    number: 1,
    name: 'Semester 1',
    term: 'odd',
    isCurrent: false,
    isActive: true,
  });

  const openCreateYear = () => {
    setEditingYear(null);
    setYearForm({ name: '2026-2027', startDate: '2026-07-01', endDate: '2027-05-31', isCurrent: false, isActive: true, notes: '' });
    setYearDialog(true);
  };

  const openEditYear = (y) => {
    setEditingYear(y);
    setYearForm({
      name: y.name,
      startDate: y.startDate ? new Date(y.startDate).toISOString().slice(0, 10) : '',
      endDate: y.endDate ? new Date(y.endDate).toISOString().slice(0, 10) : '',
      isCurrent: Boolean(y.isCurrent),
      isActive: y.isActive !== false,
      notes: y.notes || '',
    });
    setYearDialog(true);
  };

  const saveYear = async (e) => {
    e.preventDefault();
    try {
      if (editingYear) {
        await api.put(`/academic/years/${editingYear._id}`, yearForm);
        toast.success('Academic year updated');
      } else {
        await api.post('/academic/years', yearForm);
        toast.success('Academic year created');
      }
      setYearDialog(false);
      await refreshAcademicData();
    } catch (err) {
      toast.error('Save failed', err.message);
    }
  };

  const deleteYear = async (y) => {
    try {
      await api.delete(`/academic/years/${y._id}`);
      toast.success('Academic year deleted');
      await refreshAcademicData();
    } catch (err) {
      toast.error('Cannot delete year', err.message);
    }
  };

  const openCreateSem = (yearId) => {
    setEditingSem(null);
    setSemForm({ academicYear: yearId, number: 1, name: 'Semester 1', term: 'odd', isCurrent: false, isActive: true });
    setSemDialog(true);
  };

  const openEditSem = (s) => {
    setEditingSem(s);
    setSemForm({
      academicYear: s.academicYear?._id || s.academicYear,
      number: s.number,
      name: s.name,
      term: s.term,
      isCurrent: Boolean(s.isCurrent),
      isActive: s.isActive !== false,
    });
    setSemDialog(true);
  };

  const saveSem = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...semForm, number: Number(semForm.number) };
      if (editingSem) {
        await api.put(`/academic/semesters/${editingSem._id}`, payload);
        toast.success('Semester updated');
      } else {
        await api.post('/academic/semesters', payload);
        toast.success('Semester created');
      }
      setSemDialog(false);
      await refreshAcademicData();
    } catch (err) {
      toast.error('Save failed', err.message);
    }
  };

  const deleteSem = async (s) => {
    try {
      await api.delete(`/academic/semesters/${s._id}`);
      toast.success('Semester deleted');
      await refreshAcademicData();
    } catch (err) {
      toast.error('Cannot delete semester', err.message);
    }
  };

  return (
    <AppShell
      title="Academic Years & Semesters"
      subtitle="Maintain separate student, subject, and internal marks records for every term"
    >
      <div className="space-y-5">
        <div className="flex justify-end">
          <Button onClick={openCreateYear}>
            <Plus className="h-4 w-4" />
            New Academic Year
          </Button>
        </div>

        {academicYears.length === 0 ? (
          <EmptyState
            icon={CalendarRange}
            title="No academic years configured"
            description="Create your first academic year (e.g. 2025-2026) to start adding semesters."
          />
        ) : (
          <div className="space-y-4">
            {academicYears.map((y) => (
              <Card key={y._id}>
                <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/70">
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-lg">{y.name}</CardTitle>
                      {y.isCurrent && (
                        <Badge variant="lavender">
                          <Star className="h-3 w-3" /> Current
                        </Badge>
                      )}
                      <Badge variant={y.isActive ? 'success' : 'muted'}>
                        {y.isActive ? 'Active' : 'Archived'}
                      </Badge>
                    </div>
                    <CardDescription className="mt-1">
                      {formatDate(y.startDate)} — {formatDate(y.endDate)}
                      {y.notes ? ` · ${y.notes}` : ''}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={() => openCreateSem(y._id)}>
                      <Plus className="h-3.5 w-3.5" />
                      Add Semester
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => openEditYear(y)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-rose-600 hover:bg-rose-50"
                      onClick={() => deleteYear(y)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="pt-4">
                  {y.semesters?.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {y.semesters.map((s) => (
                        <div
                          key={s._id}
                          className="flex items-center justify-between rounded-xl border border-lavender-200/80 bg-lavender-50/40 p-3.5"
                        >
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="text-sm font-bold text-slate-900">{s.name}</p>
                              {s.isCurrent && <Badge variant="default">Current</Badge>}
                            </div>
                            <p className="text-xs text-slate-500 capitalize mt-0.5">
                              Term: {s.term} · No. {s.number}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => openEditSem(s)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-rose-600 hover:bg-rose-50"
                              onClick={() => deleteSem(s)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      No semesters added to this academic year yet.
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Academic Year Dialog */}
      <Dialog open={yearDialog} onOpenChange={setYearDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingYear ? 'Edit Academic Year' : 'Create Academic Year'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveYear} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Academic Year Label *</Label>
              <Input
                required
                value={yearForm.name}
                onChange={(e) => setYearForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="2025-2026"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Start Date *</Label>
                <Input
                  type="date"
                  required
                  value={yearForm.startDate}
                  onChange={(e) => setYearForm((p) => ({ ...p, startDate: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>End Date *</Label>
                <Input
                  type="date"
                  required
                  value={yearForm.endDate}
                  onChange={(e) => setYearForm((p) => ({ ...p, endDate: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Input
                value={yearForm.notes}
                onChange={(e) => setYearForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Optional description"
              />
            </div>
            <div className="flex items-center justify-between rounded-lg bg-lavender-50 p-3">
              <Label htmlFor="ay-current">Set as Current Academic Year</Label>
              <Switch
                id="ay-current"
                checked={yearForm.isCurrent}
                onCheckedChange={(v) => setYearForm((p) => ({ ...p, isCurrent: v }))}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setYearDialog(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Year</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Semester Dialog */}
      <Dialog open={semDialog} onOpenChange={setSemDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingSem ? 'Edit Semester' : 'Add Semester'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveSem} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Semester Number *</Label>
                <Input
                  type="number"
                  min="1"
                  max="12"
                  required
                  value={semForm.number}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    setSemForm((p) => ({
                      ...p,
                      number: num,
                      name: `Semester ${num}`,
                      term: num % 2 === 0 ? 'even' : 'odd',
                    }));
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Term *</Label>
                <Select
                  value={semForm.term}
                  onValueChange={(v) => setSemForm((p) => ({ ...p, term: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="odd">Odd</SelectItem>
                    <SelectItem value="even">Even</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Display Name *</Label>
              <Input
                required
                value={semForm.name}
                onChange={(e) => setSemForm((p) => ({ ...p, name: e.target.value }))}
              />
            </div>
            <div className="flex items-center justify-between rounded-lg bg-lavender-50 p-3">
              <Label htmlFor="sem-current">Set as Current Semester</Label>
              <Switch
                id="sem-current"
                checked={semForm.isCurrent}
                onCheckedChange={(v) => setSemForm((p) => ({ ...p, isCurrent: v }))}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSemDialog(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Semester</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

