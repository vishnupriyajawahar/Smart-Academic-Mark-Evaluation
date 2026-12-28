import { User } from '../models/User.js';
import { Student } from '../models/Student.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { assertObjectId } from '../utils/validators.js';
import { logAudit } from '../utils/audit.js';
import { generateDefaultStudentPassword } from '../utils/studentPassword.js';

export const listStudentAccounts = asyncHandler(async (req, res) => {
  const { search = '' } = req.query;

  const studentRecords = await Student.find()
    .populate('academicYear', 'name isCurrent')
    .populate('semester', 'name number isCurrent')
    .sort({ registerNumber: 1, createdAt: -1 })
    .lean();

  // Deduplicate by registerNumber, preferring newest enrollment
  const byReg = new Map();
  for (const s of studentRecords) {
    const key = s.registerNumber.toUpperCase();
    if (!byReg.has(key)) {
      byReg.set(key, s);
    }
  }

  const accounts = await User.find({ role: 'student' }).lean();
  const accountByReg = new Map(
    accounts
      .filter((a) => a.registerNumber)
      .map((a) => [a.registerNumber.toUpperCase(), a])
  );

  let rows = [...byReg.values()].map((stu) => {
    const acc = accountByReg.get(stu.registerNumber.toUpperCase()) || null;
    return {
      registerNumber: stu.registerNumber,
      name: stu.name,
      department: stu.department,
      className: stu.className,
      studentEmail: stu.email || '',
      latestAcademicYear: stu.academicYear?.name || '',
      latestSemester: stu.semester?.name || '',
      account: acc
        ? {
            _id: acc._id,
            email: acc.email,
            isActive: acc.isActive,
            mustChangePassword: Boolean(acc.mustChangePassword),
            lastLoginAt: acc.lastLoginAt,
            createdAt: acc.createdAt,
          }
        : null,
    };
  });

  if (search.trim()) {
    const q = search.trim().toLowerCase();
    rows = rows.filter(
      (r) =>
        r.registerNumber.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q) ||
        r.className.toLowerCase().includes(q)
    );
  }

  res.json({ success: true, data: rows });
});

export const createStudentAccount = asyncHandler(async (req, res) => {
  const regNo = req.body.registerNumber.trim().toUpperCase();
  const { password, email, isActive } = req.body;

  const student = await Student.findOne({ registerNumber: regNo }).sort({ createdAt: -1 }).lean();
  if (!student) {
    throw new AppError(
      `No student record exists with Register Number "${regNo}". Add the student first.`,
      404
    );
  }

  const existing = await User.findOne({ registerNumber: regNo });
  if (existing) {
    throw new AppError(
      `A portal login account already exists for ${regNo}. Use password reset instead.`,
      409
    );
  }

  // Always default to <Last 2 digits of Register Number>@EASC when password is not explicitly supplied
  const initialPassword =
    password && password.trim()
      ? password.trim()
      : generateDefaultStudentPassword(regNo);

  const derivedEmail = (
    email?.trim() ||
    student.email?.trim() ||
    `${regNo.toLowerCase()}@student.campusmarks.local`
  ).toLowerCase();

  const emailTaken = await User.exists({ email: derivedEmail });
  const finalEmail = emailTaken
    ? `${regNo.toLowerCase()}.${Date.now()}@student.campusmarks.local`
    : derivedEmail;

  const passwordHash = await User.hashPassword(initialPassword);
  const created = await User.create({
    name: student.name,
    email: finalEmail,
    registerNumber: regNo,
    department: student.department,
    designation: 'Student',
    phone: student.phone || '',
    role: 'student',
    passwordHash,
    isActive: isActive !== false,
    mustChangePassword: true,
  });

  await logAudit({
    req,
    entityType: 'student_account',
    entityId: created._id,
    action: 'CREATE',
    description: `Created Student Portal login account for ${regNo} (${student.name}) with default password policy (first-login change required)`,
    student: student._id,
  });

  res.status(201).json({
    success: true,
    message: `Student login account created for ${regNo}. Student must change the default password on first login.`,
    data: created.toJSON(),
  });
});

