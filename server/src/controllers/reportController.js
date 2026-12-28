import { Subject } from '../models/Subject.js';
import { Student } from '../models/Student.js';
import { MarkEntry } from '../models/MarkEntry.js';
import { AcademicYear } from '../models/AcademicYear.js';
import { Semester } from '../models/Semester.js';
import { Settings } from '../models/Settings.js';
import { ensureSubjectAccess } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { assertObjectId } from '../utils/validators.js';
import { DEFAULT_ASSESSMENT_RULES } from '../utils/marksCalculator.js';
import { generateClassExcel, generateSubjectExcel } from '../utils/excelExporter.js';

async function getReportSettings() {
  const settings = await Settings.findOne({ key: 'default' }).lean();
  return {
    collegeName: settings?.collegeName || "St. Xavier's Institute of Engineering & Science",
    collegeCode: settings?.collegeCode || 'SXIES',
    collegeSubtitle:
      settings?.collegeSubtitle || 'Autonomous · Affiliated to State University',
    assessmentRules: settings?.assessmentRules || DEFAULT_ASSESSMENT_RULES,
  };
}

const PRACTICAL_MAX_MARKS = 40;

function isLabSubjectType(subject) {
  return String(subject?.subjectType || '').trim().toLowerCase() === 'lab';
}

async function buildSubjectReportData(user, subjectId) {
  const subject = await ensureSubjectAccess(user, subjectId);
  const settings = await getReportSettings();
  const isLab = isLabSubjectType(subject);
  const dp = settings.assessmentRules?.decimalPlaces ?? 2;

  const students = await Student.find({
    academicYear: subject.academicYear._id,
    semester: subject.semester._id,
    department: subject.department,
    className: subject.className,
    status: 'active',
  })
    .sort({ registerNumber: 1 })
    .lean();

  const marks = await MarkEntry.find({ subject: subject._id }).lean();
  const markMap = new Map(marks.map((m) => [m.student.toString(), m]));

  const rows = students.map((student) => {
    const entry = markMap.get(student._id.toString());
    return {
      student,
      components: entry?.components || {},
      practicalMarks: isLab ? (entry?.practicalMarks ?? null) : null,
      practicalMax: isLab ? PRACTICAL_MAX_MARKS : null,
      calculated: entry?.calculated || {
        bestCiaKeys: [],
        ciaAverage: 0,
        assignmentTotal: 0,
        seminarMarks: 0,
        modelMarks: 0,
        rawTotal: 0,
        finalInternal: 0,
        grade: 'Pending',
        resultStatus: 'Pending',
      },
      status: entry?.status || 'pending',
    };
  });

  // Sort for ranking display (tie-aware)
  const sortedByScore = [...rows].sort(
    (a, b) => (b.calculated?.finalInternal ?? 0) - (a.calculated?.finalInternal ?? 0)
  );
  const rankMap = new Map();
  sortedByScore.forEach((r, idx) => {
    const prev = idx > 0 ? sortedByScore[idx - 1] : null;
    const rank =
      prev && (prev.calculated?.finalInternal ?? 0) === (r.calculated?.finalInternal ?? 0)
        ? rankMap.get(prev.student._id.toString())
        : idx + 1;
    rankMap.set(r.student._id.toString(), rank);
  });
  const finalRows = rows.map((r) => ({ ...r, rank: rankMap.get(r.student._id.toString()) }));

  const vals = marks.map((m) => m.calculated?.finalInternal ?? 0);
  const passed = marks.filter((m) => m.calculated?.resultStatus === 'Pass').length;
  const practicalVals = isLab
    ? marks
        .map((m) => m.practicalMarks)
        .filter((v) => v !== null && v !== undefined && Number.isFinite(Number(v)))
        .map(Number)
    : [];

  const summary = {
    totalStudents: students.length,
    evaluatedCount: marks.length,
    submittedCount: marks.filter((m) => ['submitted', 'locked'].includes(m.status)).length,
    average: vals.length ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(dp)) : 0,
    highest: vals.length ? Number(Math.max(...vals).toFixed(dp)) : 0,
    lowest: vals.length ? Number(Math.min(...vals).toFixed(dp)) : 0,
    passCount: passed,
    passRate: marks.length ? Number(((passed / marks.length) * 100).toFixed(1)) : 0,
    practicalEvaluatedCount: practicalVals.length,
    practicalAverage: practicalVals.length
      ? Number((practicalVals.reduce((a, b) => a + b, 0) / practicalVals.length).toFixed(dp))
      : null,
    practicalHighest: practicalVals.length
      ? Number(Math.max(...practicalVals).toFixed(dp))
      : null,
    practicalLowest: practicalVals.length
      ? Number(Math.min(...practicalVals).toFixed(dp))
      : null,
  };

  return { settings, subject, rows: finalRows, summary };
}

