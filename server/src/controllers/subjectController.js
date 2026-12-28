import { Subject } from '../models/Subject.js';
import { Student } from '../models/Student.js';
import { MarkEntry } from '../models/MarkEntry.js';
import { AcademicYear } from '../models/AcademicYear.js';
import { Semester } from '../models/Semester.js';
import { User } from '../models/User.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { assertObjectId } from '../utils/validators.js';
import { logAudit } from '../utils/audit.js';

export const listSubjects = asyncHandler(async (req, res) => {
  const { academicYear, semester, department, className, assignedStaff, search = '' } = req.query;
  const filter = {};

  if (academicYear && academicYear !== 'all') {
    assertObjectId(academicYear, 'academic year ID');
    filter.academicYear = academicYear;
  }
  if (semester && semester !== 'all') {
    assertObjectId(semester, 'semester ID');
    filter.semester = semester;
  }
  if (department && department !== 'all') filter.department = department;
  if (className && className !== 'all') filter.className = className;

  if (req.user.role === 'staff') {
    filter.assignedStaff = req.user._id;
  } else if (assignedStaff && assignedStaff !== 'all') {
    if (assignedStaff === 'unassigned') {
      filter.assignedStaff = null;
    } else {
      assertObjectId(assignedStaff, 'staff ID');
      filter.assignedStaff = assignedStaff;
    }
  }

  if (search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ code: regex }, { name: regex }, { className: regex }, { department: regex }];
  }

  const subjects = await Subject.find(filter)
    .populate('academicYear', 'name isCurrent')
    .populate('semester', 'name number term isCurrent')
    .populate('assignedStaff', 'name email employeeId department designation')
    .sort({ code: 1, className: 1 })
    .lean();

  // Attach enrolled student counts and mark submission stats
  const subjectIds = subjects.map((s) => s._id);
  const markStats = await MarkEntry.aggregate([
    { $match: { subject: { $in: subjectIds } } },
    {
      $group: {
        _id: '$subject',
        enteredCount: { $sum: 1 },
        submittedCount: {
          $sum: {
            $cond: [{ $in: ['$status', ['submitted', 'locked']] }, 1, 0],
          },
        },
        avgFinal: { $avg: '$calculated.finalInternal' },
      },
    },
  ]);
  const statsMap = new Map(markStats.map((m) => [m._id.toString(), m]));

  const studentCounts = await Promise.all(
    subjects.map((s) =>
      Student.countDocuments({
        academicYear: s.academicYear?._id || s.academicYear,
        semester: s.semester?._id || s.semester,
        department: s.department,
        className: s.className,
        status: 'active',
      })
    )
  );

  const data = subjects.map((s, idx) => {
    const st = statsMap.get(s._id.toString()) || {
      enteredCount: 0,
      submittedCount: 0,
      avgFinal: null,
    };
    return {
      ...s,
      studentCount: studentCounts[idx],
      enteredCount: st.enteredCount,
      submittedCount: st.submittedCount,
      averageMark: st.avgFinal !== null ? Number(st.avgFinal.toFixed(2)) : null,
    };
  });

  res.json({ success: true, data });
});

export const createSubject = asyncHandler(async (req, res) => {
  const payload = {
    ...req.body,
    code: req.body.code.trim().toUpperCase(),
    assignedStaff: req.body.assignedStaff || null,
  };

  const [ay, sem] = await Promise.all([
    AcademicYear.findById(payload.academicYear),
    Semester.findById(payload.semester),
  ]);
  if (!ay) throw new AppError('Academic year not found.', 404);
  if (!sem) throw new AppError('Semester not found.', 404);
  if (sem.academicYear.toString() !== ay._id.toString()) {
    throw new AppError('Selected semester does not belong to the selected academic year.', 400);
  }

  if (payload.assignedStaff) {
    const staffExists = await User.exists({ _id: payload.assignedStaff });
    if (!staffExists) throw new AppError('Assigned staff user not found.', 404);
  }

  const subject = await Subject.create(payload);

  await logAudit({
    req,
    entityType: 'subject',
    entityId: subject._id,
    action: 'CREATE',
    description: `Created subject ${subject.code} - ${subject.name} (${subject.className})`,
    subject: subject._id,
    academicYear: subject.academicYear,
    semester: subject.semester,
  });

  const populated = await Subject.findById(subject._id)
    .populate('academicYear', 'name isCurrent')
    .populate('semester', 'name number term isCurrent')
    .populate('assignedStaff', 'name email employeeId department designation');

  res.status(201).json({
    success: true,
    message: 'Subject created successfully.',
    data: populated,
  });
});

export const updateSubject = asyncHandler(async (req, res) => {
  const id = assertObjectId(req.params.id, 'subject ID');
  const subject = await Subject.findById(id);
  if (!subject) throw new AppError('Subject not found.', 404);

  const updates = {
    ...req.body,
    code: req.body.code.trim().toUpperCase(),
    assignedStaff: req.body.assignedStaff || null,
  };

  const sem = await Semester.findById(updates.semester);
  if (!sem) throw new AppError('Semester not found.', 404);
  if (sem.academicYear.toString() !== updates.academicYear.toString()) {
    throw new AppError('Selected semester does not belong to the selected academic year.', 400);
  }

  if (updates.assignedStaff) {
    const staffExists = await User.exists({ _id: updates.assignedStaff });
    if (!staffExists) throw new AppError('Assigned staff user not found.', 404);
  }

  const prevStaff = subject.assignedStaff?.toString() || null;
  const nextStaff = updates.assignedStaff?.toString() || null;

  Object.assign(subject, updates);
  await subject.save();

  await logAudit({
    req,
    entityType: 'subject',
    entityId: subject._id,
    action: 'UPDATE',
    description: `Updated subject ${subject.code} - ${subject.name}`,
    subject: subject._id,
    academicYear: subject.academicYear,
    semester: subject.semester,
    changes:
      prevStaff !== nextStaff
        ? [{ field: 'assignedStaff', label: 'Assigned Staff', oldValue: prevStaff, newValue: nextStaff }]
        : [],
  });

  const populated = await Subject.findById(subject._id)
    .populate('academicYear', 'name isCurrent')
    .populate('semester', 'name number term isCurrent')
    .populate('assignedStaff', 'name email employeeId department designation');

  res.json({
    success: true,
    message: 'Subject updated successfully.',
    data: populated,
  });
});

export const deleteSubject = asyncHandler(async (req, res) => {
  const id = assertObjectId(req.params.id, 'subject ID');
  const subject = await Subject.findById(id);
  if (!subject) throw new AppError('Subject not found.', 404);

  const markCount = await MarkEntry.countDocuments({ subject: id });
  if (markCount > 0 && req.query.force !== 'true') {
    throw new AppError(
      `This subject has ${markCount} mark record(s). Confirm deletion to remove all associated marks.`,
      400
    );
  }

  await MarkEntry.deleteMany({ subject: id });
  await Subject.findByIdAndDelete(id);

  await logAudit({
    req,
    entityType: 'subject',
    entityId: subject._id,
    action: 'DELETE',
    description: `Deleted subject ${subject.code} - ${subject.name} and ${markCount} mark record(s)`,
    academicYear: subject.academicYear,
    semester: subject.semester,
  });

  res.json({ success: true, message: 'Subject deleted successfully.' });
});

