import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Save,
  Calculator,
  Send,
  Search,
  CheckCircle2,
  Loader2,
  AlertCircle,
  History,
  Pencil,
  Eye,
  LayoutList,
  UserCheck,
  CloudOff,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { LoadingState } from '@/components/shared/LoadingState';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { CalculationBreakdown } from '@/components/shared/CalculationBreakdown';
import { AuditHistoryDrawer } from '@/components/marks/AuditHistoryDrawer';
import { useAcademic } from '@/context/AcademicContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import {
  calculateInternalMarksClient,
  DEFAULT_ASSESSMENT_RULES,
  validateComponentInput,
} from '@/lib/marksCalculator';
import { buildQuery, cn, formatScore } from '@/lib/utils';

export function MarksEntryPage() {
  const [searchParams] = useSearchParams();
  const { isAdmin } = useAuth();
  const { academicYears, semesters, currentYear, currentSemester } = useAcademic();
  const toast = useToast();

  const paramSubjectId = searchParams.get('subjectId') || '';
  const paramYear = searchParams.get('academicYear') || '';
  const paramSemester = searchParams.get('semester') || '';

  const [yearId, setYearId] = useState(paramYear || '');
  const [semesterId, setSemesterId] = useState(paramSemester || '');
  const [subjectTypeFilter, setSubjectTypeFilter] = useState('all');
  const [subjects, setSubjects] = useState([]);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [hasLoadedSubjects, setHasLoadedSubjects] = useState(false);
  const [selectedSubjectId, setSelectedSubjectId] = useState(paramSubjectId || '');

  const [sheetMeta, setSheetMeta] = useState(null);
  const [rules, setRules] = useState(DEFAULT_ASSESSMENT_RULES);
  const [rows, setRows] = useState([]);
  const [loadingSheet, setLoadingSheet] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'focused'

  const [saveState, setSaveState] = useState('idle'); // idle | dirty | saving | saved | error
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [submittingAction, setSubmittingAction] = useState(false);

  // Modals / Drawers
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [submitReason, setSubmitReason] = useState('');
  const [adminEditMode, setAdminEditMode] = useState(false);
  const [editReasonOpen, setEditReasonOpen] = useState(false);
  const [editReason, setEditReason] = useState('');
  const [pendingReasonSave, setPendingReasonSave] = useState(null);
  const [breakdownRow, setBreakdownRow] = useState(null);
  const [auditOpen, setAuditOpen] = useState(false);
  const [auditStudent, setAuditStudent] = useState(null);

  const autoSaveTimers = useRef({});
  const sheetContainerRef = useRef(null);
  const componentDefs = rules?.components || DEFAULT_ASSESSMENT_RULES.components;

  useEffect(() => {
    if (paramYear) setYearId(paramYear);
    if (paramSemester) setSemesterId(paramSemester);
    if (paramSubjectId) {
      setSelectedSubjectId(paramSubjectId);
      setSubjectTypeFilter('all');
    }
  }, [paramSubjectId, paramYear, paramSemester]);

  useEffect(() => {
    if (yearId) return;
    if (paramSubjectId) {
      setYearId(paramYear || 'all');
      setSemesterId(paramSemester || 'all');
      return;
    }
    if (academicYears.length > 0) {
      setYearId(currentYear?._id || 'all');
      setSemesterId(currentSemester?._id || 'all');
    }
  }, [academicYears.length, currentYear, currentSemester, yearId, paramSubjectId, paramYear, paramSemester]);

  const availableSemesters = useMemo(() => {
    if (!yearId || yearId === 'all') return semesters;
    return semesters.filter((s) => (s.academicYear?._id || s.academicYear) === yearId);
  }, [semesters, yearId]);

  const visibleSubjects = useMemo(() => {
    if (subjectTypeFilter === 'all') return subjects;
    if (subjectTypeFilter === 'lab') {
      return subjects.filter((s) => String(s.subjectType || '').trim().toLowerCase() === 'lab');
    }
    return subjects.filter((s) => String(s.subjectType || '').trim().toLowerCase() !== 'lab');
  }, [subjects, subjectTypeFilter]);

  useEffect(() => {
    if (!yearId) return;
    let active = true;
    setLoadingSubjects(true);
    const qs = buildQuery({ academicYear: yearId, semester: semesterId });
    api
      .get(`/subjects${qs}`)
      .then((res) => {
        if (!active) return;
        const list = res.data || [];
        setSubjects(list);
        const filtered =
          subjectTypeFilter === 'all'
            ? list
            : subjectTypeFilter === 'lab'
              ? list.filter((s) => String(s.subjectType || '').trim().toLowerCase() === 'lab')
              : list.filter((s) => String(s.subjectType || '').trim().toLowerCase() !== 'lab');
        const preferredId =
          paramSubjectId && list.some((s) => s._id === paramSubjectId)
            ? paramSubjectId
            : selectedSubjectId;

        if (filtered.length > 0 && !filtered.some((s) => s._id === preferredId)) {
          if (paramSubjectId && list.some((s) => s._id === paramSubjectId)) {
            setSubjectTypeFilter('all');
            setSelectedSubjectId(paramSubjectId);
          } else {
            setSelectedSubjectId(filtered[0]._id);
          }
        } else if (filtered.length === 0) {
          setSelectedSubjectId('');
          setRows([]);
          setSheetMeta(null);
        } else if (preferredId && preferredId !== selectedSubjectId) {
          setSelectedSubjectId(preferredId);
        }
      })
      .catch((err) => {
        if (active) toast.error('Failed to load subjects', err.message);
      })
      .finally(() => {
        if (active) {
          setLoadingSubjects(false);
          setHasLoadedSubjects(true);
        }
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yearId, semesterId]);

  useEffect(() => {
    if (!hasLoadedSubjects || loadingSubjects) return;
    if (visibleSubjects.length === 0) {
      if (selectedSubjectId) {
        setSelectedSubjectId('');
        setRows([]);
        setSheetMeta(null);
      }
      return;
    }
    if (!visibleSubjects.some((s) => s._id === selectedSubjectId)) {
      setSelectedSubjectId(visibleSubjects[0]._id);
    }
  }, [visibleSubjects, hasLoadedSubjects, loadingSubjects, selectedSubjectId]);

  const loadSheet = useCallback(
    async (subjectId) => {
      if (!subjectId) return;
      setLoadingSheet(true);
      setSaveState('idle');
      try {
        const res = await api.get(`/marks/sheet/${subjectId}`);
        const data = res.data;
        const activeRules = data.rules || DEFAULT_ASSESSMENT_RULES;
        setRules(activeRules);
        setSheetMeta({
          subject: data.subject,
          allowStaffEditAfterSubmit: data.allowStaffEditAfterSubmit,
          requireReasonForSubmittedEdit: data.requireReasonForSubmittedEdit,
        });
        setRows(
          (data.rows || []).map((r) => ({
            ...r,
            components: {
              cia1: r.components?.cia1 ?? '',
              cia2: r.components?.cia2 ?? '',
              cia3: r.components?.cia3 ?? '',
              assignment1: r.components?.assignment1 ?? '',
              assignment2: r.components?.assignment2 ?? '',
              seminar: r.components?.seminar ?? '',
              modelExam: r.components?.modelExam ?? '',
            },
            practicalMarks: r.practicalMarks ?? '',
            calculated: calculateInternalMarksClient(r.components || {}, activeRules),
            rowSaveState: 'saved',
            rowError: null,
          }))
        );
      } catch (err) {
        toast.error('Could not load marks sheet', err.message);
      } finally {
        setLoadingSheet(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    if (selectedSubjectId) {
      setAdminEditMode(false);
      loadSheet(selectedSubjectId);
    }
    return () => {
      Object.values(autoSaveTimers.current).forEach(clearTimeout);
    };
  }, [selectedSubjectId, loadSheet]);

  const selectedSubjectOption = useMemo(
    () => subjects.find((s) => s._id === selectedSubjectId) || null,
    [subjects, selectedSubjectId]
  );

  const isLabSubject =
    String(sheetMeta?.subject?.subjectType || selectedSubjectOption?.subjectType || '')
      .trim()
      .toLowerCase() === 'lab';

  const getPracticalError = (rawVal) => {
    if (!isLabSubject || rawVal === '' || rawVal === null || rawVal === undefined) return null;
    const num = Number(rawVal);
    if (Number.isNaN(num) || !Number.isFinite(num)) return 'Invalid';
    if (num < 0) return 'Min 0';
    if (num > 40) return 'Max 40';
    return null;
  };

  const isPracticalComplete = (rawVal) =>
    rawVal !== '' &&
    rawVal !== null &&
    rawVal !== undefined &&
    getPracticalError(rawVal) === null;

  const persistRow = useCallback(
    async (studentId, componentsSnapshot, remarksSnapshot, reason = '', practicalSnapshot = undefined) => {
      if (!selectedSubjectId) return;
      const currentRow = rows.find((r) => r.student._id === studentId);
      const practicalValue =
        practicalSnapshot !== undefined ? practicalSnapshot : currentRow?.practicalMarks ?? '';
      const practicalErr = getPracticalError(practicalValue);
      const calc = calculateInternalMarksClient(componentsSnapshot, rules);
      if (calc.hasErrors || practicalErr) {
        setSaveState('error');
        setRows((prev) =>
          prev.map((r) =>
            r.student._id === studentId ? { ...r, rowSaveState: 'error' } : r
          )
        );
        return;
      }

      setSaveState('saving');
      setRows((prev) =>
        prev.map((r) =>
          r.student._id === studentId
            ? { ...r, rowSaveState: 'saving', rowError: null }
            : r
        )
      );

      try {
        const res = await api.post('/marks/entry', {
          studentId,
          subjectId: selectedSubjectId,
          components: Object.fromEntries(
            Object.entries(componentsSnapshot).map(([k, v]) => [k, v === '' ? null : Number(v)])
          ),
          ...(isLabSubject
            ? { practicalMarks: practicalValue === '' ? null : Number(practicalValue) }
            : {}),
          remarks: remarksSnapshot || '',
          reason,
        });
        const saved = res.data;
        setRows((prev) =>
          prev.map((r) =>
            r.student._id === studentId
              ? {
                  ...r,
                  markEntryId: saved._id,
                  practicalMarks: saved.practicalMarks ?? '',
                  calculated: saved.calculated,
                  status: saved.status,
                  updatedAt: saved.updatedAt,
                  updatedBy: saved.updatedBy,
                  rowSaveState: 'saved',
                  rowError: null,
                }
              : r
          )
        );
        setSaveState('saved');
        setLastSavedAt(new Date());
      } catch (err) {
        setSaveState('error');
        setRows((prev) =>
          prev.map((r) =>
            r.student._id === studentId
              ? { ...r, rowSaveState: 'error', rowError: err.message }
              : r
          )
        );
        if (err.message?.toLowerCase().includes('reason')) {
          setPendingReasonSave({
            studentId,
            components: componentsSnapshot,
            practicalMarks: practicalValue,
            remarks: remarksSnapshot,
          });
          setEditReasonOpen(true);
        } else {
          toast.error('Auto-save failed', err.message);
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedSubjectId, rules, toast, isLabSubject, rows]
  );

  const handlePracticalChange = (studentId, rawValue) => {
    const targetRow = rows.find((r) => r.student._id === studentId);
    if (!targetRow || !canEditRow(targetRow)) return;

    const pErr = getPracticalError(rawValue);
    setRows((prev) =>
      prev.map((r) =>
        r.student._id === studentId
          ? {
              ...r,
              practicalMarks: rawValue,
              rowSaveState: pErr || r.calculated?.hasErrors ? 'error' : 'dirty',
              rowError: pErr,
            }
          : r
      )
    );

    if (pErr) {
      setSaveState('error');
      if (autoSaveTimers.current[studentId]) clearTimeout(autoSaveTimers.current[studentId]);
      return;
    }

    setSaveState('dirty');
    if (
      ['submitted', 'locked'].includes(targetRow.status) &&
      !isAdmin &&
      sheetMeta?.requireReasonForSubmittedEdit
    ) {
      return;
    }

    if (autoSaveTimers.current[studentId]) clearTimeout(autoSaveTimers.current[studentId]);
    autoSaveTimers.current[studentId] = setTimeout(() => {
      persistRow(studentId, targetRow.components, targetRow.remarks, '', rawValue);
    }, 850);
  };

  const handleFieldChange = (studentId, compKey, rawValue) => {
    const targetRow = rows.find((r) => r.student._id === studentId);
    if (!targetRow) return;

    if (!canEditRow(targetRow)) {
      return;
    }

    const updatedComponents = { ...targetRow.components, [compKey]: rawValue };
    const updatedCalc = calculateInternalMarksClient(updatedComponents, rules);

    setRows((prev) =>
      prev.map((r) =>
        r.student._id === studentId
          ? {
              ...r,
              components: updatedComponents,
              calculated: updatedCalc,
              rowSaveState: updatedCalc.hasErrors ? 'error' : 'dirty',
              rowError: null,
            }
          : r
      )
    );

    if (updatedCalc.hasErrors) {
      setSaveState('error');
      if (autoSaveTimers.current[studentId]) {
        clearTimeout(autoSaveTimers.current[studentId]);
      }
      return;
    }

    setSaveState('dirty');
    // For submitted/locked rows that require an edit reason from staff, pause auto-save and prompt on Save
    if (
      ['submitted', 'locked'].includes(targetRow.status) &&
      !isAdmin &&
      sheetMeta?.requireReasonForSubmittedEdit
    ) {
      return;
    }

    if (autoSaveTimers.current[studentId]) {
      clearTimeout(autoSaveTimers.current[studentId]);
    }
    autoSaveTimers.current[studentId] = setTimeout(() => {
      persistRow(
        studentId,
        updatedComponents,
        targetRow.remarks,
        '',
        targetRow.practicalMarks
      );
    }, 850);
  };

  const handleSaveAll = async (reasonOverride = '') => {
    if (!selectedSubjectId || rows.length === 0) return;
    const anyErrors = rows.some(
      (r) => r.calculated?.hasErrors || Boolean(getPracticalError(r.practicalMarks))
    );
    if (anyErrors) {
      toast.error('Validation errors found', 'Please fix highlighted invalid marks before saving.');
      return;
    }

    // If policy requires a reason for editing submitted/locked marks, prompt cleanly before bulk save
    const hasSubmittedOrLocked = rows.some((r) =>
      ['submitted', 'locked'].includes(r.status)
    );
    if (
      !isAdmin &&
      hasSubmittedOrLocked &&
      sheetMeta?.allowStaffEditAfterSubmit &&
      sheetMeta?.requireReasonForSubmittedEdit &&
      !reasonOverride.trim()
    ) {
      setPendingReasonSave({ mode: 'bulk' });
      setEditReason('');
      setEditReasonOpen(true);
      return;
    }

    // Clear pending per-row timers
    Object.values(autoSaveTimers.current).forEach(clearTimeout);

    setSubmittingAction(true);
    setSaveState('saving');
    try {
      const payload = {
        subjectId: selectedSubjectId,
        reason: reasonOverride,
        entries: rows.map((r) => ({
          studentId: r.student._id,
          components: Object.fromEntries(
            Object.entries(r.components).map(([k, v]) => [k, v === '' ? null : Number(v)])
          ),
          ...(isLabSubject
            ? {
                practicalMarks:
                  r.practicalMarks === '' || r.practicalMarks === null || r.practicalMarks === undefined
                    ? null
                    : Number(r.practicalMarks),
              }
            : {}),
          remarks: r.remarks || '',
        })),
      };
      const res = await api.post('/marks/bulk', payload);
      toast.success('All marks saved', res.message);
      setLastSavedAt(new Date());
      setSaveState('saved');
      await loadSheet(selectedSubjectId);
    } catch (err) {
      setSaveState('error');
      if (err.message?.toLowerCase().includes('reason')) {
        setPendingReasonSave({ mode: 'bulk' });
        setEditReason('');
        setEditReasonOpen(true);
      } else {
        toast.error('Bulk save failed', err.message);
      }
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleRecalculate = async () => {
    if (!selectedSubjectId) return;
    setSubmittingAction(true);
    try {
      const res = await api.post(`/marks/calculate/${selectedSubjectId}`);
      toast.success('Recalculation complete', res.message);
      await loadSheet(selectedSubjectId);
    } catch (err) {
      toast.error('Recalculation failed', err.message);
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleFinalSubmit = async () => {
    if (!selectedSubjectId || submittingAction) return;
    if (sheetSummary.errorCount > 0) {
      toast.error('Invalid marks detected', 'Fix all highlighted validation errors before submitting.');
      return;
    }
    if (sheetSummary.completeCount < rows.length) {
      toast.error(
        'Incomplete marks',
        `Complete all required marks for ${rows.length - sheetSummary.completeCount} student(s) before final submission.`
      );
      return;
    }

    // Cancel any queued auto-saves before final locking
    Object.values(autoSaveTimers.current).forEach(clearTimeout);

    setSubmittingAction(true);
    try {
      const res = await api.post(`/marks/submit/${selectedSubjectId}`, {
        reason: submitReason.trim(),
      });
      if (!res?.success) {
        throw new Error(res?.message || 'Submission could not be confirmed by the server.');
      }
      toast.success('Final marks submitted and locked.', res.message);
      setSubmitConfirmOpen(false);
      setSubmitReason('');
      await loadSheet(selectedSubjectId);
    } catch (err) {
      toast.error('Final submission failed', err.message || 'Marks were not locked.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleAdminEditClick = () => {
    setAdminEditMode(true);
    toast.success(
      'Edit mode enabled',
      'Update any submitted mark and click Save Edits or Re-submit Marks. Changes are recorded in Audit History.'
    );
    setTimeout(() => {
      const firstInput = sheetContainerRef.current?.querySelector('input[type="number"]:not(:disabled)');
      if (firstInput) {
        firstInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        firstInput.focus();
        firstInput.select?.();
      }
    }, 50);
  };

  const handleReasonSubmit = async () => {
    if (!editReason.trim()) {
      toast.error('Reason required', 'Enter a short reason for changing submitted marks.');
      return;
    }
    const reasonText = editReason.trim();
    const pending = pendingReasonSave;
    setPendingReasonSave(null);
    setEditReason('');
    setEditReasonOpen(false);

    if (pending?.mode === 'bulk') {
      await handleSaveAll(reasonText);
    } else if (pending?.studentId) {
      await persistRow(
        pending.studentId,
        pending.components,
        pending.remarks,
        reasonText,
        pending.practicalMarks
      );
    }
  };

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (statusFilter === 'draft' && r.status !== 'draft') return false;
      if (statusFilter === 'submitted' && !['submitted', 'locked'].includes(r.status))
        return false;
      if (statusFilter === 'incomplete') {
        const isRowComplete = isLabSubject
          ? Boolean(r.calculated?.isComplete) && isPracticalComplete(r.practicalMarks)
          : Boolean(r.calculated?.isComplete);
        if (isRowComplete) {
          return false;
        }
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          r.student.name.toLowerCase().includes(q) ||
          r.student.registerNumber.toLowerCase().includes(q)
        );
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, statusFilter, search, isLabSubject]);

  const sheetSummary = useMemo(() => {
    const completeCount = isLabSubject
      ? rows.filter((r) => r.calculated?.isComplete && isPracticalComplete(r.practicalMarks)).length
      : rows.filter((r) => r.calculated?.isComplete).length;
    const submittedCount = rows.filter((r) =>
      ['submitted', 'locked'].includes(r.status)
    ).length;
    const lockedCount = rows.filter((r) => r.status === 'locked').length;
    const errorCount = rows.filter(
      (r) => r.calculated?.hasErrors || Boolean(getPracticalError(r.practicalMarks))
    ).length;
    const avg = rows.length
      ? rows.reduce((a, r) => a + (r.calculated?.finalInternal || 0), 0) / rows.length
      : 0;
    const pracValues = rows
      .map((r) => r.practicalMarks)
      .filter((v) => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v)))
      .map(Number);
    const practicalAvg = pracValues.length
      ? pracValues.reduce((a, b) => a + b, 0) / pracValues.length
      : 0;
    const allLocked = rows.length > 0 && lockedCount === rows.length;
    return { completeCount, submittedCount, lockedCount, errorCount, avg, practicalAvg, allLocked };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, isLabSubject]);

  const canEditAfterSubmit = isAdmin || Boolean(sheetMeta?.allowStaffEditAfterSubmit);

  const canEditRow = (row) => {
    if (isAdmin) return true;
    if (['submitted', 'locked'].includes(row.status)) {
      return Boolean(sheetMeta?.allowStaffEditAfterSubmit);
    }
    return true;
  };

  return (
    <AppShell
      title="Marks Entry Workspace"
      subtitle="Enter component marks with live validation, auto-save, and Best-2 CIA calculation"
    >
      <div className="space-y-5">
        {/* Selector Header */}
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
              <div className="space-y-1 lg:col-span-2">
                <Label>Academic Year</Label>
                <Select
                  value={yearId || 'all'}
                  onValueChange={(v) => {
                    setYearId(v);
                    setSemesterId('all');
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Year" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Years</SelectItem>
                    {academicYears.map((y) => (
                      <SelectItem key={y._id} value={y._id}>
                        {y.name} {y.isCurrent ? '(Current)' : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1 lg:col-span-2">
                <Label>Semester</Label>
                <Select value={semesterId || 'all'} onValueChange={setSemesterId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select Semester" />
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

              <div className="space-y-1 lg:col-span-2">
                <Label>Subject Type</Label>
                <Select value={subjectTypeFilter} onValueChange={setSubjectTypeFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="All Types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="elective">Elective (Theory Only)</SelectItem>
                    <SelectItem value="lab">Theory + Practical</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1 sm:col-span-2 lg:col-span-6">
                <Label>Subject ({isAdmin ? 'All Subjects' : 'Assigned to You'})</Label>
                <Select
                  value={selectedSubjectId}
                  onValueChange={setSelectedSubjectId}
                  disabled={visibleSubjects.length === 0}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a subject to enter marks" />
                  </SelectTrigger>
                  <SelectContent>
                    {visibleSubjects.map((s) => {
                      const isLab = String(s.subjectType || '').trim().toLowerCase() === 'lab';
                      const typeTag = isLab
                        ? 'Theory + Practical (/25 + /40)'
                        : 'Elective (Theory Only)';
                      return (
                        <SelectItem key={s._id} value={s._id}>
                          {s.code} — {s.name} ({s.className}) · {typeTag}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {loadingSubjects ? (
          <LoadingState rows={5} />
        ) : visibleSubjects.length === 0 ? (
          <EmptyState
            icon={AlertCircle}
            title={
              subjectTypeFilter === 'lab'
                ? 'No Theory + Practical subjects found'
                : 'No subjects available'
            }
            description={
              isAdmin
                ? 'No matching subjects were found for the selected Academic Year, Semester, and Subject Type. Try showing all years and semesters, or add the subject in the Subjects page.'
                : 'No matching subjects are assigned to your account for the selected period. Try showing all years and semesters, or ask an administrator to assign the subject (including Practical / Lab subjects) to you in Subjects Management.'
            }
            action={
              (yearId !== 'all' || semesterId !== 'all' || subjectTypeFilter !== 'all') && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setYearId('all');
                    setSemesterId('all');
                    setSubjectTypeFilter('all');
                  }}
                >
                  Show All Years &amp; Semesters
                </Button>
              )
            }
          />
        ) : loadingSheet ? (
          <LoadingState rows={8} />
        ) : (
          <>
            {/* Subject Meta & Action Toolbar */}
            <Card className="border-lavender-200/80 bg-gradient-to-r from-white via-lavender-50/40 to-erpblue-50/40">
              <CardContent className="p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="lavender" className="text-xs px-2.5 py-0.5">
                      {sheetMeta?.subject?.code}
                    </Badge>
                    <h2 className="text-base font-extrabold text-slate-900">
                      {sheetMeta?.subject?.name}
                    </h2>
                    <Badge variant="outline">{sheetMeta?.subject?.className}</Badge>
                    <Badge variant={isLabSubject ? 'default' : 'muted'}>
                      {isLabSubject ? 'Theory + Practical (/25 + /40)' : 'Elective (Theory Only)'}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-4 flex-wrap text-xs text-slate-600">
                    <span>
                      Students: <strong className="text-slate-900">{rows.length}</strong>
                    </span>
                    <span>
                      Complete: <strong className="text-emerald-700">{sheetSummary.completeCount}/{rows.length}</strong>
                    </span>
                    <span>
                      Submitted: <strong className="text-erpblue-700">{sheetSummary.submittedCount}/{rows.length}</strong>
                    </span>
                    <span>
                      Live Avg: <strong className="text-lavender-700 tabular-nums">{formatScore(sheetSummary.avg)} / {rules?.finalMax || 25}</strong>
                    </span>
                    {isLabSubject && (
                      <span>
                        Practical Avg: <strong className="text-erpblue-700 tabular-nums">{formatScore(sheetSummary.practicalAvg, rules?.decimalPlaces ?? 2)} / 40</strong>
                      </span>
                    )}
                    {/* Save Indicator */}
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      {saveState === 'saving' && (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-erpblue-600" />
                          <span className="text-erpblue-600">Saving...</span>
                        </>
                      )}
                      {saveState === 'saved' && (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          <span className="text-emerald-700">
                            Saved{lastSavedAt ? ` at ${lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : ''}
                          </span>
                        </>
                      )}
                      {saveState === 'dirty' && (
                        <>
                          <Loader2 className="h-3.5 w-3.5 text-amber-600" />
                          <span className="text-amber-700">Unsaved changes (auto-saving...)</span>
                        </>
                      )}
                      {saveState === 'error' && (
                        <>
                          <CloudOff className="h-3.5 w-3.5 text-rose-600" />
                          <span className="text-rose-700">Fix validation / save errors</span>
                        </>
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setAuditStudent(null);
                      setAuditOpen(true);
                    }}
                  >
                    <History className="h-3.5 w-3.5" />
                    History
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleRecalculate}
                    disabled={submittingAction || rows.length === 0}
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    Calculate
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleSaveAll()}
                    disabled={
                      submittingAction ||
                      rows.length === 0 ||
                      sheetSummary.errorCount > 0 ||
                      (sheetSummary.allLocked && !canEditAfterSubmit)
                    }
                  >
                    <Save className="h-3.5 w-3.5" />
                    {sheetSummary.allLocked && canEditAfterSubmit ? 'Save Edits' : 'Save All'}
                  </Button>
                  {isAdmin && sheetSummary.submittedCount > 0 && (
                    <Button
                      variant={adminEditMode ? 'secondary' : 'outline'}
                      size="sm"
                      onClick={handleAdminEditClick}
                      disabled={submittingAction}
                      title="Edit submitted marks directly (changes are recorded in Audit History)"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {adminEditMode ? 'Editing' : 'Edit'}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    onClick={() => {
                      Object.values(autoSaveTimers.current).forEach(clearTimeout);
                      setSubmitConfirmOpen(true);
                    }}
                    disabled={
                      submittingAction ||
                      saveState === 'saving' ||
                      rows.length === 0 ||
                      sheetSummary.errorCount > 0 ||
                      (sheetSummary.allLocked && !canEditAfterSubmit)
                    }
                    title={
                      sheetSummary.allLocked && !canEditAfterSubmit
                        ? 'Submitted and locked. Ask Admin to unlock.'
                        : sheetSummary.allLocked && canEditAfterSubmit
                          ? 'Re-submit updated marks to reflect in Admin & Student portals'
                          : 'Validate and submit final internal marks'
                    }
                  >
                    <Send className="h-3.5 w-3.5" />
                    {sheetSummary.allLocked && !canEditAfterSubmit
                      ? 'Submitted & Locked'
                      : sheetSummary.allLocked && canEditAfterSubmit
                        ? 'Re-submit Marks'
                        : 'Final Submit'}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Search & View Toggle */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search student name or reg no..."
                    className="h-9 pl-8 w-64 text-xs"
                  />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="h-9 w-40 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Students ({rows.length})</SelectItem>
                    <SelectItem value="draft">Draft Only</SelectItem>
                    <SelectItem value="submitted">Submitted / Locked</SelectItem>
                    <SelectItem value="incomplete">Missing Components</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="inline-flex rounded-lg border border-border bg-white p-0.5 self-start">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                    viewMode === 'table'
                      ? 'bg-lavender-100 text-lavender-700'
                      : 'text-slate-500 hover:text-slate-900'
                  )}
                >
                  <LayoutList className="h-3.5 w-3.5" />
                  Subject Table
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('focused')}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                    viewMode === 'focused'
                      ? 'bg-lavender-100 text-lavender-700'
                      : 'text-slate-500 hover:text-slate-900'
                  )}
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Student Cards
                </button>
              </div>
            </div>

            <div ref={sheetContainerRef}>
            {filteredRows.length === 0 ? (
              <EmptyState
                title="No students match your filter"
                description="Clear search or add students to this class in the Students page."
              />
            ) : viewMode === 'table' ? (
              <Card>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="sticky left-0 bg-lavender-50 z-10 min-w-[190px]">
                          Student
                        </TableHead>
                        {componentDefs.map((comp) => (
                          <TableHead key={comp.key} className="text-center min-w-[84px]">
                            <div>{comp.shortLabel}</div>
                            <div className="text-[10px] font-medium text-slate-400 normal-case">
                              /{comp.maxMarks}
                            </div>
                          </TableHead>
                        ))}
                        <TableHead className="text-center min-w-[78px]">CIA Avg</TableHead>
                        <TableHead className="text-center min-w-[78px]">
                          Total
                          <div className="text-[10px] font-medium text-slate-400 normal-case">
                            /{rows[0]?.calculated?.rawTotalMax || 120}
                          </div>
                        </TableHead>
                        <TableHead className="text-center min-w-[88px] text-lavender-700">
                          Final
                          <div className="text-[10px] font-medium text-lavender-500 normal-case">
                            /{rules?.finalMax || 25}
                          </div>
                        </TableHead>
                        {isLabSubject && (
                          <TableHead className="text-center min-w-[100px] text-erpblue-700">
                            Practical
                            <div className="text-[10px] font-medium text-erpblue-500 normal-case">
                              /40 (separate)
                            </div>
                          </TableHead>
                        )}
                        <TableHead className="text-center">Status</TableHead>
                        <TableHead className="text-right">Details</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRows.map((row) => {
                        const editable = canEditRow(row);
                        const bestKeys = row.calculated?.bestCiaKeys || [];
                        return (
                          <TableRow key={row.student._id}>
                            <TableCell className="sticky left-0 bg-white z-10 border-r border-border/50">
                              <div className="min-w-[170px]">
                                <p className="text-xs font-bold text-slate-900 truncate">
                                  {row.student.name}
                                </p>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className="font-mono text-[11px] font-semibold text-erpblue-700">
                                    {row.student.registerNumber}
                                  </span>
                                  {row.rowSaveState === 'saving' && (
                                    <Loader2 className="h-3 w-3 animate-spin text-erpblue-500" />
                                  )}
                                  {row.rowSaveState === 'dirty' && (
                                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" title="Unsaved" />
                                  )}
                                  {row.rowSaveState === 'error' && (
                                    <AlertCircle className="h-3 w-3 text-rose-500" title={row.rowError || 'Invalid value'} />
                                  )}
                                </div>
                              </div>
                            </TableCell>

                            {componentDefs.map((comp) => {
                              const val = row.components[comp.key];
                              const errMsg = validateComponentInput(val, comp, rules);
                              const isBestCia =
                                comp.group === 'cia' &&
                                bestKeys.includes(comp.key) &&
                                val !== '' &&
                                val !== null;
                              return (
                                <TableCell key={comp.key} className="px-1.5 py-2">
                                  <div className="flex flex-col items-center">
                                    <input
                                      type="number"
                                      step="0.5"
                                      min="0"
                                      max={comp.maxMarks}
                                      disabled={!editable}
                                      value={val}
                                      onChange={(e) =>
                                        handleFieldChange(
                                          row.student._id,
                                          comp.key,
                                          e.target.value
                                        )
                                      }
                                      placeholder="—"
                                      className={cn(
                                        'h-9 w-[72px] rounded-lg border text-center text-xs font-semibold tabular-nums transition-colors focus:outline-none focus:ring-2',
                                        errMsg
                                          ? 'border-rose-400 bg-rose-50 text-rose-700 focus:ring-rose-300'
                                          : isBestCia
                                            ? 'border-lavender-300 bg-lavender-50/70 text-lavender-800 focus:ring-lavender-300'
                                            : 'border-slate-200 bg-white text-slate-900 focus:ring-erpblue-300',
                                        !editable && 'bg-slate-50 text-slate-500 cursor-not-allowed'
                                      )}
                                    />
                                    {errMsg && (
                                      <span className="text-[10px] font-semibold text-rose-600 mt-0.5 whitespace-nowrap">
                                        {errMsg}
                                      </span>
                                    )}
                                  </div>
                                </TableCell>
                              );
                            })}

                            <TableCell className="text-center tabular-nums text-xs font-semibold text-slate-700">
                              {formatScore(row.calculated?.ciaAverage, rules?.decimalPlaces ?? 2)}
                            </TableCell>
                            <TableCell className="text-center tabular-nums text-xs font-semibold text-slate-700">
                              {formatScore(row.calculated?.rawTotal, rules?.decimalPlaces ?? 2)}
                            </TableCell>
                            <TableCell className="text-center">
                              <span className="inline-flex items-center justify-center rounded-lg bg-lavender-100 px-2.5 py-1 text-xs font-extrabold text-lavender-800 tabular-nums">
                                {formatScore(row.calculated?.finalInternal, rules?.decimalPlaces ?? 2)}
                              </span>
                            </TableCell>
                            {isLabSubject && (
                              <TableCell className="px-1.5 py-2 text-center">
                                {(() => {
                                  const pErr = getPracticalError(row.practicalMarks);
                                  return (
                                    <div className="flex flex-col items-center">
                                      <input
                                        type="number"
                                        step="0.5"
                                        min="0"
                                        max="40"
                                        disabled={!editable}
                                        value={row.practicalMarks ?? ''}
                                        onChange={(e) =>
                                          handlePracticalChange(row.student._id, e.target.value)
                                        }
                                        placeholder="—"
                                        className={cn(
                                          'h-9 w-[74px] rounded-lg border text-center text-xs font-bold tabular-nums transition-colors focus:outline-none focus:ring-2',
                                          pErr
                                            ? 'border-rose-400 bg-rose-50 text-rose-700 focus:ring-rose-300'
                                            : 'border-erpblue-200 bg-erpblue-50/60 text-erpblue-800 focus:ring-erpblue-300',
                                          !editable && 'bg-slate-50 text-slate-500 cursor-not-allowed'
                                        )}
                                      />
                                      {pErr && (
                                        <span className="text-[10px] font-semibold text-rose-600 mt-0.5 whitespace-nowrap">
                                          {pErr}
                                        </span>
                                      )}
                                    </div>
                                  );
                                })()}
                              </TableCell>
                            )}
                            <TableCell className="text-center">
                              <StatusBadge status={row.status} />
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  title="View calculation breakdown"
                                  onClick={() => setBreakdownRow(row)}
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  title="View audit history"
                                  onClick={() => {
                                    setAuditStudent(row.student);
                                    setAuditOpen(true);
                                  }}
                                >
                                  <History className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            ) : (
              /* Student-wise Focused Cards View */
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {filteredRows.map((row) => {
                  const editable = canEditRow(row);
                  return (
                    <Card key={row.student._id}>
                      <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-erpblue-700">
                              {row.student.registerNumber}
                            </span>
                            <StatusBadge status={row.status} />
                          </div>
                          <CardTitle className="mt-1">{row.student.name}</CardTitle>
                          <CardDescription>{row.student.className}</CardDescription>
                        </div>
                        <div className="flex items-start gap-4 text-right">
                          <div>
                            <p className="text-[10px] font-bold uppercase text-slate-400">Final</p>
                            <p className="text-2xl font-extrabold text-lavender-700 tabular-nums">
                              {formatScore(row.calculated?.finalInternal, rules?.decimalPlaces ?? 2)}
                              <span className="text-xs font-medium text-slate-400">/{rules?.finalMax || 25}</span>
                            </p>
                          </div>
                          {isLabSubject && (
                            <div className="border-l border-lavender-200 pl-4">
                              <p className="text-[10px] font-bold uppercase text-erpblue-600">Practical</p>
                              <p className="text-2xl font-extrabold text-erpblue-700 tabular-nums">
                                {formatScore(row.practicalMarks, rules?.decimalPlaces ?? 2)}
                                <span className="text-xs font-medium text-slate-400">/40</span>
                              </p>
                            </div>
                          )}
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {componentDefs.map((comp) => {
                            const val = row.components[comp.key];
                            const errMsg = validateComponentInput(val, comp, rules);
                            return (
                              <div key={comp.key} className="space-y-1">
                                <label className="text-[11px] font-semibold text-slate-600 flex justify-between">
                                  <span>{comp.label}</span>
                                  <span className="text-slate-400">/{comp.maxMarks}</span>
                                </label>
                                <Input
                                  type="number"
                                  step="0.5"
                                  min="0"
                                  max={comp.maxMarks}
                                  disabled={!editable}
                                  value={val}
                                  onChange={(e) =>
                                    handleFieldChange(row.student._id, comp.key, e.target.value)
                                  }
                                  className={cn(
                                    'h-9 tabular-nums text-center font-semibold',
                                    errMsg && 'border-rose-400 bg-rose-50'
                                  )}
                                />
                                {errMsg && (
                                  <p className="text-[10px] font-semibold text-rose-600">
                                    {errMsg}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                          {isLabSubject && (
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-erpblue-700 flex justify-between">
                                <span>Practical</span>
                                <span className="text-erpblue-500">/40</span>
                              </label>
                              <Input
                                type="number"
                                step="0.5"
                                min="0"
                                max="40"
                                disabled={!editable}
                                value={row.practicalMarks ?? ''}
                                onChange={(e) =>
                                  handlePracticalChange(row.student._id, e.target.value)
                                }
                                placeholder="—"
                                className={cn(
                                  'h-9 tabular-nums text-center font-bold border-erpblue-200 bg-erpblue-50/50',
                                  getPracticalError(row.practicalMarks) && 'border-rose-400 bg-rose-50'
                                )}
                              />
                              {getPracticalError(row.practicalMarks) && (
                                <p className="text-[10px] font-semibold text-rose-600">
                                  {getPracticalError(row.practicalMarks)}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                        <CalculationBreakdown
                          components={row.components}
                          calculated={row.calculated}
                          rules={rules}
                          compact
                        />
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setAuditStudent(row.student);
                              setAuditOpen(true);
                            }}
                          >
                            <History className="h-3.5 w-3.5" />
                            History
                          </Button>
                          <Button
                            size="sm"
                            disabled={
                              !editable ||
                              row.calculated?.hasErrors ||
                              Boolean(getPracticalError(row.practicalMarks))
                            }
                            onClick={() => {
                              if (
                                ['submitted', 'locked'].includes(row.status) &&
                                !isAdmin &&
                                sheetMeta?.requireReasonForSubmittedEdit
                              ) {
                                setPendingReasonSave({
                                  studentId: row.student._id,
                                  components: row.components,
                                  practicalMarks: row.practicalMarks,
                                  remarks: row.remarks,
                                });
                                setEditReason('');
                                setEditReasonOpen(true);
                                return;
                              }
                              persistRow(
                                row.student._id,
                                row.components,
                                row.remarks,
                                '',
                                row.practicalMarks
                              );
                            }}
                          >
                            <Save className="h-3.5 w-3.5" />
                            {['submitted', 'locked'].includes(row.status) && editable ? 'Save Edit' : 'Save Row'}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
            </div>
          </>
        )}
      </div>

      {/* Breakdown Dialog */}
      <Dialog open={Boolean(breakdownRow)} onOpenChange={(o) => !o && setBreakdownRow(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Calculation Breakdown</DialogTitle>
            <DialogDescription>
              {breakdownRow?.student?.registerNumber} · {breakdownRow?.student?.name} —{' '}
              {sheetMeta?.subject?.code}
            </DialogDescription>
          </DialogHeader>
          {breakdownRow && (
            <CalculationBreakdown
              components={breakdownRow.components}
              calculated={breakdownRow.calculated}
              rules={rules}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Final Submit Confirmation Dialog */}
      <ConfirmDialog
        open={submitConfirmOpen}
        onOpenChange={(open) => {
          if (!submittingAction) setSubmitConfirmOpen(open);
        }}
        title="Confirm Final Marks Submission"
        description={`${sheetMeta?.subject?.code || ''} — ${sheetMeta?.subject?.name || ''} (${sheetMeta?.subject?.className || ''})`}
        confirmLabel="Confirm Submission"
        cancelLabel="Cancel"
        loading={submittingAction}
        onConfirm={handleFinalSubmit}
      >
        <div className="space-y-3 py-1">
          <div className="rounded-xl bg-lavender-50 border border-lavender-200 p-3.5 text-xs space-y-2 text-navy-800">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Subject</span>
              <strong className="text-navy-900">
                {sheetMeta?.subject?.code} — {sheetMeta?.subject?.name}
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Students being submitted</span>
              <strong className="text-navy-900 tabular-nums">{rows.length}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Complete entries</span>
              <strong
                className={cn(
                  'tabular-nums',
                  sheetSummary.completeCount === rows.length
                    ? 'text-emerald-700'
                    : 'text-rose-700'
                )}
              >
                {sheetSummary.completeCount} / {rows.length}
              </strong>
            </div>
            <div className="flex items-center justify-between border-t border-lavender-200/80 pt-2">
              <span className="text-muted-foreground">Subject class average</span>
              <strong className="text-lavender-800 tabular-nums">
                {formatScore(sheetSummary.avg, rules?.decimalPlaces ?? 2)} / {rules?.finalMax || 25}
              </strong>
            </div>
            {isLabSubject && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Subject practical average</span>
                <strong className="text-erpblue-700 tabular-nums">
                  {formatScore(sheetSummary.practicalAvg, rules?.decimalPlaces ?? 2)} / 40
                </strong>
              </div>
            )}
          </div>

          {sheetSummary.completeCount < rows.length && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
              {rows.length - sheetSummary.completeCount} student(s) still have missing marks. Please complete all required entries before submitting.
            </div>
          )}

          {sheetSummary.errorCount > 0 && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {sheetSummary.errorCount} student row(s) have invalid mark values. Fix errors before submitting.
            </div>
          )}

          <p className="text-[11px] text-muted-foreground">
            Once submitted, marks are <strong>locked</strong> according to Institution Policy. Administrators can edit submitted marks directly using the <strong>Edit</strong> option, and all changes are recorded in the Audit History.
          </p>

          <div className="space-y-1.5">
            <Label htmlFor="submitReason">Submission Note (optional)</Label>
            <Input
              id="submitReason"
              value={submitReason}
              onChange={(e) => setSubmitReason(e.target.value)}
              placeholder="e.g. Verified against answer scripts"
              disabled={submittingAction}
            />
          </div>
        </div>
      </ConfirmDialog>

      {/* Reason Required Dialog for Editing Submitted Marks */}
      <ConfirmDialog
        open={editReasonOpen}
        onOpenChange={setEditReasonOpen}
        title="Reason for Editing Submitted Marks"
        description="This record has already been submitted. Provide an audit reason before updating."
        confirmLabel="Save with Reason"
        onConfirm={handleReasonSubmit}
      >
        <div className="space-y-1.5 py-1">
          <Label htmlFor="editReasonInput">Reason for Change</Label>
          <Input
            id="editReasonInput"
            value={editReason}
            onChange={(e) => setEditReason(e.target.value)}
            placeholder="e.g. Re-totalling correction approved by HOD"
          />
        </div>
      </ConfirmDialog>

      {/* Audit History Drawer */}
      <AuditHistoryDrawer
        open={auditOpen}
        onOpenChange={setAuditOpen}
        student={auditStudent}
        subject={sheetMeta?.subject}
      />
    </AppShell>
  );
}