async function buildClassReportData(user, query) {
  const { academicYear, semester, department, className } = query;
  const settings = await getReportSettings();
  const rules = settings.assessmentRules;

  const subFilter = {};
  const stuFilter = { status: 'active' };

  if (academicYear && academicYear !== 'all') {
    assertObjectId(academicYear, 'academic year ID');
    subFilter.academicYear = academicYear;
    stuFilter.academicYear = academicYear;
  }
  if (semester && semester !== 'all') {
    assertObjectId(semester, 'semester ID');
    subFilter.semester = semester;
    stuFilter.semester = semester;
  }
  if (department && department !== 'all') {
    subFilter.department = department;
    stuFilter.department = department;
  }
  if (className && className !== 'all') {
    subFilter.className = className;
    stuFilter.className = className;
  }
  if (user.role === 'staff') {
    subFilter.assignedStaff = user._id;
  }

  const subjects = await Subject.find(subFilter).sort({ code: 1 }).lean();
  const subjectIds = subjects.map((s) => s._id);

  if (user.role === 'staff' && subjects.length > 0 && (!department || department === 'all')) {
    stuFilter.$or = subjects.map((s) => ({
      academicYear: s.academicYear,
      semester: s.semester,
      department: s.department,
      className: s.className,
    }));
  }

  const students =
    user.role === 'staff' && subjects.length === 0
      ? []
      : await Student.find(stuFilter).sort({ registerNumber: 1 }).lean();

  const marks = await MarkEntry.find({
    subject: { $in: subjectIds },
    student: { $in: students.map((s) => s._id) },
  }).lean();

  const subjectMap = new Map(subjects.map((s) => [s._id.toString(), s]));
  const markMatrix = new Map();
  const practicalMatrix = new Map();
  for (const m of marks) {
    const sid = m.student.toString();
    const subId = m.subject.toString();
    const sub = subjectMap.get(subId);
    const isLab = isLabSubjectType(sub);
    if (!markMatrix.has(sid)) markMatrix.set(sid, {});
    if (!practicalMatrix.has(sid)) practicalMatrix.set(sid, {});
    if (!isLab || m.calculated?.isComplete) {
      markMatrix.get(sid)[subId] = m.calculated?.finalInternal ?? 0;
    }
    if (isLab) {
      practicalMatrix.get(sid)[subId] = m.practicalMarks ?? null;
    }
  }

  const dp = rules.decimalPlaces ?? 2;
  const practicalSubjects = subjects.filter((s) => isLabSubjectType(s));

  let rows = students.map((student) => {
    const sid = student._id.toString();
    const subjectMarks = markMatrix.get(sid) || {};
    const subjectPracticals = practicalMatrix.get(sid) || {};
    const vals = Object.values(subjectMarks);
    const practicalVals = Object.values(subjectPracticals).filter(
      (v) => v !== null && v !== undefined && Number.isFinite(Number(v))
    );
    const totalMarks = vals.length
      ? Number(vals.reduce((a, b) => a + b, 0).toFixed(dp))
      : 0;
    const averageMarks = vals.length ? Number((totalMarks / vals.length).toFixed(dp)) : 0;
    const totalPractical = practicalVals.length
      ? Number(practicalVals.reduce((a, b) => a + Number(b), 0).toFixed(dp))
      : null;
    const maxPossiblePractical = practicalVals.length * PRACTICAL_MAX_MARKS;
    const averagePractical = practicalVals.length
      ? Number((totalPractical / practicalVals.length).toFixed(dp))
      : null;
    const passThreshold = ((rules.finalMax || 25) * (rules.passPercentage ?? 50)) / 100;
    const anyFail = vals.some((v) => v < passThreshold);
    const resultStatus = vals.length === 0 ? 'Pending' : anyFail ? 'At Risk' : 'Pass';
    return {
      student,
      subjectMarks,
      subjectPracticals,
      evaluatedCount: vals.length,
      totalMarks,
      averageMarks,
      practicalEvaluatedCount: practicalVals.length,
      totalPractical,
      maxPossiblePractical,
      averagePractical,
      resultStatus,
    };
  });

  rows.sort((a, b) => b.averageMarks - a.averageMarks || b.totalMarks - a.totalMarks);
  rows = rows.map((r, idx, arr) => {
    const rank =
      idx > 0 && r.averageMarks === arr[idx - 1].averageMarks ? arr[idx - 1].rank : idx + 1;
    arr[idx].rank = rank;
    return { ...r, rank };
  });

  const [ayDoc, semDoc] = await Promise.all([
    academicYear && academicYear !== 'all' ? AcademicYear.findById(academicYear).lean() : null,
    semester && semester !== 'all' ? Semester.findById(semester).lean() : null,
  ]);

  return {
    settings,
    meta: {
      academicYear: ayDoc?.name || 'All Years',
      semester: semDoc?.name || 'All Semesters',
      department: department && department !== 'all' ? department : 'All Departments',
      className: className && className !== 'all' ? className : 'All Classes',
      practicalSubjectCount: practicalSubjects.length,
    },
    subjects,
    rows,
  };
}

