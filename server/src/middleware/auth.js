import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Subject } from '../models/Subject.js';
import { AppError, asyncHandler } from '../utils/errors.js';

export function signToken(user) {
  const normalizedRole = String(user.role || '').trim().toLowerCase();
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: normalizedRole,
      email: user.email,
      ...(user.registerNumber ? { registerNumber: user.registerNumber } : {}),
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || '';
  let token = null;

  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }

  if (!token) {
    throw new AppError('Authentication required. Please log in.', 401);
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AppError('Session expired. Please log in again.', 401);
    }
    throw new AppError('Invalid authentication token.', 401);
  }

  const user = await User.findById(decoded.sub);
  if (!user || !user.isActive) {
    throw new AppError('User account not found or deactivated.', 401);
  }

  // Normalize role defensively against casing/whitespace from manual DB edits
  user.role = String(user.role || '').trim().toLowerCase();
  req.user = user;
  next();
});

export function authorize(...roles) {
  const allowedRoles = roles.map((r) => String(r).trim().toLowerCase());
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    const currentRole = String(req.user.role || '').trim().toLowerCase();
    if (!allowedRoles.includes(currentRole)) {
      return next(
        new AppError(
          `You do not have permission to perform this action. Active role is "${currentRole || 'unknown'}"; required: ${allowedRoles.join(' or ')}.`,
          403
        )
      );
    }
    return next();
  };
}

/**
 * Ensures the requesting user is either an admin or the staff assigned to the subject.
 */
export async function ensureSubjectAccess(user, subjectId) {
  const subject = await Subject.findById(subjectId)
    .populate('academicYear', 'name isCurrent isActive')
    .populate('semester', 'name number term isCurrent isActive')
    .populate('assignedStaff', 'name email employeeId department designation');

  if (!subject) {
    throw new AppError('Subject not found.', 404);
  }

  if (user.role === 'admin') {
    return subject;
  }

  const assignedId = subject.assignedStaff?._id?.toString() || subject.assignedStaff?.toString();
  if (!assignedId || assignedId !== user._id.toString()) {
    throw new AppError('You are not assigned to this subject.', 403);
  }

  return subject;
}

