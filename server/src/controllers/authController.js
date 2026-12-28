import crypto from 'node:crypto';
import { User } from '../models/User.js';
import { Student } from '../models/Student.js';
import { signToken } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { logAudit } from '../utils/audit.js';
import { generateDefaultStudentPassword } from '../utils/studentPassword.js';

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const identifier = email.trim();
  const escaped = identifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  let user = null;
  if (identifier.includes('@')) {
    // Email login (Admin & Staff) — case-insensitive exact match
    user = await User.findOne({
      email: { $regex: `^${escaped}$`, $options: 'i' },
    }).select('+passwordHash');
  } else {
    // Admin ID (employeeId) login — restricted strictly to Admin accounts
    user = await User.findOne({
      role: 'admin',
      employeeId: { $regex: `^${escaped}$`, $options: 'i' },
    }).select('+passwordHash');
  }

  if (!user) {
    throw new AppError('Invalid email / Admin ID or password.', 401);
  }

  if (user.role === 'student') {
    throw new AppError(
      'Student accounts must sign in through the Student Portal using Register Number.',
      403
    );
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Contact the administrator.', 403);
  }

  if (!user.passwordHash || typeof user.passwordHash !== 'string') {
    throw new AppError(
      'Account password hash is missing. Ensure the account was created with bcrypt hashing (passwordHash field).',
      401
    );
  }

  if (
    user.role === 'admin' &&
    !/^\$2[aby]\$\d{2}\$/.test(user.passwordHash)
  ) {
    throw new AppError(
      'Admin account passwordHash is not a valid bcrypt hash. Re-save or reset the password through Staff Management.',
      401
    );
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signToken(user);

  await logAudit({
    req,
    user,
    entityType: 'auth',
    entityId: user._id,
    action: 'LOGIN',
    description: `${user.name} (${user.role}) signed in`,
  });

  res.json({
    success: true,
    message: 'Login successful',
    data: {
      token,
      user: user.toJSON(),
    },
  });
});

function constantTimeEqual(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export const studentLogin = asyncHandler(async (req, res) => {
  const regNo = req.body.registerNumber.trim().toUpperCase();
  const submittedPassword = String(req.body.password || '').trim();

  // 1. Validate Register Number against actual Student records in MongoDB
  const student = await Student.findOne({ registerNumber: regNo, status: 'active' })
    .sort({ createdAt: -1 })
    .lean();

  if (!student) {
    throw new AppError('Invalid register number or password.', 401);
  }

  // 2. Automatically derive and verify the fixed default password (<last 2 digits>@EASC)
  let expectedPassword;
  try {
    expectedPassword = generateDefaultStudentPassword(regNo);
  } catch {
    throw new AppError('Invalid register number format for student login.', 400);
  }

  if (!constantTimeEqual(submittedPassword, expectedPassword)) {
    throw new AppError('Invalid register number or password.', 401);
  }

  // 3. Auto-create or sync the linked User record (no Admin pre-approval needed, no password change required)
  let user = await User.findOne({ registerNumber: regNo, role: 'student' }).select('+passwordHash');

  if (!user) {
    const baseEmail = (
      student.email?.trim() || `${regNo.toLowerCase()}@student.campusmarks.local`
    ).toLowerCase();
    const emailTaken = await User.exists({ email: baseEmail });
    const finalEmail = emailTaken
      ? `${regNo.toLowerCase()}@student.campusmarks.local`
      : baseEmail;

    const passwordHash = await User.hashPassword(expectedPassword);
    user = await User.create({
      name: student.name,
      email: finalEmail,
      registerNumber: regNo,
      department: student.department,
      designation: 'Student',
      phone: student.phone || '',
      role: 'student',
      passwordHash,
      isActive: true,
      mustChangePassword: false,
      lastLoginAt: new Date(),
    });
  } else {
    user.name = student.name;
    user.department = student.department;
    user.isActive = true;
    user.mustChangePassword = false;
    user.lastLoginAt = new Date();
    await user.save();
  }

  const token = signToken(user);

  await logAudit({
    req,
    user,
    entityType: 'auth',
    entityId: user._id,
    action: 'LOGIN',
    description: `Student ${user.registerNumber} (${user.name}) signed in to Student Portal`,
    student: student._id,
  });

  res.json({
    success: true,
    message: 'Student login successful',
    data: {
      token,
      user: user.toJSON(),
    },
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: { user: req.user.toJSON() },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword || newPassword.length < 6) {
    throw new AppError('Provide your current password and a new password (min 6 characters).', 400);
  }

  const user = await User.findById(req.user._id).select('+passwordHash');
  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new AppError('Current password is incorrect.', 400);
  }

  if (user.mustChangePassword && newPassword === currentPassword) {
    throw new AppError(
      'Please choose a new password different from your default password.',
      400
    );
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.mustChangePassword = false;
  await user.save();

  await logAudit({
    req,
    entityType: user.role === 'student' ? 'student_account' : 'staff',
    entityId: user._id,
    action: 'UPDATE',
    description: `${user.name}${user.registerNumber ? ` (${user.registerNumber})` : ''} updated their account password`,
  });

  res.json({
    success: true,
    message: 'Password updated successfully.',
    data: { mustChangePassword: false },
  });
});

