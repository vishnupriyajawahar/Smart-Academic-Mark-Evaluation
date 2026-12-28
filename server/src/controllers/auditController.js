import { AuditLog } from '../models/AuditLog.js';
import { Subject } from '../models/Subject.js';
import { asyncHandler } from '../utils/errors.js';
import { assertObjectId } from '../utils/validators.js';

export const listAuditLogs = asyncHandler(async (req, res) => {
  const {
    entityType,
    action,
    subject,
    student,
    academicYear,
    semester,
    page = '1',
    limit = '50',
  } = req.query;

  const filter = {};
  if (entityType && entityType !== 'all') filter.entityType = entityType;
  if (action && action !== 'all') filter.action = action;
  if (subject && subject !== 'all') {
    assertObjectId(subject, 'subject ID');
    filter.subject = subject;
  }
  if (student && student !== 'all') {
    assertObjectId(student, 'student ID');
    filter.student = student;
  }
  if (academicYear && academicYear !== 'all') {
    assertObjectId(academicYear, 'academic year ID');
    filter.academicYear = academicYear;
  }
  if (semester && semester !== 'all') {
    assertObjectId(semester, 'semester ID');
    filter.semester = semester;
  }

  // Staff can only view mark logs for their assigned subjects or their own actions
  if (req.user.role === 'staff') {
    const assigned = await Subject.find({ assignedStaff: req.user._id }).select('_id').lean();
    const assignedIds = assigned.map((s) => s._id);
    filter.$or = [{ subject: { $in: assignedIds } }, { performedBy: req.user._id }];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(200, Math.max(1, Number(limit) || 50));
  const skip = (pageNum - 1) * limitNum;

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('student', 'registerNumber name')
      .populate('subject', 'code name className')
      .populate('academicYear', 'name')
      .populate('semester', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: logs,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

