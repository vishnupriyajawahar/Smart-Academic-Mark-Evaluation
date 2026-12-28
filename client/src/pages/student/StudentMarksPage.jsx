import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  AlertTriangle,
  Clock,
  BookOpen,
  FileBadge2,
  CheckCircle2,
  MessageSquarePlus,
} from 'lucide-react';
import { StudentShell } from '@/components/layout/StudentShell';
import { RaiseCorrectionRequestModal } from '@/components/student/RaiseCorrectionRequestModal';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { LoadingState } from '@/components/shared/LoadingState';
import { EmptyState } from '@/components/shared/EmptyState';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { CalculationBreakdown } from '@/components/shared/CalculationBreakdown';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { buildQuery, formatScore } from '@/lib/utils';

export function StudentMarksPage() {
  const [searchParams] = useSearchParams();
  const toast = useToast();

  const [enrollments, setEnrollments] = useState([]);
  const [yearId, setYearId] = useState(searchParams.get('academicYear') || '');
  const [semesterId, setSemesterId] = useState(searchParams.get('semester') || '');
  const [marksData, setMarksData] = useState(null);
  const [loading, setLoading] = useState(true);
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
    const qs = buildQuery({ academicYear: yearId, semester: semesterId });
    api
      .get(`/student-portal/marks${qs}`)
      .then((res) => setMarksData(res.data))
      .catch((err) => {
        setMarksData(null);
        toast.error('Could not load marks', err.message);
      })
      .finally(() => setLoading(false));
  }, [yearId, semesterId, toast]);

  const rules = marksData?.rules;
  const dp = rules?.decimalPlaces ?? 2;
  const finalMax = rules?.finalMax ?? 25;

  return (
    <StudentShell
      title="My Internal Marks"
      subtitle="Subject-wise marks and detailed Best-2 CIA calculation breakdown (published results only)"
    >
      <div className="space-y-6">
        {/* Academic Year & Semester Filter */}
        <Card>
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-lg">
              <div className="space-y-1">
                <Label>Academic Year</Label>
                <Select
                  value={yearId}
                  onValueChange={(val) => {
                    setYearId(val);
                    const firstSem = enrollments.find((e) => e.academicYear?._id === val)?.semester?._id || '';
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

            {marksData?.summary?.publishedCount > 0 && (
              <Button asChild size="sm">
                <Link
                  to={`/student/marksheet?academicYear=${yearId}&semester=${semesterId}`}
                >
                  <FileBadge2 className="h-3.5 w-3.5" />
                  Open Marksheet & PDF
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>

        {loading ? (
          <LoadingState rows={6} />
        ) : !marksData || marksData.subjects.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No subjects found"
            description="No active subjects were found for the selected academic year and semester."
          />
        ) : (
          <div className="space-y-5">
            {/* Summary Strip */}
            <div className="flex items-center gap-3 flex-wrap">
              <Badge variant="success" className="py-1 px-3">
                <CheckCircle2 className="h-3 w-3" />
                {marksData.summary.publishedCount} Published
              </Badge>
              {marksData.summary.temporarilyUnavailableCount > 0 && (
                <Badge variant="warning" className="py-1 px-3">
                  <AlertTriangle className="h-3 w-3" />
                  {marksData.summary.temporarilyUnavailableCount} Temporarily Unavailable
                </Badge>
              )}
              {marksData.summary.unpublishedCount > 0 && (
                <Badge variant="muted" className="py-1 px-3">
                  <Clock className="h-3 w-3" />
                  {marksData.summary.unpublishedCount} Not Published
                </Badge>
              )}
              {marksData.summary.publishedCount > 0 && (
                <div className="flex items-center gap-2 flex-wrap ml-auto">
                  <Badge variant="lavender" className="py-1 px-3">
                    Internal Avg: {formatScore(marksData.summary.averageInternal, dp)} / {finalMax}
                  </Badge>
                  {marksData.summary.practicalEvaluatedCount > 0 && (
                    <Badge variant="outline" className="py-1 px-3">
                      Practical Avg: {formatScore(marksData.summary.averagePractical, dp)} / 40
                    </Badge>
                  )}
                </div>
              )}
            </div>

            {/* Subject Cards */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {marksData.subjects.map((row) => (
                <Card key={row.subject._id} className="overflow-hidden">
                  <CardHeader className="border-b border-lavender-100 pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="lavender" className="font-mono">
                            {row.subject.code}
                          </Badge>
                          <Badge variant="outline">
                            {String(row.subject.subjectType || '').trim().toLowerCase() === 'lab'
                              ? 'Theory + Practical'
                              : 'Elective (Theory Only)'}{' '}
                            · {row.subject.credits} Credits
                          </Badge>
                        </div>
                        <CardTitle className="mt-2">{row.subject.name}</CardTitle>
                        <CardDescription>
                          Faculty: {row.subject.assignedStaff?.name || 'Assigned Faculty'}
                        </CardDescription>
                      </div>
                      {row.availability === 'published' ? (
                        String(row.subject?.subjectType || '').trim().toLowerCase() === 'lab' &&
                        !row.calculated?.isComplete ? (
                          <Badge variant="default">Practical</Badge>
                        ) : (
                          <StatusBadge status={row.calculated?.resultStatus} />
                        )
                      ) : row.availability === 'temporarily_unavailable' ? (
                        <Badge variant="warning">Temporarily Unavailable</Badge>
                      ) : (
                        <Badge variant="muted">Pending</Badge>
                      )}
                    </div>
                  </CardHeader>

                  <CardContent className="p-5">
                    {row.availability === 'published' ? (
                      <div className="space-y-4">
                        {!(
                          String(row.subject?.subjectType || '').trim().toLowerCase() === 'lab' &&
                          !row.calculated?.isComplete
                        ) && (
                          <CalculationBreakdown
                            components={row.components}
                            calculated={row.calculated}
                            rules={rules}
                            compact
                          />
                        )}
                        {String(row.subject?.subjectType || '').trim().toLowerCase() === 'lab' && (
                          <div className="flex items-center justify-between rounded-xl border border-erpblue-200 bg-erpblue-50/70 px-4 py-3">
                            <div>
                              <p className="text-xs font-bold text-erpblue-900">
                                Practical Marks (Separate)
                              </p>
                              <p className="text-[11px] text-erpblue-700/90">
                                Displayed separately — not added to Final Internal (/{finalMax})
                              </p>
                            </div>
                            <p className="text-lg font-extrabold text-erpblue-800 tabular-nums">
                              {formatScore(row.practicalMarks, dp)}
                              <span className="text-xs font-semibold text-erpblue-600"> / 40</span>
                            </p>
                          </div>
                        )}
                        <div className="flex justify-end pt-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setRequestSubjectRow(row)}
                          >
                            <MessageSquarePlus className="h-3.5 w-3.5" />
                            Raise a Correction Request
                          </Button>
                        </div>
                      </div>
                    ) : row.availability === 'temporarily_unavailable' ? (
                      <div className="flex flex-col items-center justify-center rounded-xl border border-amber-200 bg-amber-50/75 px-5 py-8 text-center">
                        <AlertTriangle className="h-8 w-8 text-amber-600 mb-2" />
                        <p className="text-sm font-bold text-amber-900">
                          Results Temporarily Unavailable
                        </p>
                        <p className="text-xs text-amber-800/90 mt-1 max-w-sm">
                          This subject’s internal marks have been unlocked for verification and
                          correction. Updated marks will appear here once re-submitted and
                          published.
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-lavender-200 bg-lavender-50/50 px-5 py-8 text-center">
                        <Clock className="h-8 w-8 text-lavender-600 mb-2" />
                        <p className="text-sm font-bold text-navy-900">
                          Results Not Published Yet
                        </p>
                        <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                          Internal assessment marks for this subject have not been officially
                          submitted and published yet.
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>

      <RaiseCorrectionRequestModal
        open={Boolean(requestSubjectRow)}
        onOpenChange={(o) => !o && setRequestSubjectRow(null)}
        subjectResult={requestSubjectRow}
        academicYearId={yearId}
        academicYearName={marksData?.student?.academicYear?.name}
        semesterId={semesterId}
        semesterName={marksData?.student?.semester?.name}
        rules={rules}
      />
    </StudentShell>
  );
}

