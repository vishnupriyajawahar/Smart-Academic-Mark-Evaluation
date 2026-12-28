import { Student } from '../models/Student.js';
import { Subject } from '../models/Subject.js';
import { MarkEntry } from '../models/MarkEntry.js';
import { Settings } from '../models/Settings.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { assertObjectId } from '../utils/validators.js';
import {
  calculateInternalMarks,
  DEFAULT_ASSESSMENT_RULES,
} from '../utils/marksCalculator.js';

async function getPortalSettings() {
  const settings = await Settings.findOne({ key: 'default' }).lean();
  return {
    collegeName: settings?.collegeName || 'Erode Arts and Science College',
    collegeCode: settings?.collegeCode || 'EASC',
    collegeSubtitle:
      settings?.collegeSubtitle || 'Internal Assessment Portal',
    assessmentRules: settings?.assessmentRules || DEFAULT_ASSESSMENT_RULES,
  };
}

/**
 * Always resolves enrollments strictly from the authenticated student's JWT user record.
 * Never accepts registerNumber or studentId from query/params/body.
 */
async function getAuthenticatedStudentEnrollments(req) {
  const regNo = req.user?.registerNumber?.trim().toUpperCase();
  if (!regNo) {
    throw new AppError(
      'Your student account is not linked to a register number. Contact the administrator.',
      403
    );
  }

  const enrollments = await Student.find({ registerNumber: regNo })
    .populate('academicYear', 'name isCurrent isActive startDate endDate')
    .populate('semester', 'name number term isCurrent isActive startDate endDate')
    .lean();

  if (enrollments.length === 0) {
    throw new AppError(
      'No academic enrollment records found for your account.',
      404
    );
  }

  // Sort newest academic year & highest semester first
  enrollments.sort((a, b) => {
    const ayA = a.academicYear?.name || '';
    const ayB = b.academicYear?.name || '';
    if (ayB !== ayA) return ayB.localeCompare(ayA);
    return (b.semester?.number || 0) - (a.semester?.number || 0);
  });

  return enrollments;
}

/**
 * Determines whether a subject's marks are officially published and safe for student viewing.
 * Never leaks draft, partial, or unlocked records.
 */
async function evaluateSubjectAvailability(subject, entry, activeClassCount) {
  // Explicitly unlocked after previous submission -> Temporarily Unavailable
  if (subject.resultsStatus === 'temporarily_unavailable') {
    return 'temporarily_unavailable';
  }

  // Student entry is missing or still a draft -> never visible
  if (!entry || entry.status === 'draft') {
    return subject.wasPublished ? 'temporarily_unavailable' : 'unpublished';
  }

  // Explicitly published & entry locked/submitted
  if (subject.resultsStatus === 'published') {
    return entry.status === 'locked' || entry.status === 'submitted'
      ? 'published'
      : 'temporarily_unavailable';
  }

  // Backward compatibility for pre-existing seeded records created before resultsStatus existed:
  // Only expose when ALL entries for this subject are submitted/locked and none are draft.
  const [totalEntries, draftEntries] = await Promise.all([
    MarkEntry.countDocuments({ subject: subject._id }),
    MarkEntry.countDocuments({ subject: subject._id, status: 'draft' }),
  ]);

  if (
    draftEntries === 0 &&
    totalEntries >= activeClassCount &&
    activeClassCount > 0 &&
    (entry.status === 'submitted' || entry.status === 'locked')
  ) {
    return 'published';
  }

  return 'unpublished';
}

function selectEnrollment(enrollments, academicYear, semester) {
  if (!academicYear && !semester) {
    return (
      enrollments.find((e) => e.academicYear?.isCurrent && e.semester?.isCurrent) ||
      enrollments.find((e) => e.semester?.isCurrent) ||
      enrollments[0]
    );
  }

  if (academicYear) assertObjectId(academicYear, 'academic year ID');
  if (semester) assertObjectId(semester, 'semester ID');

  const match = enrollments.find((e) => {
    const ayMatch = !academicYear || e.academicYear?._id?.toString() === academicYear;
    const semMatch = !semester || e.semester?._id?.toString() === semester;
    return ayMatch && semMatch;
  });

  return match || null;
}

export const getStudentProfile = asyncHandler(async (req, res) => {
  const [enrollments, settings] = await Promise.all([
    getAuthenticatedStudentEnrollments(req),
    getPortalSettings(),
  ]);

  const current = selectEnrollment(enrollments);

  res.json({
    success: true,
    data: {
      college: {
        name: settings.collegeName,
        code: settings.collegeCode,
        subtitle: settings.collegeSubtitle,
      },
      student: current,
      enrollments: enrollments.map((e) => ({
        _id: e._id,
        academicYear: e.academicYear,
        semester: e.semester,
        department: e.department,
        className: e.className,
        batch: e.batch,
        status: e.status,
      })),
    },
  });
});

