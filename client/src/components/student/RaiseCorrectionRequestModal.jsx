import React, { useEffect, useMemo, useState } from 'react';
import { MessageSquarePlus, Loader2, ShieldCheck } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { formatScore } from '@/lib/utils';

const ASSESSMENT_OPTIONS = [
  { key: 'cia1', label: 'CIA 1', defaultMax: 30 },
  { key: 'cia2', label: 'CIA 2', defaultMax: 30 },
  { key: 'cia3', label: 'CIA 3', defaultMax: 30 },
  { key: 'assignment1', label: 'Assignment 1', defaultMax: 5 },
  { key: 'assignment2', label: 'Assignment 2', defaultMax: 5 },
  { key: 'seminar', label: 'Seminar', defaultMax: 5 },
  { key: 'modelExam', label: 'Model Exam', defaultMax: 75 },
  { key: 'finalInternal', label: 'Final Internal Mark', defaultMax: 25 },
];

export function RaiseCorrectionRequestModal({
  open,
  onOpenChange,
  subjectResult,
  academicYearId,
  academicYearName,
  semesterId,
  semesterName,
  rules,
  onSubmitted,
}) {
  const toast = useToast();
  const [assessmentType, setAssessmentType] = useState('cia1');
  const [reason, setReason] = useState('');
  const [explanation, setExplanation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setAssessmentType('cia1');
      setReason('');
      setExplanation('');
      setError('');
    }
  }, [open, subjectResult?.subject?._id]);

  const dp = rules?.decimalPlaces ?? 2;

  const selectedMeta = useMemo(() => {
    const opt = ASSESSMENT_OPTIONS.find((o) => o.key === assessmentType) || ASSESSMENT_OPTIONS[0];
    let maxMark = opt.defaultMax;
    let currentMark = 0;

    if (assessmentType === 'finalInternal') {
      maxMark = rules?.finalMax ?? 25;
      currentMark = subjectResult?.calculated?.finalInternal ?? 0;
    } else {
      const compRule = (rules?.components || []).find((c) => c.key === assessmentType);
      if (compRule?.maxMarks) maxMark = compRule.maxMarks;
      currentMark = subjectResult?.components?.[assessmentType] ?? 0;
    }

    return { label: opt.label, maxMark, currentMark };
  }, [assessmentType, rules, subjectResult]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (reason.trim().length < 5) {
      setError('Please enter a clear reason (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/correction-requests/student', {
        subjectId: subjectResult.subject._id,
        academicYearId,
        semesterId,
        assessmentType,
        reason: reason.trim(),
        explanation: explanation.trim(),
      });
      toast.success('Correction request submitted', res.message);
      onOpenChange(false);
      onSubmitted?.(res.data);
    } catch (err) {
      setError(err.message || 'Could not submit correction request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!subjectResult) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => !submitting && onOpenChange(o)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquarePlus className="h-5 w-5 text-lavender-700" />
            Raise a Correction Request
          </DialogTitle>
          <DialogDescription>
            This request will be automatically linked to your Register Number and routed to the assigned faculty member.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {/* Read-only Context */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-lavender-50 border border-lavender-200 p-3.5 text-xs">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Semester
              </p>
              <p className="font-bold text-navy-900 mt-0.5">
                {semesterName || '—'}
                {academicYearName ? ` (${academicYearName})` : ''}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Subject
              </p>
              <p className="font-bold text-navy-900 mt-0.5">
                {subjectResult.subject.code} — {subjectResult.subject.name}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Assessment Type *</Label>
              <Select value={assessmentType} onValueChange={setAssessmentType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ASSESSMENT_OPTIONS.map((opt) => (
                    <SelectItem key={opt.key} value={opt.key}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Currently Displayed Mark</Label>
              <div className="flex h-10 items-center justify-between rounded-xl border border-lavender-200 bg-lavender-50/70 px-3.5 text-sm font-extrabold text-lavender-800 tabular-nums">
                <span>{formatScore(selectedMeta.currentMark, dp)}</span>
                <span className="text-xs font-semibold text-muted-foreground">
                  / {selectedMeta.maxMark}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="corrReason">Reason for Request *</Label>
            <Input
              id="corrReason"
              required
              minLength={5}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Retotalling mismatch in Part B answers"
              disabled={submitting}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="corrExplain">Additional Explanation (optional)</Label>
            <textarea
              id="corrExplain"
              rows={3}
              maxLength={1000}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Provide any helpful question numbers or submission details..."
              disabled={submitting}
              className="flex w-full rounded-xl border border-input bg-white px-3.5 py-2.5 text-sm text-navy-900 shadow-sm transition-all placeholder:text-slate-400 hover:border-lavender-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender-500/35 focus-visible:border-lavender-600 disabled:opacity-60"
            />
          </div>

          <div className="flex items-start gap-2 text-[11px] text-muted-foreground bg-white border border-lavender-100 rounded-xl p-2.5">
            <ShieldCheck className="h-4 w-4 text-lavender-700 shrink-0 mt-0.5" />
            <span>
              Submitting a request does not immediately modify your marks. Your faculty member will review it, and any approved change follows the official Admin unlock and re-publishing process.
            </span>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                'Submit Request'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

