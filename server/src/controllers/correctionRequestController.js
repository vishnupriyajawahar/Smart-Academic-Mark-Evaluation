import {
  MarkCorrectionRequest,
  ASSESSMENT_LABELS,
} from '../models/MarkCorrectionRequest.js';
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
import { logAudit } from '../utils/audit.js';

async function getAssessmentRules() {
  const settings = await Settings.findOne({ key: 'default' }).lean();
  return settings?.assessmentRules || DEFAULT_ASSESSMENT_RULES;
}

function getMaxMarkForAssessment(assessmentType, rules) {
  if (assessmentType === 'finalInternal') {
    return rules.finalMax || 25;
  }
  const comp = (rules.components || []).find((c) => c.key === assessmentType);
  return comp?.maxMarks || 0;
}

async function isSubjectPublishedForStudent(subject, entry, activeClassCount) {
  if (subject.resultsStatus === 'temporarily_unavailable') return false;
  if (!entry || entry.status === 'draft') return false;
  if (subject.resultsStatus === 'published') {
    return entry.status === 'locked' || entry.status === 'submitted';
  }
  const [totalEntries, draftEntries] = await Promise.all([
    MarkEntry.countDocuments({ subject: subject._id }),
    MarkEntry.countDocuments({ subject: subject._id, status: 'draft' }),
  ]);
  return (
    draftEntries === 0 &&
    totalEntries >= activeClassCount &&
    activeClassCount > 0 &&
    (entry.status === 'submitted' || entry.status === 'locked')
  );
}

// ---------- STUDENT ENDPOINTS (strictly scoped to req.user.registerNumber) ----------

export const createStudentCorrectionRequest = asyncHandler(async (req, res) => {
  const regNo = req.user?.registerNumber?.trim().toUpperCase();
  if (!regNo) {
    throw new AppError('Student identity could not be verified.', 403);
  }

  const { subjectId, academicYearId, semesterId, assessmentType, reason, explanation } =
    req.body;

  // Verify the logged-in student is actually enrolled in the requested term
  const student = await Student.findOne({
    registerNumber: regNo,
    academicYear: academicYearId,
    semester: semesterId,
  })
    .populate('semester', 'name number')
    .lean();

  if (!student) {
    throw new AppError('You are not enrolled in the selected academic year and semester.', 403);
  }

  // Verify the subject belongs to this student's class & term
  const subject = await Subject.findOne({
    _id: subjectId,
    academicYear: academicYearId,
    semester: semesterId,
    department: student.department,
    className: student.className,
    isActive: true,
  }).lean();

  if (!subject) {
    throw new AppError('Subject not found for your enrollment.', 404);
  }

  const [entry, activeClassCount, rules] = await Promise.all([
    MarkEntry.findOne({
      student: student._id,
      subject: subject._id,
      academicYear: academicYearId,
      semester: semesterId,
    }).lean(),
    Student.countDocuments({
      academicYear: academicYearId,
      semester: semesterId,
      department: student.department,
      className: student.className,
      status: 'active',
    }),
    getAssessmentRules(),
  ]);

  // Only allow correction requests for officially published results
  const published = await isSubjectPublishedForStudent(subject, entry, activeClassCount);
  if (!published) {
    throw new AppError(
      'Correction requests can only be submitted for officially published marks.',
      400
    );
  }

  // Prevent duplicate active requests for same student, subject & assessment
  const existingActive = await MarkCorrectionRequest.findOne({
    student: student._id,
    subject: subject._id,
    assessmentType,
    status: { $in: ['pending', 'under_review'] },
  }).lean();

  if (existingActive) {
    throw new AppError(
      `You already have an active (${existingActive.status.replace('_', ' ')}) correction request for ${subject.code} — ${ASSESSMENT_LABELS[assessmentType]}.`,
      409
    );
  }

  // Derive authoritative current mark directly from MongoDB (never trust frontend)
  const calculated = calculateInternalMarks(entry.components || {}, rules);
  const currentMark =
    assessmentType === 'finalInternal'
      ? calculated.finalInternal
      : Number(entry.components?.[assessmentType] ?? 0);
  const maxMark = getMaxMarkForAssessment(assessmentType, rules);
  const assessmentLabel = ASSESSMENT_LABELS[assessmentType] || assessmentType;

  const created = await MarkCorrectionRequest.create({
    student: student._id,
    registerNumber: regNo,
    studentName: student.name,
    subject: subject._id,
    subjectCode: subject.code,
    subjectName: subject.name,
    academicYear: academicYearId,
    semester: semesterId,
    semesterName: student.semester?.name || 'Semester',
    department: student.department,
    className: student.className,
    assignedStaff: subject.assignedStaff || null,
    assessmentType,
    assessmentLabel,
    currentMark: Number(Number(currentMark).toFixed(rules.decimalPlaces ?? 2)),
    maxMark,
    reason,
    explanation: explanation || '',
    status: 'pending',
    statusUpdatedAt: new Date(),
    studentLastSeenAt: new Date(),
  });

  await logAudit({
    req,
    entityType: 'correction_request',
    entityId: created._id,
    action: 'CREATE',
    description: `Student ${regNo} raised correction request for ${subject.code} (${assessmentLabel}, current: ${created.currentMark}/${maxMark})`,
    student: student._id,
    subject: subject._id,
    academicYear: academicYearId,
    semester: semesterId,
    reason,
  });

  res.status(201).json({
    success: true,
    message: 'Mark correction request submitted successfully.',
    data: created,
  });
});