async function buildSemesterMarksPayload(enrollment, settings) {
  const rules = settings.assessmentRules;
  const dp = rules.decimalPlaces ?? 2;
  const finalMax = rules.finalMax ?? 25;

  const subjectFilter = {
    academicYear: enrollment.academicYear._id,
    semester: enrollment.semester._id,
    department: enrollment.department,
    className: enrollment.className,
    isActive: true,
  };

  const [subjects, marks, activeClassCount] = await Promise.all([
    Subject.find(subjectFilter)
      .populate('assignedStaff', 'name designation')
      .sort({ code: 1 })
      .lean(),
    MarkEntry.find({
      student: enrollment._id,
      academicYear: enrollment.academicYear._id,
      semester: enrollment.semester._id,
    }).lean(),
    Student.countDocuments({
      academicYear: enrollment.academicYear._id,
      semester: enrollment.semester._id,
      department: enrollment.department,
      className: enrollment.className,
      status: 'active',
    }),
  ]);

  const markBySubject = new Map(marks.map((m) => [m.subject.toString(), m]));

  const subjectResults = [];
  for (const subject of subjects) {
    const entry = markBySubject.get(subject._id.toString()) || null;
    const availability = await evaluateSubjectAvailability(subject, entry, activeClassCount);

    if (availability !== 'published') {
      // STRICT ISOLATION: never send draft or unlocked marks to the browser
      subjectResults.push({
        subject: {
          _id: subject._id,
          code: subject.code,
          name: subject.name,
          credits: subject.credits,
          subjectType: subject.subjectType,
          assignedStaff: subject.assignedStaff,
        },
        availability, // 'temporarily_unavailable' | 'unpublished'
        message:
          availability === 'temporarily_unavailable'
            ? 'Results Temporarily Unavailable'
            : 'Results Not Published Yet',
        components: null,
        practicalMarks: null,
        practicalMax:
          String(subject.subjectType || '').trim().toLowerCase() === 'lab' ? 40 : null,
        calculated: null,
        publishedAt: null,
      });
      continue;
    }

    const rawComps = entry.components || {};
    // Reuse the existing centralized calculation logic (no separate formula!)
    const calculated = calculateInternalMarks(rawComps, rules);

    subjectResults.push({
      subject: {
        _id: subject._id,
        code: subject.code,
        name: subject.name,
        credits: subject.credits,
        subjectType: subject.subjectType,
        assignedStaff: subject.assignedStaff,
      },
      availability: 'published',
      message: null,
      components: rawComps,
      practicalMarks:
        String(subject.subjectType || '').trim().toLowerCase() === 'lab'
          ? (entry.practicalMarks ?? null)
          : null,
      practicalMax:
        String(subject.subjectType || '').trim().toLowerCase() === 'lab' ? 40 : null,
      calculated,
      publishedAt: subject.publishedAt || entry.submittedAt || entry.updatedAt,
    });
  }

  const published = subjectResults.filter((r) => r.availability === 'published');
  // Keep Practical-only Lab subjects separate from the /25 internal total/average
  const publishedForInternal = published.filter(
    (r) =>
      String(r.subject?.subjectType || '').trim().toLowerCase() !== 'lab' ||
      r.calculated?.isComplete
  );
  const temporarilyUnavailableCount = subjectResults.filter(
    (r) => r.availability === 'temporarily_unavailable'
  ).length;
  const unpublishedCount = subjectResults.filter(
    (r) => r.availability === 'unpublished'
  ).length;

  const totalInternal = publishedForInternal.reduce(
    (acc, r) => acc + (r.calculated?.finalInternal || 0),
    0
  );
  const averageInternal = publishedForInternal.length
    ? totalInternal / publishedForInternal.length
    : 0;
  const passCount = publishedForInternal.filter((r) => r.calculated?.resultStatus === 'Pass').length;

  const isLab = (s) => String(s?.subjectType || '').trim().toLowerCase() === 'lab';
  const practicalSubjects = subjectResults.filter((r) => isLab(r.subject));
  const publishedPractical = published.filter(
    (r) =>
      isLab(r.subject) &&
      r.practicalMarks !== null &&
      r.practicalMarks !== undefined &&
      Number.isFinite(Number(r.practicalMarks))
  );
  const totalPractical = publishedPractical.reduce(
    (acc, r) => acc + Number(r.practicalMarks || 0),
    0
  );
  const maxPossiblePractical = publishedPractical.length * 40;
  const averagePractical = publishedPractical.length
    ? totalPractical / publishedPractical.length
    : 0;

  return {
    student: enrollment,
    rules,
    subjects: subjectResults,
    summary: {
      totalSubjects: subjectResults.length,
      publishedCount: published.length,
      temporarilyUnavailableCount,
      unpublishedCount,
      passCount,
      totalInternal: Number(totalInternal.toFixed(dp)),
      maxPossiblePublished: publishedForInternal.length * finalMax,
      averageInternal: Number(averageInternal.toFixed(dp)),
      practicalSubjectCount: practicalSubjects.length,
      practicalEvaluatedCount: publishedPractical.length,
      totalPractical: Number(totalPractical.toFixed(dp)),
      maxPossiblePractical,
      averagePractical: Number(averagePractical.toFixed(dp)),
      finalMax,
    },
  };
}