export const generateDefaultStudentAccounts = asyncHandler(async (req, res) => {
  const studentRecords = await Student.find().sort({ registerNumber: 1, createdAt: -1 }).lean();
  const byReg = new Map();
  for (const s of studentRecords) {
    const key = s.registerNumber.toUpperCase();
    if (!byReg.has(key)) byReg.set(key, s);
  }

  let createdCount = 0;
  let skippedCount = 0;
  const errors = [];

  for (const student of byReg.values()) {
    const regNo = student.registerNumber.toUpperCase();
    const exists = await User.exists({ registerNumber: regNo });
    if (exists) {
      skippedCount += 1;
      continue;
    }
    try {
      const defaultPwd = generateDefaultStudentPassword(regNo);
      const passwordHash = await User.hashPassword(defaultPwd);
      const baseEmail = (
        student.email?.trim() || `${regNo.toLowerCase()}@student.campusmarks.local`
      ).toLowerCase();
      const emailTaken = await User.exists({ email: baseEmail });
      const finalEmail = emailTaken
        ? `${regNo.toLowerCase()}.${Date.now()}@student.campusmarks.local`
        : baseEmail;

      await User.create({
        name: student.name,
        email: finalEmail,
        registerNumber: regNo,
        department: student.department,
        designation: 'Student',
        phone: student.phone || '',
        role: 'student',
        passwordHash,
        isActive: true,
        mustChangePassword: true,
      });
      createdCount += 1;
    } catch (err) {
      errors.push(`${regNo}: ${err.message}`);
    }
  }

  if (createdCount > 0) {
    await logAudit({
      req,
      entityType: 'student_account',
      action: 'CREATE',
      description: `Generated default Student Portal accounts for ${createdCount} student(s) (format: last 2 digits + @EASC; first-login change required)`,
    });
  }

  res.json({
    success: true,
    message: `Created ${createdCount} default student account(s). Skipped ${skippedCount} existing account(s).`,
    data: { createdCount, skippedCount, errors },
  });
});

export const updateStudentAccount = asyncHandler(async (req, res) => {
  const id = assertObjectId(req.params.id, 'student account ID');
  const user = await User.findOne({ _id: id, role: 'student' }).select('+passwordHash');
  if (!user) throw new AppError('Student portal account not found.', 404);

  const updates = req.body;
  const changes = [];

  if (updates.email && updates.email.trim()) {
    const nextEmail = updates.email.trim().toLowerCase();
    if (nextEmail !== user.email) {
      changes.push({ field: 'email', label: 'Email', oldValue: user.email, newValue: nextEmail });
      user.email = nextEmail;
    }
  }
  if (updates.isActive !== undefined && updates.isActive !== user.isActive) {
    changes.push({
      field: 'isActive',
      label: 'Account Status',
      oldValue: user.isActive ? 'Active' : 'Inactive',
      newValue: updates.isActive ? 'Active' : 'Inactive',
    });
    user.isActive = updates.isActive;
  }
  if (updates.resetToDefault) {
    const defaultPwd = generateDefaultStudentPassword(user.registerNumber);
    user.passwordHash = await User.hashPassword(defaultPwd);
    user.mustChangePassword = true;
    changes.push({
      field: 'password',
      label: 'Password',
      oldValue: '***',
      newValue: 'Reset to default (@EASC format; change required)',
    });
  } else if (updates.password && updates.password.trim()) {
    user.passwordHash = await User.hashPassword(updates.password.trim());
    user.mustChangePassword = true;
    changes.push({
      field: 'password',
      label: 'Password',
      oldValue: '***',
      newValue: 'Reset by Admin (change required)',
    });
  }

  await user.save();

  await logAudit({
    req,
    entityType: 'student_account',
    entityId: user._id,
    action: 'UPDATE',
    description: `Updated Student Portal account for ${user.registerNumber} (${user.name})`,
    changes,
  });

  res.json({
    success: true,
    message: updates.resetToDefault
      ? `Password reset to default format for ${user.registerNumber}. Password change required on next login.`
      : `Student account updated for ${user.registerNumber}.`,
    data: user.toJSON(),
  });
});

export const deleteStudentAccount = asyncHandler(async (req, res) => {
  const id = assertObjectId(req.params.id, 'student account ID');
  const user = await User.findOne({ _id: id, role: 'student' });
  if (!user) throw new AppError('Student portal account not found.', 404);

  await User.findByIdAndDelete(id);

  await logAudit({
    req,
    entityType: 'student_account',
    entityId: user._id,
    action: 'DELETE',
    description: `Removed Student Portal login account for ${user.registerNumber} (${user.name})`,
  });

  res.json({
    success: true,
    message: `Student login account removed for ${user.registerNumber}. Academic records were preserved.`,
  });
});

