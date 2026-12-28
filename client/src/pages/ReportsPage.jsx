import React, { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, Printer, Download } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { useAcademic } from '@/context/AcademicContext';
import { useToast } from '@/components/ui/toast';
import { api, downloadFile } from '@/lib/api';
import { exportClassReportPdf, exportSubjectReportPdf } from '@/lib/pdfExporter';
import { buildQuery, formatScore } from '@/lib/utils';

export function ReportsPage() {
  const { academicYears, semesters, currentYear, currentSemester } = useAcademic();
  const toast = useToast();

  const [tab, setTab] = useState('subject');
  const [yearId, setYearId] = useState('');
  const [semesterId, setSemesterId] = useState('');
  const [department, setDepartment] = useState('all');
  const [className, setClassName] = useState('all');
  const [meta, setMeta] = useState({ departments: [], classes: [] });
  const [subjects, setSubjects] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');

  const [subjectReport, setSubjectReport] = useState(null);
  const [classReport, setClassReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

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

  useEffect(() => {
    if (!yearId) return;
    const qs = buildQuery({ academicYear: yearId, semester: semesterId });
    Promise.all([
      api.get(`/students/meta/filters${qs}`),
      api.get(`/subjects${qs}`),
    ])
      .then(([mRes, sRes]) => {
        setMeta(mRes.data || { departments: [], classes: [] });
        const list = sRes.data || [];
        setSubjects(list);
        if (list.length > 0 && !list.some((s) => s._id === selectedSubjectId)) {
          setSelectedSubjectId(list[0]._id);
        } else if (list.length === 0) {
          setSelectedSubjectId('');
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yearId, semesterId]);

  // Fetch active tab report
  useEffect(() => {
    if (!yearId) return;
    if (tab === 'subject') {
      if (!selectedSubjectId) {
        setSubjectReport(null);
        return;
      }
      setLoading(true);
      api
        .get(`/reports/subject/${selectedSubjectId}`)
        .then((res) => setSubjectReport(res.data))
        .catch((err) => toast.error('Failed to load subject report', err.message))
        .finally(() => setLoading(false));
    } else {
      setLoading(true);
      const qs = buildQuery({
        academicYear: yearId,
        semester: semesterId,
        department,
        className,
      });
      api
        .get(`/reports/class${qs}`)
        .then((res) => setClassReport(res.data))
        .catch((err) => toast.error('Failed to load class report', err.message))
        .finally(() => setLoading(false));
    }
  }, [tab, yearId, semesterId, department, className, selectedSubjectId, toast]);

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      if (tab === 'subject') {
        if (!selectedSubjectId) return;
        const name = await downloadFile(
          `/reports/subject/${selectedSubjectId}/excel`,
          'Subject_Report.xlsx'
        );
        toast.success('Excel exported', name);
      } else {
        const qs = buildQuery({
          academicYear: yearId,
          semester: semesterId,
          department,
          className,
        });
        const name = await downloadFile(
          `/reports/class/excel${qs}`,
          'Class_Consolidated_Report.xlsx'
        );
        toast.success('Excel exported', name);
      }
    } catch (err) {
      toast.error('Excel export failed', err.message);
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = () => {
    try {
      if (tab === 'subject' && subjectReport) {
        exportSubjectReportPdf(subjectReport);
        toast.success('PDF report downloaded');
      } else if (tab === 'class' && classReport) {
        exportClassReportPdf(classReport);
        toast.success('PDF report downloaded');
      }
    } catch (err) {
      toast.error('PDF export failed', err.message);
    }
  };

  return (
    <AppShell
      title="Reports & Export Center"
      subtitle="Generate subject-wise and consolidated class-wise reports in Excel, PDF, or print layout"
    >
      <div className="space-y-6">
        <Tabs value={tab} onValueChange={setTab}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
            <TabsList>
              <TabsTrigger value="subject">Subject-wise Report</TabsTrigger>
              <TabsTrigger value="class">Class-wise Consolidated</TabsTrigger>
            </TabsList>

            <div className="flex items-center gap-2 flex-wrap">
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" />
                Print
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleExportPdf}
                disabled={
                  (tab === 'subject' && !subjectReport?.rows?.length) ||
                  (tab === 'class' && !classReport?.rows?.length)
                }
              >
                <FileText className="h-3.5 w-3.5" />
                Export PDF
              </Button>
              <Button
                size="sm"
                onClick={handleExportExcel}
                disabled={
                  exporting ||
                  (tab === 'subject' && !subjectReport?.rows?.length) ||
                  (tab === 'class' && !classReport?.subjects?.length)
                }
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                {exporting ? 'Generating...' : 'Export Excel'}
              </Button>
            </div>
          </div>

          {/* Shared Filters */}
          <Card className="mt-4 no-print">
            <CardContent className="p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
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
                      <SelectValue placeholder="Year" />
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
                      <SelectValue placeholder="Semester" />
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

                {tab === 'subject' ? (
                  <div className="space-y-1 lg:col-span-2">
                    <Label>Subject</Label>
                    <Select value={selectedSubjectId} onValueChange={setSelectedSubjectId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select subject" />
                      </SelectTrigger>
                      <SelectContent>
                        {subjects.map((s) => {
                          const isLab = String(s.subjectType || '').trim().toLowerCase() === 'lab';
                          return (
                            <SelectItem key={s._id} value={s._id}>
                              {s.code} — {s.name} ({s.className}) ·{' '}
                              {isLab ? 'Theory + Practical' : 'Elective (Theory Only)'}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1">
                      <Label>Department</Label>
                      <Select value={department} onValueChange={setDepartment}>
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
                      <Label>Class</Label>
                      <Select value={className} onValueChange={setClassName}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Classes</SelectItem>
                          {meta.classes.map((c) => (
                            <SelectItem key={c} value={c}>
                              {c}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          <TabsContent value="subject">
            {loading ? (
              <LoadingState rows={6} />
            ) : !subjectReport || subjectReport.rows.length === 0 ? (
              <EmptyState
                icon={Download}
                title="No subject report data"
                description="Select a subject that has enrolled students and marks."
              />
            ) : (
              <Card className="print-card">
                <CardHeader className="border-b border-border/70">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <CardTitle>
                        {subjectReport.subject.code} — {subjectReport.subject.name}
                      </CardTitle>
                      <CardDescription>
                        {subjectReport.subject.department} · {subjectReport.subject.className} ·{' '}
                        {subjectReport.subject.academicYear?.name} ·{' '}
                        {subjectReport.subject.semester?.name} · Faculty:{' '}
                        {subjectReport.subject.assignedStaff?.name || 'Unassigned'}
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="lavender">
                        Avg: {formatScore(subjectReport.summary.average)}/25
                      </Badge>
                      {String(subjectReport.subject?.subjectType || '').trim().toLowerCase() === 'lab' && (
                        <Badge variant="outline">
                          Practical Avg:{' '}
                          {subjectReport.summary.practicalAverage !== null &&
                          subjectReport.summary.practicalAverage !== undefined
                            ? `${formatScore(subjectReport.summary.practicalAverage)}/40`
                            : '—'}
                        </Badge>
                      )}
                      <Badge variant="success">
                        Pass: {subjectReport.summary.passRate}%
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-center">Rank</TableHead>
                        <TableHead>Register No</TableHead>
                        <TableHead>Student Name</TableHead>
                        <TableHead className="text-center">CIA 1</TableHead>
                        <TableHead className="text-center">CIA 2</TableHead>
                        <TableHead className="text-center">CIA 3</TableHead>
                        <TableHead className="text-center">CIA Avg</TableHead>
                        <TableHead className="text-center">A1</TableHead>
                        <TableHead className="text-center">A2</TableHead>
                        <TableHead className="text-center">Sem</TableHead>
                        <TableHead className="text-center">Model</TableHead>
                        <TableHead className="text-center">Total</TableHead>
                        <TableHead className="text-center">Final (/25)</TableHead>
                        <TableHead className="text-center">Practical (/40)</TableHead>
                        <TableHead className="text-center">Grade</TableHead>
                        <TableHead className="text-center">Result</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {subjectReport.rows.map((r) => (
                        <TableRow key={r.student._id}>
                          <TableCell className="text-center font-bold tabular-nums">
                            {r.rank}
                          </TableCell>
                          <TableCell className="font-mono text-xs font-bold text-erpblue-700">
                            {r.student.registerNumber}
                          </TableCell>
                          <TableCell className="font-semibold text-slate-900">
                            {r.student.name}
                          </TableCell>
                          <TableCell className="text-center tabular-nums text-xs">
                            {formatScore(r.components?.cia1)}
                          </TableCell>
                          <TableCell className="text-center tabular-nums text-xs">
                            {formatScore(r.components?.cia2)}
                          </TableCell>
                          <TableCell className="text-center tabular-nums text-xs">
                            {formatScore(r.components?.cia3)}
                          </TableCell>
                          <TableCell className="text-center tabular-nums text-xs font-bold">
                            {formatScore(r.calculated?.ciaAverage)}
                          </TableCell>
                          <TableCell className="text-center tabular-nums text-xs">
                            {formatScore(r.components?.assignment1)}
                          </TableCell>
                          <TableCell className="text-center tabular-nums text-xs">
                            {formatScore(r.components?.assignment2)}
                          </TableCell>
                          <TableCell className="text-center tabular-nums text-xs">
                            {formatScore(r.components?.seminar)}
                          </TableCell>
                          <TableCell className="text-center tabular-nums text-xs">
                            {formatScore(r.components?.modelExam)}
                          </TableCell>
                          <TableCell className="text-center tabular-nums text-xs font-semibold">
                            {formatScore(r.calculated?.rawTotal)}
                          </TableCell>
                          <TableCell className="text-center tabular-nums font-extrabold text-lavender-700">
                            {formatScore(r.calculated?.finalInternal)}
                          </TableCell>
                          <TableCell className="text-center tabular-nums font-bold text-erpblue-700">
                            {String(subjectReport.subject?.subjectType || '').trim().toLowerCase() === 'lab'
                              ? formatScore(r.practicalMarks)
                              : '—'}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant="outline">{r.calculated?.grade}</Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            <StatusBadge status={r.calculated?.resultStatus} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="class">
            {loading ? (
              <LoadingState rows={6} />
            ) : !classReport || classReport.rows.length === 0 ? (
              <EmptyState
                icon={Download}
                title="No consolidated class data"
                description="Choose a valid academic year, semester, department, and class."
              />
            ) : (
              <Card className="print-card">
                <CardHeader className="border-b border-border/70">
                  <CardTitle>
                    Consolidated Class Statement — {classReport.meta.className}
                  </CardTitle>
                  <CardDescription>
                    {classReport.meta.academicYear} · {classReport.meta.semester} ·{' '}
                    {classReport.meta.department}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-center">Rank</TableHead>
                        <TableHead>Register No</TableHead>
                        <TableHead>Student Name</TableHead>
                        {classReport.subjects.map((s) => {
                          const isLab = String(s.subjectType || '').trim().toLowerCase() === 'lab';
                          return (
                            <React.Fragment key={s._id}>
                              <TableHead className="text-center">
                                <div>{s.code}</div>
                                <div className="text-[10px] font-medium text-slate-400 normal-case">
                                  /25
                                </div>
                              </TableHead>
                              {isLab && (
                                <TableHead className="text-center text-erpblue-700">
                                  <div>{s.code}</div>
                                  <div className="text-[10px] font-medium text-erpblue-500 normal-case">
                                    Prac /40
                                  </div>
                                </TableHead>
                              )}
                            </React.Fragment>
                          );
                        })}
                        <TableHead className="text-center">Internal Total</TableHead>
                        <TableHead className="text-center">Internal Avg</TableHead>
                        {classReport.subjects.some(
                          (s) => String(s.subjectType || '').trim().toLowerCase() === 'lab'
                        ) && (
                          <>
                            <TableHead className="text-center text-erpblue-700">
                              Practical Total
                            </TableHead>
                            <TableHead className="text-center text-erpblue-700">
                              Practical Avg
                              <div className="text-[10px] font-medium text-erpblue-500 normal-case">
                                /40
                              </div>
                            </TableHead>
                          </>
                        )}
                        <TableHead className="text-center">Result</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {classReport.rows.map((r) => {
                        const hasPractical = classReport.subjects.some(
                          (s) => String(s.subjectType || '').trim().toLowerCase() === 'lab'
                        );
                        return (
                          <TableRow key={r.student._id}>
                            <TableCell className="text-center font-bold tabular-nums">
                              {r.rank}
                            </TableCell>
                            <TableCell className="font-mono text-xs font-bold text-erpblue-700">
                              {r.student.registerNumber}
                            </TableCell>
                            <TableCell className="font-semibold text-slate-900">
                              {r.student.name}
                            </TableCell>
                            {classReport.subjects.map((s) => {
                              const isLab =
                                String(s.subjectType || '').trim().toLowerCase() === 'lab';
                              return (
                                <React.Fragment key={s._id}>
                                  <TableCell className="text-center tabular-nums text-xs">
                                    {formatScore(r.subjectMarks?.[s._id])}
                                  </TableCell>
                                  {isLab && (
                                    <TableCell className="text-center tabular-nums text-xs font-bold text-erpblue-700">
                                      {formatScore(r.subjectPracticals?.[s._id])}
                                    </TableCell>
                                  )}
                                </React.Fragment>
                              );
                            })}
                            <TableCell className="text-center tabular-nums text-xs font-semibold">
                              {formatScore(r.totalMarks)}
                            </TableCell>
                            <TableCell className="text-center tabular-nums font-extrabold text-lavender-700">
                              {formatScore(r.averageMarks)}
                            </TableCell>
                            {hasPractical && (
                              <>
                                <TableCell className="text-center tabular-nums text-xs font-semibold text-erpblue-700">
                                  {r.totalPractical !== null && r.totalPractical !== undefined
                                    ? `${formatScore(r.totalPractical)}/${r.maxPossiblePractical}`
                                    : '—'}
                                </TableCell>
                                <TableCell className="text-center tabular-nums font-bold text-erpblue-700">
                                  {formatScore(r.averagePractical)}
                                </TableCell>
                              </>
                            )}
                            <TableCell className="text-center">
                              <StatusBadge status={r.resultStatus} />
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </AppShell>
  );
}

