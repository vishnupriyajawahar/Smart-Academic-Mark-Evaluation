import { Student } from '../models/Student.js';
import { Subject } from '../models/Subject.js';
import { MarkEntry } from '../models/MarkEntry.js';
import { AcademicYear } from '../models/AcademicYear.js';
import { Semester } from '../models/Semester.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { assertObjectId } from '../utils/validators.js';
import { logAudit } from '../utils/audit.js';

export const listStudents = asyncHandler(async (req, res) => {
  const {
    academicYear,
    semester,
    department,
    className,
    status,
    search = '',
    page = '1',
    limit = '100',
  } = req.query;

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
  if (status && status !== 'all') filter.status = status;

  if (search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ registerNumber: regex }, { name: regex }, { email: regex }, { className: regex }];
  }

  // Staff can see students belonging to classes/departments of subjects assigned to them
  if (req.user.role === 'staff' && req.query.scope !== 'all') {
    const assignedSubjects = await Subject.find({ assignedStaff: req.user._id }).lean();
    if (assignedSubjects.length === 0) {
      return res.json({
        success: true,
        data: [],
        pagination: { page: 1, limit: Number(limit), total: 0, totalPages: 0 },
      });
    }
    const classOr = assignedSubjects.map((s) => ({
      academicYear: s.academicYear,
      semester: s.semester,
      department: s.department,
      className: s.className,
    }));
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: classOr }];
      delete filter.$or;
    } else {
      filter.$or = classOr;
    }
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(500, Math.max(1, Number(limit) || 100));
  const skip = (pageNum - 1) * limitNum;

  const [students, total] = await Promise.all([
    Student.find(filter)
      .populate('academicYear', 'name isCurrent')
      .populate('semester', 'name number term isCurrent')
      .sort({ registerNumber: 1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Student.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: students,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

export const getStudentByRegister = asyncHandler(async (req, res) => {
  const { registerNumber } = req.params;
  const { academicYear, semester } = req.query;

  const filter = { registerNumber: registerNumber.trim().toUpperCase() };
  if (academicYear && academicYear !== 'all') {
    assertObjectId(academicYear, 'academic year ID');
    filter.academicYear = academicYear;
  }
  if (semester && semester !== 'all') {
    assertObjectId(semester, 'semester ID');
    filter.semester = semester;
  }

  const students = await Student.find(filter)
    .populate('academicYear', 'name isCurrent')
    .populate('semester', 'name number term isCurrent')
    .sort({ createdAt: -1 })
    .lean();

  if (students.length === 0) {
    throw new AppError(`No student found with register number ${registerNumber.toUpperCase()}.`, 404);
  }

  res.json({ success: true, data: students });
});

export const getStudentFiltersMeta = asyncHandler(async (req, res) => {
  const baseFilter = {};
  if (req.query.academicYear && req.query.academicYear !== 'all') {
    assertObjectId(req.query.academicYear, 'academic year ID');
    baseFilter.academicYear = req.query.academicYear;
  }
  if (req.query.semester && req.query.semester !== 'all') {
    assertObjectId(req.query.semester, 'semester ID');
    baseFilter.semester = req.query.semester;
  }

  if (req.user.role === 'staff') {
    const subjects = await Subject.find({ assignedStaff: req.user._id, ...baseFilter }).lean();
    const departments = [...new Set(subjects.map((s) => s.department))].sort();
    const classes = [...new Set(subjects.map((s) => s.className))].sort();
    return res.json({ success: true, data: { departments, classes } });
  }

  const [departments, classes] = await Promise.all([
    Student.distinct('department', baseFilter),
    Student.distinct('className', baseFilter),
  ]);
  const [subDepts, subClasses] = await Promise.all([
    Subject.distinct('department', baseFilter),
    Subject.distinct('className', baseFilter),
  ]);

  res.json({
    success: true,
    data: {
      departments: [...new Set([...departments, ...subDepts])].filter(Boolean).sort(),
      classes: [...new Set([...classes, ...subClasses])].filter(Boolean).sort(),
    },
  });
});

export const createStudent = asyncHandler(async (req, res) => {
  const payload = {
    ...req.body,
    registerNumber: req.body.registerNumber.trim().toUpperCase(),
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

  const student = await Student.create(payload);

  await logAudit({
    req,
    entityType: 'student',
    entityId: student._id,
    action: 'CREATE',
    description: `Added student ${student.registerNumber} - ${student.name} (${student.className})`,
    student: student._id,
    academicYear: student.academicYear,
    semester: student.semester,
  });

  const populated = await Student.findById(student._id)
    .populate('academicYear', 'name isCurrent')
    .populate('semester', 'name number term isCurrent');

  res.status(201).json({
    success: true,
    message: 'Student added successfully.',
    data: populated,
  });
});

export const updateStudent = asyncHandler(async (req, res) => {
  const id = assertObjectId(req.params.id, 'student ID');
  const student = await Student.findById(id);
  if (!student) throw new AppError('Student not found.', 404);

  const updates = { ...req.body, registerNumber: req.body.registerNumber.trim().toUpperCase() };
  const sem = await Semester.findById(updates.semester);
  if (!sem) throw new AppError('Semester not found.', 404);
  if (sem.academicYear.toString() !== updates.academicYear.toString()) {
    throw new AppError('Selected semester does not belong to the selected academic year.', 400);
  }

  Object.assign(student, updates);
  await student.save();

  await logAudit({
    req,
    entityType: 'student',
    entityId: student._id,
    action: 'UPDATE',
    description: `Updated student ${student.registerNumber} - ${student.name}`,
    student: student._id,
    academicYear: student.academicYear,
    semester: student.semester,
  });

  const populated = await Student.findById(student._id)
    .populate('academicYear', 'name isCurrent')
    .populate('semester', 'name number term isCurrent');

  res.json({
    success: true,
    message: 'Student updated successfully.',
    data: populated,
  });
});

export const deleteStudent = asyncHandler(async (req, res) => {
  const id = assertObjectId(req.params.id, 'student ID');
  const student = await Student.findById(id);
  if (!student) throw new AppError('Student not found.', 404);

  const markCount = await MarkEntry.countDocuments({ student: id });
  if (markCount > 0 && req.query.force !== 'true') {
    throw new AppError(
      `This student has ${markCount} mark record(s). Confirm deletion to remove associated marks as well.`,
      400
    );
  }

  await MarkEntry.deleteMany({ student: id });
  await Student.findByIdAndDelete(id);

  await logAudit({
    req,
    entityType: 'student',
    entityId: student._id,
    action: 'DELETE',
    description: `Deleted student ${student.registerNumber} - ${student.name} and ${markCount} mark record(s)`,
    academicYear: student.academicYear,
    semester: student.semester,
  });

  res.json({
    success: true,
    message: 'Student deleted successfully.',
  });
});

