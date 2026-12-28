import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  BookOpen,
  TrendingUp,
  Award,
  AlertTriangle,
  Search,
  FileBadge2,
  ClipboardEdit,
  RotateCcw,
  MessageSquareWarning,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  ReferenceLine,
  Legend,
} from 'recharts';
import { AppShell } from '@/components/layout/AppShell';
import { StatCard } from '@/components/shared/StatCard';
import { LoadingState } from '@/components/shared/LoadingState';
import { EmptyState } from '@/components/shared/EmptyState';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { useAcademic } from '@/context/AcademicContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { buildQuery, cn, formatScore } from '@/lib/utils';

const GRADE_COLORS = {
  O: '#5B21B6',   // Deep Purple
  'A+': '#7C3AED', // Vivid Violet
  A: '#6366F1',   // Soft Blue-Violet
  'B+': '#8B5CF6', // Medium Violet
  B: '#C4B5FD',   // Soft Lavender
  RA: '#EF4444',  // Soft Red
  Pending: '#CBD5E1',
};

export function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const { academicYears, semesters, currentYear, currentSemester } = useAcademic();
  const toast = useToast();

  const [filters, setFilters] = useState({
    academicYear: '',
    semester: '',
    department: 'all',
    className: 'all',
    subject: 'all',
  });
  const [search, setSearch] = useState('');
  const [meta, setMeta] = useState({ departments: [], classes: [] });
  const [subjectsList, setSubjectsList] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [pendingCorrections, setPendingCorrections] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/correction-requests?status=pending')
      .then((res) => setPendingCorrections(res.data?.counts?.pending || 0))
      .catch(() => {});
  }, []);

  // Initialize default active academic year & semester
  useEffect(() => {
    if (currentYear && !filters.academicYear) {
      setFilters((prev) => ({
        ...prev,
        academicYear: currentYear._id,
        semester: currentSemester?._id || 'all',
      }));
    }
  }, [currentYear, currentSemester, filters.academicYear]);

  const availableSemesters = useMemo(() => {
    if (!filters.academicYear || filters.academicYear === 'all') return semesters;
    return semesters.filter(
      (s) => (s.academicYear?._id || s.academicYear) === filters.academicYear
    );
  }, [semesters, filters.academicYear]);

  useEffect(() => {
    if (!filters.academicYear) return;
    const qs = buildQuery({
      academicYear: filters.academicYear,
      semester: filters.semester,
    });
    Promise.all([
      api.get(`/students/meta/filters${qs}`),
      api.get(`/subjects${qs}`),
    ])
      .then(([metaRes, subRes]) => {
        setMeta(metaRes.data || { departments: [], classes: [] });
        setSubjectsList(subRes.data || []);
      })
      .catch(() => {});
  }, [filters.academicYear, filters.semester]);

  const loadAnalytics = useCallback(async () => {
    if (!filters.academicYear) return;
    setLoading(true);
    try {
      const qs = buildQuery({ ...filters, search });
      const res = await api.get(`/analytics/dashboard${qs}`);
      setAnalytics(res.data);
    } catch (err) {
      toast.error('Failed to load dashboard analytics', err.message);
    } finally {
      setLoading(false);
    }
  }, [filters, search, toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadAnalytics();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadAnalytics]);

  const resetFilters = () => {
    setFilters({
      academicYear: currentYear?._id || 'all',
      semester: currentSemester?._id || 'all',
      department: 'all',
      className: 'all',
      subject: 'all',
    });
    setSearch('');
  };

  const kpis = analytics?.kpis;
  const finalMax = kpis?.finalMax || 25;

  return (
    <AppShell
      title="Academic Dashboard"
      subtitle={`Welcome, ${user?.name} · ${isAdmin ? 'Institution-wide overview' : 'Assigned subjects performance overview'}`}
    >
      <div className="space-y-6">
        {/* Pending Mark Correction Requests Notification Banner */}
        {pendingCorrections > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-5 py-3.5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                <MessageSquareWarning className="h-4 w-4" />
              </div>
              <div className="text-xs">
                <p className="font-bold text-amber-950">
                  {pendingCorrections} pending mark correction request
                  {pendingCorrections === 1 ? '' : 's'}
                </p>
                <p className="text-amber-800">
                  {isAdmin
                    ? 'Students have raised correction requests awaiting staff/admin review.'
                    : 'Students have raised correction requests for your assigned subjects.'}
                </p>
              </div>
            </div>
            <Button asChild size="sm" variant="outline" className="border-amber-300 bg-white text-amber-900 hover:bg-amber-100">
              <Link to="/correction-requests">Review Requests</Link>
            </Button>
          </div>
        )}

        {/* Filter Bar */}
        <Card className="bg-white/90">
          <CardContent className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Academic Year
                </label>
                <Select
                  value={filters.academicYear || 'all'}
                  onValueChange={(val) =>
                    setFilters((p) => ({
                      ...p,
                      academicYear: val,
                      semester: 'all',
                      subject: 'all',
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Academic Year" />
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

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Semester
                </label>
                <Select
                  value={filters.semester || 'all'}
                  onValueChange={(val) =>
                    setFilters((p) => ({ ...p, semester: val, subject: 'all' }))
                  }
                >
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

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Department
                </label>
                <Select
                  value={filters.department}
                  onValueChange={(val) =>
                    setFilters((p) => ({ ...p, department: val, subject: 'all' }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All Depts" />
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
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Class
                </label>
                <Select
                  value={filters.className}
                  onValueChange={(val) =>
                    setFilters((p) => ({ ...p, className: val, subject: 'all' }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All Classes" />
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

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Subject
                </label>
                <Select
                  value={filters.subject}
                  onValueChange={(val) => setFilters((p) => ({ ...p, subject: val }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All Subjects" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Subjects</SelectItem>
                    {subjectsList.map((s) => (
                      <SelectItem key={s._id} value={s._id}>
                        {s.code} — {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button variant="outline" onClick={resetFilters} className="w-full">
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
            </div>
          </CardContent>
        </Card>

        {loading && !analytics ? (
          <LoadingState showCards rows={6} />
        ) : (
          <>
            {/* 5 Primary KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <StatCard
                title="Total Students"
                value={kpis?.totalStudents ?? 0}
                subtitle={`${kpis?.totalMarkRecords ?? 0} mark records`}
                icon={Users}
                tone="purple"
              />
              <StatCard
                title="Total Subjects"
                value={kpis?.totalSubjects ?? 0}
                subtitle={`${kpis?.submittedCount ?? 0} submitted entries`}
                icon={BookOpen}
                tone="lavender"
              />
              <StatCard
                title="Average Internal"
                value={`${formatScore(kpis?.averageMarks ?? 0, 2)}`}
                subtitle={`Out of ${finalMax} · Pass rate ${kpis?.passRate ?? 0}%`}
                icon={TrendingUp}
                tone="violet"
              />
              <StatCard
                title="Highest Marks"
                value={formatScore(kpis?.highestMarks ?? 0, 2)}
                subtitle={
                  kpis?.highestStudent
                    ? `${kpis.highestStudent.registerNumber} · ${kpis.highestStudent.subjectCode}`
                    : 'No marks yet'
                }
                icon={Award}
                tone="emerald"
              />
              <StatCard
                title="Lowest Marks"
                value={formatScore(kpis?.lowestMarks ?? 0, 2)}
                subtitle={
                  kpis?.lowestStudent
                    ? `${kpis.lowestStudent.registerNumber} · ${kpis.lowestStudent.subjectCode}`
                    : 'No marks yet'
                }
                icon={AlertTriangle}
                tone="rose"
              />
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              <Card className="xl:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle>Subject-wise Performance</CardTitle>
                    <CardDescription>
                      Average, highest, and lowest internal marks (out of {finalMax})
                    </CardDescription>
                  </div>
                  <Badge variant="lavender">Out of {finalMax}</Badge>
                </CardHeader>
                <CardContent className="h-[300px]">
                  {analytics?.subjectPerformance?.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.subjectPerformance}
                        margin={{ top: 10, right: 16, left: -10, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E9E2FA" vertical={false} />
                        <XAxis
                          dataKey="code"
                          tick={{ fontSize: 12, fill: '#474463' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          domain={[0, finalMax]}
                          tick={{ fontSize: 11, fill: '#6E6B8A' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '12px',
                            border: '1px solid #E2D8FD',
                            boxShadow: '0 8px 24px rgba(91,33,182,0.12)',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <ReferenceLine
                          y={finalMax / 2}
                          stroke="#E11D48"
                          strokeDasharray="4 4"
                          label={{ value: 'Pass', position: 'insideTopRight', fontSize: 10, fill: '#E11D48' }}
                        />
                        <Bar dataKey="average" name="Average" fill="#5B21B6" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="highest" name="Highest" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="lowest" name="Lowest" fill="#C4B5FD" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState
                      title="No subject data"
                      description="Assign subjects and enter marks to compare subject-wise performance."
                    />
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Grade Distribution</CardTitle>
                  <CardDescription>Share of internal marks by grade band</CardDescription>
                </CardHeader>
                <CardContent className="h-[300px]">
                  {analytics?.gradeBreakdown?.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics.gradeBreakdown}
                          dataKey="count"
                          nameKey="grade"
                          cx="50%"
                          cy="46%"
                          innerRadius={58}
                          outerRadius={88}
                          paddingAngle={3}
                        >
                          {analytics.gradeBreakdown.map((entry) => (
                            <Cell
                              key={entry.grade}
                              fill={GRADE_COLORS[entry.grade] || '#94A3B8'}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            borderRadius: '12px',
                            border: '1px solid #E0D6FE',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState
                      title="No grades yet"
                      description="Grades appear once marks are entered."
                    />
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Second Charts Row: Class Performance & Score Distribution */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Class Performance</CardTitle>
                  <CardDescription>Average internal score compared across classes</CardDescription>
                </CardHeader>
                <CardContent className="h-[250px]">
                  {analytics?.classPerformance?.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.classPerformance}
                        layout="vertical"
                        margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" horizontal={false} />
                        <XAxis type="number" domain={[0, finalMax]} tick={{ fontSize: 11 }} />
                        <YAxis
                          type="category"
                          dataKey="className"
                          width={110}
                          tick={{ fontSize: 11, fill: '#334155' }}
                        />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '12px',
                            border: '1px solid #E0D6FE',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="average" name="Class Avg" fill="#6D28D9" radius={[0, 6, 6, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState title="No class data" description="No marks available for the selected filters." />
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Score Distribution</CardTitle>
                  <CardDescription>Number of mark entries per internal mark range</CardDescription>
                </CardHeader>
                <CardContent className="h-[250px]">
                  {analytics?.distribution?.some((d) => d.count > 0) ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.distribution}
                        margin={{ top: 5, right: 16, left: -12, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '12px',
                            border: '1px solid #E0D6FE',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="count" name="Students" fill="#6366F1" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState title="No distribution yet" description="Enter student marks to see score bands." />
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Ranked Student Marks Table */}
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle>Student-wise Marks & Ranking</CardTitle>
                  <CardDescription>
                    Ranked automatically by {filters.subject !== 'all' ? 'selected subject internal mark' : 'average internal mark across subjects'}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search name or reg no..."
                      className="h-9 pl-8 w-56 text-xs"
                    />
                  </div>
                  <Button asChild size="sm">
                    <Link to="/marks-entry">
                      <ClipboardEdit className="h-3.5 w-3.5" />
                      Enter Marks
                    </Link>
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {analytics?.rankedStudents?.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-16 text-center">Rank</TableHead>
                        <TableHead>Register No</TableHead>
                        <TableHead>Student Name</TableHead>
                        <TableHead>Class</TableHead>
                        <TableHead>Scope</TableHead>
                        <TableHead className="text-right">CIA Avg</TableHead>
                        <TableHead className="text-right">Assign+Sem</TableHead>
                        <TableHead className="text-right">Model</TableHead>
                        <TableHead className="text-right">Final (/{finalMax})</TableHead>
                        <TableHead className="text-center">Grade</TableHead>
                        <TableHead className="text-center">Result</TableHead>
                        <TableHead className="text-right">Marksheet</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {analytics.rankedStudents.map((row) => (
                        <TableRow key={`${row.studentId}-${row.subjectCode}`}>
                          <TableCell className="text-center">
                            <span
                              className={cn(
                                'inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold tabular-nums',
                                row.rank === 1 && 'bg-amber-100 text-amber-800',
                                row.rank === 2 && 'bg-slate-200 text-slate-700',
                                row.rank === 3 && 'bg-orange-100 text-orange-800',
                                row.rank > 3 && 'text-slate-500'
                              )}
                            >
                              {row.rank}
                            </span>
                          </TableCell>
                          <TableCell className="font-mono text-xs font-bold text-erpblue-700">
                            {row.registerNumber}
                          </TableCell>
                          <TableCell className="font-semibold text-slate-900">
                            {row.name}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600">
                            {row.className}
                          </TableCell>
                          <TableCell>
                            <Badge variant="lavender">{row.subjectCode}</Badge>
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-xs">
                            {formatScore(row.ciaAverage)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-xs">
                            {formatScore(row.otherMarks)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-xs">
                            {formatScore(row.modelExam)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums font-extrabold text-lavender-700">
                            {formatScore(row.finalInternal)}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant="outline">{row.grade}</Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            <StatusBadge status={row.resultStatus} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Button asChild variant="ghost" size="sm">
                              <Link to={`/marksheet/${encodeURIComponent(row.registerNumber)}`}>
                                <FileBadge2 className="h-3.5 w-3.5" />
                                View
                              </Link>
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="p-6">
                    <EmptyState
                      title="No matching student records"
                      description="Try changing your academic year, semester, or search query."
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}

