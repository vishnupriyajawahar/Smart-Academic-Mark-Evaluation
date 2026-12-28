import { Student } from '../models/Student.js';
import { Subject } from '../models/Subject.js';
import { MarkEntry } from '../models/MarkEntry.js';
import { Settings } from '../models/Settings.js';
import { asyncHandler } from '../utils/errors.js';
import { assertObjectId } from '../utils/validators.js';
import { DEFAULT_ASSESSMENT_RULES } from '../utils/marksCalculator.js';

export const getDashboardAnalytics = asyncHandler(async (req, res) => {
  const { academicYear, semester, department, className, subject, search = '' } = req.query;

  const settings = await Settings.findOne({ key: 'default' }).lean();
  const rules = settings?.assessmentRules || DEFAULT_ASSESSMENT_RULES;
  const finalMax = rules.finalMax || 25;

  // Build subject scope filter
  const subjectFilter = {};
  if (academicYear && academicYear !== 'all') {
    assertObjectId(academicYear, 'academic year ID');
    subjectFilter.academicYear = academicYear;
  }
  if (semester && semester !== 'all') {
    assertObjectId(semester, 'semester ID');
    subjectFilter.semester = semester;
  }
  if (department && department !== 'all') subjectFilter.department = department;
  if (className && className !== 'all') subjectFilter.className = className;
  if (subject && subject !== 'all') {
    assertObjectId(subject, 'subject ID');
    subjectFilter._id = subject;
  }
  if (req.user.role === 'staff') {
    subjectFilter.assignedStaff = req.user._id;
  }

  const subjects = await Subject.find(subjectFilter)
    .populate('academicYear', 'name')
    .populate('semester', 'name number')
    .populate('assignedStaff', 'name')
    .sort({ code: 1 })
    .lean();

  const subjectIds = subjects.map((s) => s._id);

  // Build student scope filter
  const studentFilter = { status: 'active' };
  if (academicYear && academicYear !== 'all') studentFilter.academicYear = academicYear;
  if (semester && semester !== 'all') studentFilter.semester = semester;
  if (department && department !== 'all') studentFilter.department = department;
  if (className && className !== 'all') studentFilter.className = className;

  if (req.user.role === 'staff' || (subject && subject !== 'all')) {
    if (subjects.length === 0) {
      return res.json({
        success: true,
        data: {
          kpis: {
            totalStudents: 0,
            totalSubjects: 0,
            averageMarks: 0,
            highestMarks: 0,
            highestStudent: null,
            lowestMarks: 0,
            lowestStudent: null,
            passRate: 0,
            submittedCount: 0,
            totalMarkRecords: 0,
            finalMax,
          },
          subjectPerformance: [],
          classPerformance: [],
          distribution: [],
          gradeBreakdown: [],
          rankedStudents: [],
          rules,
        },
      });
    }
    const classScopes = subjects.map((s) => ({
      academicYear: s.academicYear?._id || s.academicYear,
      semester: s.semester?._id || s.semester,
      department: s.department,
      className: s.className,
    }));
    studentFilter.$or = classScopes;
  }

  const students = await Student.find(studentFilter).sort({ registerNumber: 1 }).lean();
  const studentIds = students.map((s) => s._id);

  const marks = await MarkEntry.find({
    subject: { $in: subjectIds },
    student: { $in: studentIds },
  })
    .populate('student', 'registerNumber name department className')
    .populate('subject', 'code name className department')
    .lean();

  // KPI calculations across valid mark entries
  const finals = marks.map((m) => m.calculated?.finalInternal ?? 0);
  const averageMarks = finals.length
    ? finals.reduce((acc, v) => acc + v, 0) / finals.length
    : 0;

  let highestEntry = null;
  let lowestEntry = null;
  for (const m of marks) {
    const val = m.calculated?.finalInternal ?? 0;
    if (!highestEntry || val > (highestEntry.calculated?.finalInternal ?? -1)) {
      highestEntry = m;
    }
    if (!lowestEntry || val < (lowestEntry.calculated?.finalInternal ?? Infinity)) {
      lowestEntry = m;
    }
  }

  const evaluatedMarks = marks.filter(
    (m) => m.calculated?.resultStatus === 'Pass' || m.calculated?.resultStatus === 'At Risk'
  );
  const passCount = evaluatedMarks.filter((m) => m.calculated?.resultStatus === 'Pass').length;
  const passRate = evaluatedMarks.length ? (passCount / evaluatedMarks.length) * 100 : 0;
  const submittedCount = marks.filter((m) =>
    ['submitted', 'locked'].includes(m.status)
  ).length;

  // Subject-wise performance
  const marksBySubject = new Map();
  for (const m of marks) {
    const sid = m.subject._id.toString();
    if (!marksBySubject.has(sid)) marksBySubject.set(sid, []);
    marksBySubject.get(sid).push(m);
  }

  const subjectPerformance = subjects.map((s) => {
    const list = marksBySubject.get(s._id.toString()) || [];
    const vals = list.map((x) => x.calculated?.finalInternal ?? 0);
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    const passed = list.filter((x) => x.calculated?.resultStatus === 'Pass').length;
    return {
      subjectId: s._id,
      code: s.code,
      name: s.name,
      className: s.className,
      department: s.department,
      staffName: s.assignedStaff?.name || 'Unassigned',
      count: list.length,
      average: Number(avg.toFixed(2)),
      highest: vals.length ? Number(Math.max(...vals).toFixed(2)) : 0,
      lowest: vals.length ? Number(Math.min(...vals).toFixed(2)) : 0,
      passRate: list.length ? Number(((passed / list.length) * 100).toFixed(1)) : 0,
      submittedCount: list.filter((x) => ['submitted', 'locked'].includes(x.status)).length,
    };
  });

  // Class-wise performance
  const marksByClass = new Map();
  for (const m of marks) {
    const cls = m.student?.className || m.subject?.className || 'Unknown';
    if (!marksByClass.has(cls)) marksByClass.set(cls, []);
    marksByClass.get(cls).push(m.calculated?.finalInternal ?? 0);
  }
  const classPerformance = [...marksByClass.entries()]
    .map(([cls, vals]) => ({
      className: cls,
      average: Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2)),
      highest: Number(Math.max(...vals).toFixed(2)),
      lowest: Number(Math.min(...vals).toFixed(2)),
      entries: vals.length,
    }))
    .sort((a, b) => b.average - a.average);

  // Marks Distribution buckets (scaled to finalMax = 25)
  const buckets = [
    { label: '0–9.9', min: 0, max: 10, count: 0 },
    { label: '10–12.4', min: 10, max: 12.5, count: 0 },
    { label: '12.5–14.9', min: 12.5, max: 15, count: 0 },
    { label: '15–17.9', min: 15, max: 18, count: 0 },
    { label: '18–20.9', min: 18, max: 21, count: 0 },
    { label: '21–25', min: 21, max: 100, count: 0 },
  ];
  for (const val of finals) {
    const b = buckets.find((x) => val >= x.min && val < x.max) || buckets[buckets.length - 1];
    b.count += 1;
  }

  // Grade breakdown
  const gradeCounts = { O: 0, 'A+': 0, A: 0, 'B+': 0, B: 0, RA: 0, Pending: 0 };
  for (const m of marks) {
    const g = m.calculated?.grade || 'Pending';
    gradeCounts[g] = (gradeCounts[g] || 0) + 1;
  }
  const gradeBreakdown = Object.entries(gradeCounts)
    .filter(([, count]) => count > 0)
    .map(([grade, count]) => ({ grade, count }));

  // Student-wise ranked table
  let rankedStudents = [];
  if (subject && subject !== 'all') {
    rankedStudents = marks
      .map((m) => ({
        studentId: m.student._id,
        registerNumber: m.student.registerNumber,
        name: m.student.name,
        department: m.student.department,
        className: m.student.className,
        subjectCode: m.subject.code,
        subjectName: m.subject.name,
        ciaAverage: m.calculated?.ciaAverage ?? 0,
        otherMarks:
          (m.calculated?.assignmentTotal ?? 0) + (m.calculated?.seminarMarks ?? 0),
        modelExam: m.calculated?.modelMarks ?? 0,
        finalInternal: m.calculated?.finalInternal ?? 0,
        grade: m.calculated?.grade || 'Pending',
        resultStatus: m.calculated?.resultStatus || 'Pending',
        status: m.status,
        subjectCount: 1,
      }))
      .sort((a, b) => b.finalInternal - a.finalInternal);
  } else {
    const aggMap = new Map();
    for (const m of marks) {
      const sid = m.student._id.toString();
      if (!aggMap.has(sid)) {
        aggMap.set(sid, {
          studentId: m.student._id,
          registerNumber: m.student.registerNumber,
          name: m.student.name,
          department: m.student.department,
          className: m.student.className,
          sumCia: 0,
          sumOther: 0,
          sumModel: 0,
          sumFinal: 0,
          count: 0,
          submittedCount: 0,
        });
      }
      const row = aggMap.get(sid);
      row.sumCia += m.calculated?.ciaAverage ?? 0;
      row.sumOther +=
        (m.calculated?.assignmentTotal ?? 0) + (m.calculated?.seminarMarks ?? 0);
      row.sumModel += m.calculated?.modelMarks ?? 0;
      row.sumFinal += m.calculated?.finalInternal ?? 0;
      row.count += 1;
      if (['submitted', 'locked'].includes(m.status)) row.submittedCount += 1;
    }

    rankedStudents = [...aggMap.values()]
      .map((r) => {
        const avg = r.sumFinal / r.count;
        const pct = (avg / finalMax) * 100;
        let grade = 'RA';
        if (pct >= 90) grade = 'O';
        else if (pct >= 80) grade = 'A+';
        else if (pct >= 70) grade = 'A';
        else if (pct >= 60) grade = 'B+';
        else if (pct >= 50) grade = 'B';
        return {
          studentId: r.studentId,
          registerNumber: r.registerNumber,
          name: r.name,
          department: r.department,
          className: r.className,
          subjectCode: `${r.count} subject${r.count === 1 ? '' : 's'}`,
          ciaAverage: Number((r.sumCia / r.count).toFixed(2)),
          otherMarks: Number((r.sumOther / r.count).toFixed(2)),
          modelExam: Number((r.sumModel / r.count).toFixed(2)),
          finalInternal: Number(avg.toFixed(2)),
          grade,
          resultStatus: pct >= (rules.passPercentage ?? 50) ? 'Pass' : 'At Risk',
          status: r.submittedCount === r.count ? 'submitted' : 'draft',
          subjectCount: r.count,
        };
      })
      .sort((a, b) => b.finalInternal - a.finalInternal);
  }

  // Assign dense competition ranks (1, 2, 2, 4)
  rankedStudents = rankedStudents.map((row, idx, arr) => {
    const rank =
      idx > 0 && row.finalInternal === arr[idx - 1].finalInternal
        ? arr[idx - 1].rank
        : idx + 1;
    arr[idx].rank = rank;
    return { ...row, rank };
  });

  if (search.trim()) {
    const q = search.trim().toLowerCase();
    rankedStudents = rankedStudents.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.registerNumber.toLowerCase().includes(q) ||
        r.className.toLowerCase().includes(q)
    );
  }

  res.json({
    success: true,
    data: {
      kpis: {
        totalStudents: students.length,
        totalSubjects: subjects.length,
        averageMarks: Number(averageMarks.toFixed(2)),
        highestMarks: highestEntry ? Number((highestEntry.calculated?.finalInternal ?? 0).toFixed(2)) : 0,
        highestStudent: highestEntry
          ? {
              name: highestEntry.student?.name,
              registerNumber: highestEntry.student?.registerNumber,
              subjectCode: highestEntry.subject?.code,
            }
          : null,
        lowestMarks: lowestEntry ? Number((lowestEntry.calculated?.finalInternal ?? 0).toFixed(2)) : 0,
        lowestStudent: lowestEntry
          ? {
              name: lowestEntry.student?.name,
              registerNumber: lowestEntry.student?.registerNumber,
              subjectCode: lowestEntry.subject?.code,
            }
          : null,
        passRate: Number(passRate.toFixed(1)),
        submittedCount,
        totalMarkRecords: marks.length,
        finalMax,
      },
      subjectPerformance,
      classPerformance,
      distribution: buckets.map(({ label, count }) => ({ label, count })),
      gradeBreakdown,
      rankedStudents,
      rules,
    },
  });
});

