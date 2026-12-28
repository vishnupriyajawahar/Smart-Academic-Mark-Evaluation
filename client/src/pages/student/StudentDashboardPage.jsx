import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  BookOpen,
  TrendingUp,
  CheckCircle2,
  Clock,
  ClipboardList,
  FileBadge2,
  ArrowRight,
  Building2,
  Calendar,
  MessageSquareWarning,
  Bell,
} from 'lucide-react';
import { StudentShell } from '@/components/layout/StudentShell';
import { StatCard } from '@/components/shared/StatCard';
import { LoadingState } from '@/components/shared/LoadingState';
import { EmptyState } from '@/components/shared/EmptyState';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { formatScore } from '@/lib/utils';

export function StudentDashboardPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [requestCounts, setRequestCounts] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get('/student-portal/consolidated'),
      api.get('/correction-requests/student/mine').catch(() => ({ data: { counts: null } })),
    ])
      .then(([consRes, reqRes]) => {
        setData(consRes.data);
        setRequestCounts(reqRes.data?.counts || null);
      })
      .catch((err) => toast.error('Failed to load student dashboard', err.message))
      .finally(() => setLoading(false));
  }, [toast]);

  const student = data?.student;
  const semesters = data?.semesters || [];
  const currentSemData = semesters[0];
  const dp = data?.rules?.decimalPlaces ?? 2;
  const finalMax = data?.rules?.finalMax ?? 25;

  return (
    <StudentShell
      title="Student Dashboard"
      subtitle="Your official internal assessment overview"
    >
      {loading ? (
        <LoadingState showCards rows={4} />
      ) : !student ? (
        <EmptyState
          title="No enrollment found"
          description="Contact your college administrator to verify your register number enrollment."
        />
      ) : (
        <div className="space-y-6">
          {/* Update Notification Banner when Staff/Admin updated a Correction Request */}
          {requestCounts?.unreadUpdatesCount > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-lavender-300 bg-lavender-50 px-5 py-3.5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-lavender-700 text-white">
                  <Bell className="h-4 w-4" />
                </div>
                <div className="text-xs">
                  <p className="font-bold text-navy-900">
                    {requestCounts.unreadUpdatesCount} correction request update
                    {requestCounts.unreadUpdatesCount === 1 ? '' : 's'} available
                  </p>
                  <p className="text-muted-foreground">
                    Your faculty member has reviewed or updated your mark correction request.
                  </p>
                </div>
              </div>
              <Button asChild size="sm">
                <Link to="/student/requests">
                  <MessageSquareWarning className="h-3.5 w-3.5" />
                  View Updates
                </Link>
              </Button>
            </div>
          )}

          {/* Student Profile Banner */}
          <Card className="overflow-hidden border-lavender-200/80">
            <div className="bg-gradient-to-r from-[#4C1D95] via-[#6D28D9] to-[#8B5CF6] px-6 py-6 text-white">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/18 border border-white/30">
                    <GraduationCap className="h-8 w-8 text-white" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-violet-100">
                      {data?.college?.name}
                    </p>
                    <h2 className="text-2xl font-extrabold tracking-tight mt-0.5">
                      {student.name}
                    </h2>
                    <p className="font-mono text-sm font-semibold text-violet-100 mt-0.5">
                      {student.registerNumber}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button asChild variant="secondary" size="sm" className="bg-white text-lavender-900 hover:bg-lavender-50 border-white">
                    <Link to="/student/marks">
                      <ClipboardList className="h-3.5 w-3.5" />
                      View My Marks
                    </Link>
                  </Button>
                  <Button asChild size="sm" className="bg-white/18 hover:bg-white/28 text-white border border-white/30 shadow-none">
                    <Link to="/student/marksheet">
                      <FileBadge2 className="h-3.5 w-3.5" />
                      Marksheet & PDF
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
            <CardContent className="p-5 grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <Building2 className="h-3 w-3 text-lavender-600" />
                  Department
                </p>
                <p className="text-sm font-bold text-navy-900 mt-1">{student.department}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Class / Section
                </p>
                <p className="text-sm font-bold text-navy-900 mt-1">{student.className}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-lavender-600" />
                  Academic Year
                </p>
                <p className="text-sm font-bold text-navy-900 mt-1">
                  {student.academicYear?.name || '—'}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Current Semester
                </p>
                <p className="text-sm font-bold text-lavender-800 mt-1">
                  {student.semester?.name || '—'}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Current Semester KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Total Subjects"
              value={currentSemData?.summary?.totalSubjects ?? 0}
              subtitle={`${student.semester?.name || 'Current term'}`}
              icon={BookOpen}
              tone="purple"
            />
            <StatCard
              title="Published Results"
              value={`${currentSemData?.summary?.publishedCount ?? 0} / ${currentSemData?.summary?.totalSubjects ?? 0}`}
              subtitle="Officially published subjects"
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatCard
              title="Published Average"
              value={
                currentSemData?.summary?.publishedCount > 0
                  ? `${formatScore(currentSemData.summary.averageInternal, dp)}`
                  : '—'
              }
              subtitle={`Out of ${finalMax} (published only)`}
              icon={TrendingUp}
              tone="violet"
            />
            <StatCard
              title="Pending / Unavailable"
              value={
                (currentSemData?.summary?.temporarilyUnavailableCount ?? 0) +
                (currentSemData?.summary?.unpublishedCount ?? 0)
              }
              subtitle="Hidden until officially published"
              icon={Clock}
              tone="amber"
            />
          </div>

          {/* Semester-wise Consolidated Overview */}
          <Card>
            <CardHeader>
              <CardTitle>Semester-wise Overview</CardTitle>
              <CardDescription>
                Only officially submitted and published results are included in totals and averages.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Academic Year</TableHead>
                    <TableHead>Semester</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead className="text-center">Published</TableHead>
                    <TableHead className="text-center">Pending / Unavailable</TableHead>
                    <TableHead className="text-right">Average (/{finalMax})</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {semesters.map((sem) => (
                    <TableRow key={sem.enrollmentId}>
                      <TableCell className="font-semibold text-navy-900">
                        {sem.academicYear?.name}
                      </TableCell>
                      <TableCell>
                        <Badge variant="lavender">{sem.semester?.name}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {sem.className}
                      </TableCell>
                      <TableCell className="text-center tabular-nums text-xs font-bold text-emerald-700">
                        {sem.summary.publishedCount} / {sem.summary.totalSubjects}
                      </TableCell>
                      <TableCell className="text-center tabular-nums text-xs">
                        {sem.summary.temporarilyUnavailableCount > 0 ? (
                          <Badge variant="warning">
                            {sem.summary.temporarilyUnavailableCount} Temp. Unavailable
                          </Badge>
                        ) : sem.summary.unpublishedCount > 0 ? (
                          <Badge variant="muted">
                            {sem.summary.unpublishedCount} Not Published
                          </Badge>
                        ) : (
                          <Badge variant="success">All Published</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums font-extrabold text-lavender-800">
                        {sem.summary.publishedCount > 0
                          ? formatScore(sem.summary.averageInternal, dp)
                          : '—'}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="ghost" size="sm">
                          <Link
                            to={`/student/marks?academicYear=${sem.academicYear?._id}&semester=${sem.semester?._id}`}
                          >
                            View
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}
    </StudentShell>
  );
}

