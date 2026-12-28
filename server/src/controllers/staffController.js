import { User } from '../models/User.js';
import { Subject } from '../models/Subject.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { assertObjectId } from '../utils/validators.js';
import { logAudit } from '../utils/audit.js';

export const listStaff = asyncHandler(async (req, res) => {
  const { search = '', department = '', role = '', activeOnly = '' } = req.query;
  // Strictly exclude student accounts from Staff Management
  const filter = { role: { $in: ['admin', 'staff'] } };

  if (department && department !== 'all') filter.department = department;
  if (role && ['admin', 'staff'].includes(role)) filter.role = role;
  if (activeOnly === 'true') filter.isActive = true;
  if (search.trim()) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { employeeId: regex }, { department: regex }];
  }

  const users = await User.find(filter).sort({ role: 1, name: 1 }).lean();

  // Attach assigned subject counts
  const counts = await Subject.aggregate([
    { $match: { assignedStaff: { $ne: null } } },
    { $group: { _id: '$assignedStaff', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));

  const data = users.map((u) => {
    const copy = { ...u };
    delete copy.passwordHash;
    copy.assignedSubjectCount = countMap.get(u._id.toString()) || 0;
    return copy;
  });

  res.json({ success: true, data });
});

export const createStaff = asyncHandler(async (req, res) => {
  const { name, email, employeeId, department, designation, phone, role, password, isActive } =
    req.body;

  const passwordHash = await User.hashPassword(password);
  const payload = {
    name,
    email: email.toLowerCase(),
    department,
    designation,
    phone,
    role,
    passwordHash,
    isActive,
  };
  if (employeeId && employeeId.trim()) {
    payload.employeeId = employeeId.trim().toUpperCase();
  }

  const created = await User.create(payload);

  await logAudit({
    req,
    entityType: 'staff',
    entityId: created._id,
    action: 'CREATE',
    description: `Created ${role} account for ${created.name} (${created.email})`,
  });

  res.status(201).json({
    success: true,
    message: 'User account created successfully.',
    data: created.toJSON(),
  });
});

export const updateStaff = asyncHandler(async (req, res) => {
  const id = assertObjectId(req.params.id, 'staff ID');
  const user = await User.findById(id).select('+passwordHash');
  if (!user) throw new AppError('User account not found.', 404);

  const updates = req.body;
  if (updates.name !== undefined) user.name = updates.name;
  if (updates.email !== undefined) user.email = updates.email.toLowerCase();
  if (updates.employeeId !== undefined) {
    user.employeeId = updates.employeeId ? updates.employeeId.trim().toUpperCase() : undefined;
  }
  if (updates.department !== undefined) user.department = updates.department;
  if (updates.designation !== undefined) user.designation = updates.designation;
  if (updates.phone !== undefined) user.phone = updates.phone;
  if (updates.role !== undefined) {
    if (user._id.toString() === req.user._id.toString() && updates.role !== 'admin') {
      throw new AppError('You cannot remove your own admin role.', 400);
    }
    user.role = updates.role;
  }
  if (updates.isActive !== undefined) {
    if (user._id.toString() === req.user._id.toString() && !updates.isActive) {
      throw new AppError('You cannot deactivate your own account.', 400);
    }
    user.isActive = updates.isActive;
  }
  if (updates.password && updates.password.trim()) {
    user.passwordHash = await User.hashPassword(updates.password.trim());
  }

  await user.save();

  await logAudit({
    req,
    entityType: 'staff',
    entityId: user._id,
    action: 'UPDATE',
    description: `Updated account details for ${user.name} (${user.email})`,
  });

  res.json({
    success: true,
    message: 'User account updated successfully.',
    data: user.toJSON(),
  });
});

export const deleteStaff = asyncHandler(async (req, res) => {
  const id = assertObjectId(req.params.id, 'staff ID');
  if (id === req.user._id.toString()) {
    throw new AppError('You cannot delete your own account.', 400);
  }

  const user = await User.findById(id);
  if (!user) throw new AppError('User account not found.', 404);

  // Unassign subjects handled by this staff member
  await Subject.updateMany({ assignedStaff: user._id }, { $set: { assignedStaff: null } });
  await User.findByIdAndDelete(id);

  await logAudit({
    req,
    entityType: 'staff',
    entityId: user._id,
    action: 'DELETE',
    description: `Deleted user account ${user.name} (${user.email})`,
  });

  res.json({
    success: true,
    message: 'User account deleted and assigned subjects unassigned.',
  });
});