export const getStudentMarks = asyncHandler(async (req, res) => {
  const { academicYear, semester } = req.query;
  const [enrollments, settings] = await Promise.all([
    getAuthenticatedStudentEnrollments(req),
    getPortalSettings(),
  ]);

  const enrollment = selectEnrollment(enrollments, academicYear, semester);
  if (!enrollment) {
    throw new AppError(
      'You are not enrolled in the selected academic year and semester.',
      404
    );
  }

  const data = await buildSemesterMarksPayload(enrollment, settings);
  res.json({
    success: true,
    data: {
      college: {
        name: settings.collegeName,
        code: settings.collegeCode,
        subtitle: settings.collegeSubtitle,
      },
      ...data,
    },
  });
});

export const getStudentConsolidated = asyncHandler(async (req, res) => {
  const [enrollments, settings] = await Promise.all([
    getAuthenticatedStudentEnrollments(req),
    getPortalSettings(),
  ]);

  const semestersOverview = [];
  for (const enrollment of enrollments) {
    const semData = await buildSemesterMarksPayload(enrollment, settings);
    semestersOverview.push({
      enrollmentId: enrollment._id,
      academicYear: enrollment.academicYear,
      semester: enrollment.semester,
      department: enrollment.department,
      className: enrollment.className,
      summary: semData.summary,
    });
  }

  res.json({
    success: true,
    data: {
      college: {
        name: settings.collegeName,
        code: settings.collegeCode,
        subtitle: settings.collegeSubtitle,
      },
      student: enrollments[0],
      rules: settings.assessmentRules,
      semesters: semestersOverview,
    },
  });
});

export const getStudentPublishedMarksheet = asyncHandler(async (req, res) => {
  const { academicYear, semester } = req.query;
  const [enrollments, settings] = await Promise.all([
    getAuthenticatedStudentEnrollments(req),
    getPortalSettings(),
  ]);

  const enrollment = selectEnrollment(enrollments, academicYear, semester);
  if (!enrollment) {
    throw new AppError(
      'You are not enrolled in the selected academic year and semester.',
      404
    );
  }

  const payload = await buildSemesterMarksPayload(enrollment, settings);
  const publishedOnly = payload.subjects.filter((s) => s.availability === 'published');

  if (publishedOnly.length === 0) {
    throw new AppError(
      'No officially published marks are available for PDF marksheet download in this semester.',
      400
    );
  }

  // Format to match existing exportMarksheetPdf contract cleanly
  res.json({
    success: true,
    data: {
      college: {
        name: settings.collegeName,
        code: settings.collegeCode,
        subtitle: settings.collegeSubtitle,
      },
      student: payload.student,
      rules: payload.rules,
      subjectResults: publishedOnly.map((r) => ({
        subject: r.subject,
        status: 'published',
        components: r.components,
        practicalMarks: r.practicalMarks ?? null,
        practicalMax: r.practicalMax ?? null,
        calculated: r.calculated,
        publishedAt: r.publishedAt,
      })),
      summary: {
        totalSubjects: payload.summary.totalSubjects,
        evaluatedSubjects: publishedOnly.length,
        passCount: payload.summary.passCount,
        atRiskCount: publishedOnly.filter((r) => r.calculated?.resultStatus === 'At Risk').length,
        totalInternal: payload.summary.totalInternal,
        maxPossibleTotal: payload.summary.maxPossiblePublished,
        averageInternal: payload.summary.averageInternal,
        practicalSubjectCount: payload.summary.practicalSubjectCount,
        practicalEvaluatedCount: payload.summary.practicalEvaluatedCount,
        totalPractical: payload.summary.totalPractical,
        maxPossiblePractical: payload.summary.maxPossiblePractical,
        averagePractical: payload.summary.averagePractical,
        classRank: null,
        classSize: null,
        temporarilyUnavailableCount: payload.summary.temporarilyUnavailableCount,
        unpublishedCount: payload.summary.unpublishedCount,
      },
    },
  });
});