export const getSubjectReport = asyncHandler(async (req, res) => {
  const subjectId = assertObjectId(req.params.subjectId, 'subject ID');
  const data = await buildSubjectReportData(req.user, subjectId);
  res.json({ success: true, data });
});

export const getClassReport = asyncHandler(async (req, res) => {
  const data = await buildClassReportData(req.user, req.query);
  res.json({ success: true, data });
});

export const exportSubjectExcel = asyncHandler(async (req, res) => {
  const subjectId = assertObjectId(req.params.subjectId, 'subject ID');
  const { settings, subject, rows, summary } = await buildSubjectReportData(req.user, subjectId);

  const workbook = await generateSubjectExcel({
    collegeName: settings.collegeName,
    collegeSubtitle: settings.collegeSubtitle,
    subject,
    rows,
    summary,
    rules: settings.assessmentRules,
  });

  const filename = `${subject.code}_${subject.className}_Internal_Marks.xlsx`.replace(
    /[^a-zA-Z0-9._-]/g,
    '_'
  );

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  await workbook.xlsx.write(res);
  res.end();
});

export const exportClassExcel = asyncHandler(async (req, res) => {
  const { settings, meta, subjects, rows } = await buildClassReportData(req.user, req.query);
  if (subjects.length === 0) {
    throw new AppError('No subjects match the selected filters to export.', 400);
  }

  const workbook = await generateClassExcel({
    collegeName: settings.collegeName,
    collegeSubtitle: settings.collegeSubtitle,
    meta,
    subjects,
    rows,
    rules: settings.assessmentRules,
  });

  const filename = `Class_Consolidated_${meta.className}_Marks.xlsx`.replace(
    /[^a-zA-Z0-9._-]/g,
    '_'
  );

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  await workbook.xlsx.write(res);
  res.end();
});