export const listMyCorrectionRequests = asyncHandler(async (req, res) => {
  const regNo = req.user?.registerNumber?.trim().toUpperCase();
  if (!regNo) {
    throw new AppError('Student identity could not be verified.', 403);
  }

  const requests = await MarkCorrectionRequest.find({ registerNumber: regNo })
    .populate('academicYear', 'name')
    .populate('semester', 'name number')
    .populate('assignedStaff', 'name designation')
    .sort({ createdAt: -1 })
    .lean();

  const unreadUpdatesCount = requests.filter((r) => {
    if (r.status === 'pending') return false;
    if (!r.studentLastSeenAt) return true;
    return new Date(r.statusUpdatedAt).getTime() > new Date(r.studentLastSeenAt).getTime();
  }).length;

  const counts = {
    total: requests.length,
    pending: requests.filter((r) => r.status === 'pending').length,
    under_review: requests.filter((r) => r.status === 'under_review').length,
    approved: requests.filter((r) => r.status === 'approved').length,
    rejected: requests.filter((r) => r.status === 'rejected').length,
    resolved: requests.filter((r) => r.status === 'resolved').length,
    unreadUpdatesCount,
  };

  res.json({
    success: true,
    data: { requests, counts },
  });
});

export const markMyRequestsSeen = asyncHandler(async (req, res) => {
  const regNo = req.user?.registerNumber?.trim().toUpperCase();
  if (!regNo) {
    throw new AppError('Student identity could not be verified.', 403);
  }

  await MarkCorrectionRequest.updateMany(
    { registerNumber: regNo },
    { $set: { studentLastSeenAt: new Date() } }
  );

  res.json({ success: true, message: 'Notifications marked as read.' });
});

// ---------- STAFF / ADMIN ENDPOINTS ----------

export const listCorrectionRequests = asyncHandler(async (req, res) => {
  const { status = 'all', subject = 'all', search = '' } = req.query;

  const scopeFilter = {};
  if (req.user.role === 'staff') {
    const assignedSubjects = await Subject.find({ assignedStaff: req.user._id })
      .select('_id')
      .lean();
    const subjectIds = assignedSubjects.map((s) => s._id);
    scopeFilter.$or = [
      { assignedStaff: req.user._id },
      { subject: { $in: subjectIds } },
    ];
  }

  const allInScope = await MarkCorrectionRequest.find(scopeFilter)
    .select('status')
    .lean();

  const counts = {
    total: allInScope.length,
    pending: allInScope.filter((r) => r.status === 'pending').length,
    under_review: allInScope.filter((r) => r.status === 'under_review').length,
    approved: allInScope.filter((r) => r.status === 'approved').length,
    rejected: allInScope.filter((r) => r.status === 'rejected').length,
    resolved: allInScope.filter((r) => r.status === 'resolved').length,
  };

  const queryFilter = { ...scopeFilter };
  if (status && status !== 'all') {
    queryFilter.status = status;
  }
  if (subject && subject !== 'all') {
    assertObjectId(subject, 'subject ID');
    queryFilter.subject = subject;
  }
  if (search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    const searchOr = [
      { registerNumber: regex },
      { studentName: regex },
      { subjectCode: regex },
      { subjectName: regex },
      { reason: regex },
    ];
    if (queryFilter.$or) {
      queryFilter.$and = [{ $or: queryFilter.$or }, { $or: searchOr }];
      delete queryFilter.$or;
    } else {
      queryFilter.$or = searchOr;
    }
  }

  const requests = await MarkCorrectionRequest.find(queryFilter)
    .populate('academicYear', 'name')
    .populate('semester', 'name number')
    .populate('assignedStaff', 'name email designation')
    .populate('reviewedBy', 'name role')
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    data: { requests, counts },
  });
});

