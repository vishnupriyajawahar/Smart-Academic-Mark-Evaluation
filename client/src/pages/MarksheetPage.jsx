import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Search,
  Download,
  Printer,
  GraduationCap,
  Award,
  CheckCircle2,
  FileBadge2,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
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
import { EmptyState } from '@/components/shared/EmptyState';
import { LoadingState } from '@/components/shared/LoadingState';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { CalculationBreakdown } from '@/components/shared/CalculationBreakdown';
import { useAcademic } from '@/context/AcademicContext';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { exportMarksheetPdf } from '@/lib/pdfExporter';
import { buildQuery, formatScore } from '@/lib/utils';

export function MarksheetPage() {
  const { registerNumber: urlReg } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { academicYears, semesters } = useAcademic();

  const [query, setQuery] = useState(urlReg || '');
  const [yearId, setYearId] = useState('all');
  const [semesterId, setSemesterId] = useState('all');
  const [suggestions, setSuggestions] = useState([]);
  const [marksheet, setMarksheet] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchMarksheet = useCallback(
    async (regNo, ay = yearId, sem = semesterId) => {
      const cleaned = regNo.trim().toUpperCase();
      if (!cleaned) return;
      setLoading(true);
      setError('');
      try {
        const qs = buildQuery({ academicYear: ay, semester: sem });
        const res = await api.get(`/marks/marksheet/${encodeURIComponent(cleaned)}${qs}`);
        setMarksheet(res.data);
      } catch (err) {
        setMarksheet(null);
        setError(err.message || 'Student marksheet not found.');
      } finally {
        setLoading(false);
      }
    },
    [yearId, semesterId]
  );

  useEffect(() => {
    if (urlReg) {
      setQuery(urlReg.toUpperCase());
      fetchMarksheet(urlReg);
    }
  }, [urlReg, fetchMarksheet]);

  // Load quick register number suggestions
  useEffect(() => {
    const qs = buildQuery({ limit: 8, search: query.trim() });
    const timer = setTimeout(() => {
      api
        .get(`/students${qs}`)
        .then((res) => setSuggestions(res.data || []))
        .catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    navigate(`/marksheet/${encodeURIComponent(query.trim().toUpperCase())}`);
  };

  const handleDownloadPdf = () => {
    if (!marksheet) return;
    try {
      exportMarksheetPdf(marksheet);
      toast.success('PDF marksheet downloaded', `${marksheet.student.registerNumber}_Internal_Marksheet.pdf`);
    } catch (err) {
      toast.error('PDF export failed', err.message);
    }
  };

  const rules = marksheet?.rules;
  const dp = rules?.decimalPlaces ?? 2;
  const finalMax = rules?.finalMax ?? 25;

  return (
    <AppShell
      title="Individual Student Marksheet"
      subtitle="Search by register number to inspect full Best-2 CIA breakdowns and download PDF marksheets"
    >
      <div className="space-y-6">
        {/* Search Bar */}
        <Card className="no-print">
          <CardContent className="p-4 space-y-3">
            <form
              onSubmit={handleSearchSubmit}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
            >
              <div className="lg:col-span-2 space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Register Number
                </label>
                <div className="relative">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Enter register number (e.g. 24CS001)"
                    className="pl-9 uppercase font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Academic Year
                </label>
                <Select value={yearId} onValueChange={setYearId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Latest" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Latest Available</SelectItem>
                    {academicYears.map((y) => (
                      <SelectItem key={y._id} value={y._id}>
                        {y.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Semester
                </label>
                <Select value={semesterId} onValueChange={setSemesterId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Latest" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Latest Available</SelectItem>
                    {semesters.map((s) => (
                      <SelectItem key={s._id} value={s._id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button type="submit" className="w-full">
                <Search className="h-4 w-4" />
                View Marksheet
              </Button>
            </form>

            {/* Quick clickable chips */}
            {suggestions.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap pt-1">
                <span className="text-[11px] font-semibold text-slate-400">Quick select:</span>
                {suggestions.slice(0, 6).map((s) => (
                  <button
                    key={s._id}
                    type="button"
                    onClick={() => {
                      setQuery(s.registerNumber);
                      navigate(`/marksheet/${encodeURIComponent(s.registerNumber)}`);
                    }}
                    className="rounded-full border border-lavender-200 bg-lavender-50/70 px-2.5 py-0.5 text-[11px] font-semibold text-lavender-700 hover:bg-lavender-100 transition-colors"
                  >
                    {s.registerNumber} · {s.name.split(' ')[0]}
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {loading && <LoadingState rows={6} />}

        {error && !loading && (
          <EmptyState
            icon={FileBadge2}
            title="Marksheet Not Found"
            description={error}
          />
        )}

        {!loading && !error && !marksheet && (
          <EmptyState
            icon={FileBadge2}
            title="Search for a Student"
            description="Enter a student register number above (for example, 24CS001) to view all component marks, best two CIA selection, calculation breakdown, and download a PDF marksheet."
          />
        )}

        {!loading && marksheet && (
          <div className="space-y-6">
            {/* Action buttons */}
            <div className="flex items-center justify-end gap-2 no-print">
              <Button variant="outline" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                Print Marksheet
              </Button>
              <Button onClick={handleDownloadPdf}>
                <Download className="h-4 w-4" />
                Download PDF
              </Button>
            </div>

            {/* Official Printable Marksheet Sheet */}
            <Card className="overflow-hidden print-card">
              {/* Header Banner */}
              <div className="bg-gradient-to-r from-[#3B0764] via-[#5B21B6] to-[#7C3AED] px-6 py-6 text-white">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 border border-white/25 shrink-0">
                      <GraduationCap className="h-7 w-7" />
                    </div>
                    <div>
                      <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
                        {marksheet.college?.name}
                      </h2>
                      <p className="text-xs text-blue-100/90 mt-0.5">
                        {marksheet.college?.subtitle}
                      </p>
                    </div>
                  </div>
                  <Badge className="bg-white/15 text-white border-white/30 self-start sm:self-center px-3 py-1">
                    Internal Assessment Marksheet
                  </Badge>
                </div>
              </div>

              <CardContent className="p-6 space-y-6">
                {/* Student Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 rounded-xl border border-lavender-200/80 bg-lavender-50/40 p-4">
                  {[
                    ['Register Number', marksheet.student.registerNumber, true],
                    ['Student Name', marksheet.student.name, false],
                    ['Department', marksheet.student.department, false],
                    ['Class / Section', marksheet.student.className, false],
                    ['Academic Year', marksheet.student.academicYear?.name, false],
                    ['Semester', marksheet.student.semester?.name, false],
                  ].map(([lbl, val, mono]) => (
                    <div key={lbl}>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        {lbl}
                      </p>
                      <p
                        className={`text-sm font-bold text-slate-900 mt-0.5 ${mono ? 'font-mono text-erpblue-700' : ''}`}
                      >
                        {val || '—'}
                      </p>
                    </div>
                  ))}
                </div>

                {/* KPI Strip */}
                <div
                  className={`grid grid-cols-2 gap-3 ${
                    marksheet.summary.practicalSubjectCount > 0 ||
                    marksheet.summary.maxPossiblePractical > 0
                      ? 'lg:grid-cols-6'
                      : 'lg:grid-cols-4'
                  }`}
                >
                  <div className="rounded-xl border border-border bg-white p-3.5 text-center">
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      Average Internal
                    </p>
                    <p className="text-2xl font-extrabold text-lavender-700 tabular-nums mt-1">
                      {formatScore(marksheet.summary.averageInternal, dp)}
                      <span className="text-xs font-medium text-slate-400">/{finalMax}</span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-white p-3.5 text-center">
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      Total Internal
                    </p>
                    <p className="text-2xl font-extrabold text-erpblue-700 tabular-nums mt-1">
                      {formatScore(marksheet.summary.totalInternal, dp)}
                      <span className="text-xs font-medium text-slate-400">
                        /{marksheet.summary.maxPossibleTotal}
                      </span>
                    </p>
                  </div>
                  {(marksheet.summary.practicalSubjectCount > 0 ||
                    marksheet.summary.maxPossiblePractical > 0) && (
                    <>
                      <div className="rounded-xl border border-erpblue-200 bg-erpblue-50/40 p-3.5 text-center">
                        <p className="text-[10px] font-bold uppercase text-erpblue-700">
                          Practical Total
                        </p>
                        <p className="text-2xl font-extrabold text-erpblue-800 tabular-nums mt-1">
                          {marksheet.summary.practicalEvaluatedCount > 0 ? (
                            <>
                              {formatScore(marksheet.summary.totalPractical, dp)}
                              <span className="text-xs font-medium text-erpblue-500">
                                /{marksheet.summary.maxPossiblePractical}
                              </span>
                            </>
                          ) : (
                            '—'
                          )}
                        </p>
                      </div>
                      <div className="rounded-xl border border-erpblue-200 bg-erpblue-50/40 p-3.5 text-center">
                        <p className="text-[10px] font-bold uppercase text-erpblue-700">
                          Practical Avg
                        </p>
                        <p className="text-2xl font-extrabold text-erpblue-800 tabular-nums mt-1">
                          {marksheet.summary.practicalEvaluatedCount > 0 ? (
                            <>
                              {formatScore(marksheet.summary.averagePractical, dp)}
                              <span className="text-xs font-medium text-erpblue-500">/40</span>
                            </>
                          ) : (
                            '—'
                          )}
                        </p>
                      </div>
                    </>
                  )}
                  <div className="rounded-xl border border-border bg-white p-3.5 text-center">
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      Class Rank
                    </p>
                    <p className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1 flex items-center justify-center gap-1">
                      <Award className="h-5 w-5 text-amber-500" />
                      #{marksheet.summary.classRank || '—'}
                      <span className="text-xs font-medium text-slate-400">
                        of {marksheet.summary.classSize}
                      </span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-white p-3.5 text-center">
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      Subjects Passed
                    </p>
                    <p className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1 flex items-center justify-center gap-1">
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      {marksheet.summary.passCount}/{marksheet.summary.totalSubjects}
                    </p>
                  </div>
                </div>

                {/* Consolidated Table */}
                <div className="rounded-xl border border-border overflow-hidden">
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
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {marksheet.subjectResults.map((row) => {
                        const c = row.components || {};
                        const calc = row.calculated || {};
                        const best = calc.bestCiaKeys || [];
                        return (
                          <TableRow key={row.subject._id}>
                            <TableCell>
                              <p className="font-mono text-xs font-bold text-erpblue-700">
                                {row.subject.code}
                              </p>
                              <p className="text-xs font-semibold text-slate-800">
                                {row.subject.name}
                              </p>
                            </TableCell>
                            {['cia1', 'cia2', 'cia3'].map((k) => (
                              <TableCell
                                key={k}
                                className={`text-center tabular-nums text-xs ${
                                  best.includes(k)
                                    ? 'font-bold text-lavender-700 bg-lavender-50/60'
                                    : 'text-slate-400 line-through'
                                }`}
                              >
                                {formatScore(c[k], dp)}
                              </TableCell>
                            ))}
                            <TableCell className="text-center tabular-nums text-xs font-bold text-slate-800">
                              {formatScore(calc.ciaAverage, dp)}
                            </TableCell>
                            <TableCell className="text-center tabular-nums text-xs">
                              {formatScore(c.assignment1, dp)}
                            </TableCell>
                            <TableCell className="text-center tabular-nums text-xs">
                              {formatScore(c.assignment2, dp)}
                            </TableCell>
                            <TableCell className="text-center tabular-nums text-xs">
                              {formatScore(c.seminar, dp)}
                            </TableCell>
                            <TableCell className="text-center tabular-nums text-xs">
                              {formatScore(c.modelExam, dp)}
                            </TableCell>
                            <TableCell className="text-center tabular-nums text-xs font-semibold">
                              {formatScore(calc.rawTotal, dp)}
                            </TableCell>
                            <TableCell className="text-center tabular-nums text-sm font-extrabold text-lavender-700">
                              {formatScore(calc.finalInternal, dp)}
                            </TableCell>
                            <TableCell className="text-center tabular-nums text-sm font-bold text-erpblue-700">
                              {String(row.subject?.subjectType || '').trim().toLowerCase() === 'lab'
                                ? formatScore(row.practicalMarks, dp)
                                : '—'}
                            </TableCell>
                            <TableCell className="text-center">
                              <StatusBadge status={calc.resultStatus} />
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                {/* Detailed Per-Subject Calculation Breakdown Cards */}
                <div className="space-y-4 pt-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      Detailed Subject Calculation Breakdown
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Best 2 of 3 CIA exam selection and step-by-step scaling formula for each subject
                    </p>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {marksheet.subjectResults.map((row) => (
                      <div
                        key={row.subject._id}
                        className="rounded-xl border border-border/80 bg-white p-4 space-y-3 print-card"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <Badge variant="lavender">{row.subject.code}</Badge>
                            <h4 className="text-sm font-bold text-slate-900 mt-1">
                              {row.subject.name}
                            </h4>
                            <p className="text-[11px] text-muted-foreground">
                              Faculty: {row.subject.assignedStaff?.name || 'Unassigned'}
                            </p>
                          </div>
                          <StatusBadge status={row.status} />
                        </div>
                        <CalculationBreakdown
                          components={row.components}
                          calculated={row.calculated}
                          rules={rules}
                          compact
                        />
                        {String(row.subject?.subjectType || '').trim().toLowerCase() === 'lab' && (
                          <div className="flex items-center justify-between rounded-lg border border-erpblue-200 bg-erpblue-50/60 px-3 py-2 text-xs">
                            <span className="font-semibold text-erpblue-900">
                              Practical Marks (Separate from /{finalMax})
                            </span>
                            <span className="font-extrabold text-erpblue-800 tabular-nums">
                              {formatScore(row.practicalMarks, dp)} / 40
                            </span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Print Signature Row */}
                <div className="grid grid-cols-3 gap-6 pt-12 text-center text-xs text-slate-600">
                  <div className="border-t border-slate-300 pt-2">Class Advisor</div>
                  <div className="border-t border-slate-300 pt-2">Head of Department</div>
                  <div className="border-t border-slate-300 pt-2">Controller of Examinations</div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}

