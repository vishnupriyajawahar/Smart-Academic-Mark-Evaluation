import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Download,
  Printer,
  GraduationCap,
  FileBadge2,
  AlertTriangle,
  MessageSquarePlus,
} from 'lucide-react';
import { StudentShell } from '@/components/layout/StudentShell';
import { RaiseCorrectionRequestModal } from '@/components/student/RaiseCorrectionRequestModal';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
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
import { LoadingState } from '@/components/shared/LoadingState';
import { EmptyState } from '@/components/shared/EmptyState';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { exportMarksheetPdf } from '@/lib/pdfExporter';
import { buildQuery, formatScore } from '@/lib/utils';

export function StudentMarksheetPage() {
  const [searchParams] = useSearchParams();
  const toast = useToast();

  const [enrollments, setEnrollments] = useState([]);
  const [yearId, setYearId] = useState(searchParams.get('academicYear') || '');
  const [semesterId, setSemesterId] = useState(searchParams.get('semester') || '');
  const [marksheet, setMarksheet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unavailableMsg, setUnavailableMsg] = useState('');
  const [requestSubjectRow, setRequestSubjectRow] = useState(null);

  useEffect(() => {
    api
      .get('/student-portal/profile')
      .then((res) => {
        const list = res.data?.enrollments || [];
        setEnrollments(list);
        if (list.length > 0 && !yearId) {
          const def =
            list.find((e) => e.academicYear?.isCurrent && e.semester?.isCurrent) || list[0];
          setYearId(def.academicYear._id);
          setSemesterId(def.semester._id);
        }
      })
      .catch((err) => toast.error('Failed to load enrollments', err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const years = useMemo(() => {
    const map = new Map();
    enrollments.forEach((e) => {
      if (e.academicYear?._id) map.set(e.academicYear._id, e.academicYear);
    });
    return [...map.values()];
  }, [enrollments]);

  const semestersForYear = useMemo(() => {
    return enrollments
      .filter((e) => !yearId || e.academicYear?._id === yearId)
      .map((e) => e.semester)
      .filter(Boolean);
  }, [enrollments, yearId]);

  useEffect(() => {
    if (!yearId || !semesterId) return;
    setLoading(true);
    setUnavailableMsg('');
    const qs = buildQuery({ academicYear: yearId, semester: semesterId });
    api
      .get(`/student-portal/marksheet${qs}`)
      .then((res) => setMarksheet(res.data))
      .catch((err) => {
        setMarksheet(null);
        setUnavailableMsg(err.message || 'No published marksheet is available.');
      })
      .finally(() => setLoading(false));
  }, [yearId, semesterId]);

  const handleDownloadPdf = () => {
    if (!marksheet) return;
    try {
      exportMarksheetPdf(marksheet);
      toast.success(
        'Published marksheet downloaded',
        `${marksheet.student.registerNumber}_Internal_Marksheet.pdf`
      );
    } catch (err) {
      toast.error('PDF export failed', err.message);
    }
  };

  const dp = marksheet?.rules?.decimalPlaces ?? 2;
  const finalMax = marksheet?.rules?.finalMax ?? 25;

  return (
    <StudentShell
      title="Published Marksheet"
      subtitle="Download official PDF marksheets containing only published internal assessment results"
    >
      <div className="space-y-6">
        <Card className="no-print">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-lg">
              <div className="space-y-1">
                <Label>Academic Year</Label>
                <Select
                  value={yearId}
                  onValueChange={(val) => {
                    setYearId(val);
                    const firstSem =
                      enrollments.find((e) => e.academicYear?._id === val)?.semester?._id || '';
                    setSemesterId(firstSem);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Academic Year" />
                  </SelectTrigger>
                  <SelectContent>
                    {years.map((y) => (
                      <SelectItem key={y._id} value={y._id}>
                        {y.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Semester</Label>
                <Select value={semesterId} onValueChange={setSemesterId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Semester" />
                  </SelectTrigger>
                  <SelectContent>
                    {semestersForYear.map((s) => (
                      <SelectItem key={s._id} value={s._id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                disabled={!marksheet}
                onClick={() => window.print()}
              >
                <Printer className="h-4 w-4" />
                Print
              </Button>
              <Button disabled={!marksheet} onClick={handleDownloadPdf}>
                <Download className="h-4 w-4" />
                Download PDF
              </Button>
            </div>
          </CardContent>
        </Card>

        {loading ? (
          <LoadingState rows={6} />
        ) : !marksheet ? (
          <EmptyState
            icon={FileBadge2}
            title="Published Marksheet Not Available"
            description={
              unavailableMsg ||
              'PDF download is enabled only after your subjects are officially submitted and published.'
            }
          />
        ) : (
          <Card className="overflow-hidden print-card">
            <div className="bg-gradient-to-r from-[#3B0764] via-[#5B21B6] to-[#7C3AED] px-6 py-6 text-white">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 border border-white/25 shrink-0">
                    <GraduationCap className="h-7 w-7" />
                  </div>
                  <div>
                    <h2 className="text-lg sm:text-xl font-extrabold">
                      {marksheet.college?.name}
                    </h2>
                    <p className="text-xs text-violet-100 mt-0.5">
                      {marksheet.college?.subtitle}
                    </p>
                  </div>
                </div>
                <Badge className="bg-white/18 text-white border-white/30 self-start sm:self-center">
                  Official Published Marksheet
                </Badge>
              </div>
            </div>

            <CardContent className="p-6 space-y-5">
              {(marksheet.summary.temporarilyUnavailableCount > 0 ||
                marksheet.summary.unpublishedCount > 0) && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 no-print">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Showing only officially published subjects.{' '}
                    {marksheet.summary.temporarilyUnavailableCount > 0 &&
                      `${marksheet.summary.temporarilyUnavailableCount} subject(s) are temporarily unavailable for correction. `}
                    {marksheet.summary.unpublishedCount > 0 &&
                      `${marksheet.summary.unpublishedCount} subject(s) are not published yet.`}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 rounded-xl border border-lavender-200 bg-lavender-50/40 p-4">
                {[
                  ['Register Number', marksheet.student.registerNumber, true],
                  ['Student Name', marksheet.student.name, false],
                  ['Department', marksheet.student.department, false],
                  ['Class / Section', marksheet.student.className, false],
                  ['Academic Year', marksheet.student.academicYear?.name, false],
                  ['Semester', marksheet.student.semester?.name, false],
                ].map(([lbl, val, mono]) => (
                  <div key={lbl}>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      {lbl}
                    </p>
                    <p
                      className={`text-sm font-bold text-navy-900 mt-0.5 ${mono ? 'font-mono text-lavender-800' : ''}`}
                    >
                      {val || '—'}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-lavender-200 overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Subject</TableHead>
                      <TableHead className="text-center">CIA 1</TableHead>
                      <TableHead className="text-center">CIA 2</TableHead>
                      <TableHead className="text-center">CIA 3</TableHead>
                      <TableHead className="text-center">CIA Avg</TableHead>
                      <TableHead className="text-center">A1</TableHead>
                      <TableHead className="text-center">A2</TableHead>
                      <TableHead className="text-center">Sem</TableHead>
                      <TableHead className="text-center">Model</TableHead>
                      <TableHead className="text-center">Total (/120)</TableHead>
                      <TableHead className="text-center">Final (/{finalMax})</TableHead>
                      <TableHead className="text-center">Practical (/40)</TableHead>
                      <TableHead className="text-center">Status</TableHead>
                      <TableHead className="text-right no-print">Request</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {marksheet.subjectResults.map((row) => {
                      const c = row.components || {};
                      const calc = row.calculated || {};
                      const best = calc.bestCiaKeys || [];
                      const isPracticalOnly =
                        String(row.subject?.subjectType || '').trim().toLowerCase() === 'lab' &&
                        !calc.isComplete;
                      return (
                        <TableRow key={row.subject._id}>
                          <TableCell>
                            <p className="font-mono text-xs font-bold text-lavender-800">
                              {row.subject.code}
                            </p>
                            <p className="text-xs font-semibold text-navy-900">
                              {row.subject.name}
                            </p>
                          </TableCell>
                          {['cia1', 'cia2', 'cia3'].map((k) => (
                            <TableCell
                              key={k}
                              className={`text-center tabular-nums text-xs ${
                                !isPracticalOnly && best.includes(k)
                                  ? 'font-bold text-lavender-800 bg-lavender-50/70'
                                  : isPracticalOnly
                                    ? 'text-slate-400'
                                    : 'text-slate-400 line-through'
                              }`}
                            >
                              {isPracticalOnly ? '—' : formatScore(c[k], dp)}
                            </TableCell>
                          ))}
                          <TableCell className="text-center tabular-nums text-xs font-bold">
                            {isPracticalOnly ? '—' : formatScore(calc.ciaAverage, dp)}
                          </TableCell>
                          <TableCell className="text-center tabular-nums text-xs">
                            {isPracticalOnly ? '—' : formatScore(c.assignment1, dp)}
                          </TableCell>
                          <TableCell className="text-center tabular-nums text-xs">
                            {isPracticalOnly ? '—' : formatScore(c.assignment2, dp)}
                          </TableCell>
                          <TableCell className="text-center tabular-nums text-xs">
                            {isPracticalOnly ? '—' : formatScore(c.seminar, dp)}
                          </TableCell>
                          <TableCell className="text-center tabular-nums text-xs">
                            {isPracticalOnly ? '—' : formatScore(c.modelExam, dp)}
                          </TableCell>
                          <TableCell className="text-center tabular-nums text-xs font-semibold">
                            {isPracticalOnly ? '—' : formatScore(calc.rawTotal, dp)}
                          </TableCell>
                          <TableCell className="text-center tabular-nums text-sm font-extrabold text-lavender-800">
                            {isPracticalOnly ? '—' : formatScore(calc.finalInternal, dp)}
                          </TableCell>
                          <TableCell className="text-center tabular-nums text-sm font-bold text-erpblue-700">
                            {String(row.subject?.subjectType || '').trim().toLowerCase() === 'lab'
                              ? formatScore(row.practicalMarks, dp)
                              : '—'}
                          </TableCell>
                          <TableCell className="text-center">
                            {isPracticalOnly ? (
                              <Badge variant="default">Practical</Badge>
                            ) : (
                              <StatusBadge status={calc.resultStatus} />
                            )}
                          </TableCell>
                          <TableCell className="text-right no-print">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setRequestSubjectRow(row)}
                              title="Raise a Correction Request"
                            >
                              <MessageSquarePlus className="h-3.5 w-3.5" />
                              Request
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              <div
                className={`grid grid-cols-1 gap-3 ${
                  marksheet.summary.practicalSubjectCount > 0 ||
                  marksheet.summary.maxPossiblePractical > 0
                    ? 'sm:grid-cols-2 lg:grid-cols-5'
                    : 'sm:grid-cols-3'
                }`}
              >
                <div className="rounded-xl border border-lavender-200 bg-lavender-50/50 p-3.5 text-center">
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">
                    Published Subjects
                  </p>
                  <p className="text-xl font-extrabold text-navy-900 tabular-nums mt-1">
                    {marksheet.summary.evaluatedSubjects} / {marksheet.summary.totalSubjects}
                  </p>
                </div>
                <div className="rounded-xl border border-lavender-200 bg-lavender-50/50 p-3.5 text-center">
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">
                    Internal Total
                  </p>
                  <p className="text-xl font-extrabold text-navy-900 tabular-nums mt-1">
                    {formatScore(marksheet.summary.totalInternal, dp)} /{' '}
                    {marksheet.summary.maxPossibleTotal}
                  </p>
                </div>
                <div className="rounded-xl border border-lavender-200 bg-lavender-50/50 p-3.5 text-center">
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">
                    Average Internal
                  </p>
                  <p className="text-xl font-extrabold text-lavender-800 tabular-nums mt-1">
                    {formatScore(marksheet.summary.averageInternal, dp)} / {finalMax}
                  </p>
                </div>
                {(marksheet.summary.practicalSubjectCount > 0 ||
                  marksheet.summary.maxPossiblePractical > 0) && (
                  <>
                    <div className="rounded-xl border border-erpblue-200 bg-erpblue-50/60 p-3.5 text-center">
                      <p className="text-[10px] font-bold uppercase text-erpblue-700">
                        Practical Total
                      </p>
                      <p className="text-xl font-extrabold text-erpblue-900 tabular-nums mt-1">
                        {marksheet.summary.practicalEvaluatedCount > 0
                          ? `${formatScore(marksheet.summary.totalPractical, dp)} / ${marksheet.summary.maxPossiblePractical}`
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-erpblue-200 bg-erpblue-50/60 p-3.5 text-center">
                      <p className="text-[10px] font-bold uppercase text-erpblue-700">
                        Practical Avg
                      </p>
                      <p className="text-xl font-extrabold text-erpblue-800 tabular-nums mt-1">
                        {marksheet.summary.practicalEvaluatedCount > 0
                          ? `${formatScore(marksheet.summary.averagePractical, dp)} / 40`
                          : '—'}
                      </p>
                    </div>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <RaiseCorrectionRequestModal
        open={Boolean(requestSubjectRow)}
        onOpenChange={(o) => !o && setRequestSubjectRow(null)}
        subjectResult={requestSubjectRow}
        academicYearId={yearId}
        academicYearName={marksheet?.student?.academicYear?.name}
        semesterId={semesterId}
        semesterName={marksheet?.student?.semester?.name}
        rules={marksheet?.rules}
      />
    </StudentShell>
  );
}