const ALLOWED_TRANSITIONS = {
  pending: ['under_review', 'approved', 'rejected'],
  under_review: ['approved', 'rejected'],
  approved: ['resolved'],
  rejected: [],
  resolved: [],
};

export const updateCorrectionRequestStatus = asyncHandler(async (req, res) => {
  const id = assertObjectId(req.params.id, 'correction request ID');
  const { status, staffResponse = '', rejectionReason = '' } = req.body;

  const request = await MarkCorrectionRequest.findById(id);
  if (!request) {
    throw new AppError('Correction request not found.', 404);
  }

  // Strict authorization: Staff can only act on requests for subjects assigned to them
  if (req.user.role === 'staff') {
    const subject = await Subject.findById(request.subject).select('assignedStaff').lean();
    const assignedId =
      subject?.assignedStaff?.toString() || request.assignedStaff?.toString() || '';
    if (!assignedId || assignedId !== req.user._id.toString()) {
      throw new AppError(
        'You are not authorized to manage correction requests for this subject.',
        403
      );
    }
  }

  const allowed = ALLOWED_TRANSITIONS[request.status] || [];
  if (!allowed.includes(status)) {
    throw new AppError(
      `Cannot transition request from "${request.status.replace('_', ' ')}" to "${status.replace('_', ' ')}".`,
      400
    );
  }

  if (status === 'rejected' && rejectionReason.trim().length < 3) {
    throw new AppError(
      'Please provide a clear rejection reason (at least 3 characters).',
      400
    );
  }

  const prevStatus = request.status;
  const now = new Date();

  request.status = status;
  request.staffResponse = staffResponse.trim();
  if (status === 'rejected') {
    request.rejectionReason = rejectionReason.trim();
  }
  request.reviewedBy = req.user._id;
  request.reviewedByName = req.user.name;
  request.reviewedAt = now;
  request.statusUpdatedAt = now;
  if (status === 'resolved') {
    request.resolvedAt = now;
  }

  await request.save();

  await logAudit({
    req,
    entityType: 'correction_request',
    entityId: request._id,
    action: 'UPDATE',
    description: `${req.user.name} (${req.user.role}) marked correction request for ${request.registerNumber} in ${request.subjectCode} (${request.assessmentLabel}) as ${status.replace('_', ' ').toUpperCase()}`,
    student: request.student,
    subject: request.subject,
    academicYear: request.academicYear,
    semester: request.semester,
    changes: [
      {
        field: 'status',
        label: 'Request Status',
        oldValue: prevStatus,
        newValue: status,
      },
    ],
    reason: status === 'rejected' ? rejectionReason.trim() : staffResponse.trim(),
  });

  const populated = await MarkCorrectionRequest.findById(request._id)
    .populate('academicYear', 'name')
    .populate('semester', 'name number')
    .populate('assignedStaff', 'name email designation')
    .populate('reviewedBy', 'name role');

  res.json({
    success: true,
    message:
      status === 'approved'
        ? 'Request approved. Follow the standard Admin Unlock → Marks Entry → Final Submit workflow to update locked marks.'
        : `Request marked as ${status.replace('_', ' ')}.`,
    data: populated,
  });
});

