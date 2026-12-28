import { User } from '../models/User.js';
import { AcademicYear } from '../models/AcademicYear.js';
import { Semester } from '../models/Semester.js';
import { Student } from '../models/Student.js';
import { Subject } from '../models/Subject.js';
import { MarkEntry } from '../models/MarkEntry.js';
import { AuditLog } from '../models/AuditLog.js';
import { Settings } from '../models/Settings.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { logAudit } from '../utils/audit.js';

export const getBackupStats = asyncHandler(async (_req, res) => {
  const [users, academicYears, semesters, students, subjects, marks, auditLogs] =
    await Promise.all([
      User.countDocuments(),
      AcademicYear.countDocuments(),
      Semester.countDocuments(),
      Student.countDocuments(),
      Subject.countDocuments(),
      MarkEntry.countDocuments(),
      AuditLog.countDocuments(),
    ]);

  const lastBackup = await AuditLog.findOne({ action: 'BACKUP_EXPORT' })
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    data: {
      counts: { users, academicYears, semesters, students, subjects, marks, auditLogs },
      lastExportedAt: lastBackup?.createdAt || null,
      lastExportedBy: lastBackup?.performedByName || null,
    },
  });
});

export const exportBackup = asyncHandler(async (req, res) => {
  const [users, academicYears, semesters, students, subjects, marks, auditLogs, settings] =
    await Promise.all([
      User.find().select('+passwordHash').lean(),
      AcademicYear.find().lean(),
      Semester.find().lean(),
      Student.find().lean(),
      Subject.find().lean(),
      MarkEntry.find().lean(),
      AuditLog.find().lean(),
      Settings.find().lean(),
    ]);

  const payload = {
    meta: {
      app: 'College Internal Marks Management System',
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      exportedBy: req.user.email,
      counts: {
        users: users.length,
        academicYears: academicYears.length,
        semesters: semesters.length,
        students: students.length,
        subjects: subjects.length,
        marks: marks.length,
        auditLogs: auditLogs.length,
        settings: settings.length,
      },
    },
    collections: {
      settings,
      users,
      academicYears,
      semesters,
      students,
      subjects,
      marks,
      auditLogs,
    },
  };

  await logAudit({
    req,
    entityType: 'backup',
    action: 'BACKUP_EXPORT',
    description: `Exported full JSON database backup (${students.length} students, ${marks.length} mark records)`,
  });

  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  res.setHeader('Content-Type', 'application/json');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="cims_backup_${stamp}.json"`
  );
  res.send(JSON.stringify(payload, null, 2));
});

async function upsertDocs(Model, docs = []) {
  let count = 0;
  for (const doc of docs) {
    if (!doc || !doc._id) continue;
    await Model.findByIdAndUpdate(doc._id, doc, { upsert: true, runValidators: false, new: true });
    count += 1;
  }
  return count;
}

export const restoreBackup = asyncHandler(async (req, res) => {
  const { backup, mode = 'merge' } = req.body || {};
  if (!backup || typeof backup !== 'object' || !backup.collections) {
    throw new AppError('Invalid backup file format. Missing collections object.', 400);
  }
  if (!['merge', 'replace'].includes(mode)) {
    throw new AppError('Restore mode must be either "merge" or "replace".', 400);
  }

  const cols = backup.collections;
  const restoredCounts = {};

  if (mode === 'replace') {
    await Promise.all([
      MarkEntry.deleteMany({}),
      Subject.deleteMany({}),
      Student.deleteMany({}),
      Semester.deleteMany({}),
      AcademicYear.deleteMany({}),
      Settings.deleteMany({}),
    ]);

    // Preserve current admin account so the administrator cannot accidentally lock themselves out
    const currentAdmin = await User.findById(req.user._id).select('+passwordHash').lean();

    if (Array.isArray(cols.users) && cols.users.length > 0) {
      await User.deleteMany({});
      await User.insertMany(cols.users, { ordered: false }).catch(() => {});
      if (currentAdmin) {
        await User.findByIdAndUpdate(currentAdmin._id, currentAdmin, { upsert: true });
      }
      restoredCounts.users = await User.countDocuments();
    }
    if (Array.isArray(cols.settings) && cols.settings.length > 0) {
      await Settings.insertMany(cols.settings, { ordered: false }).catch(() => {});
      restoredCounts.settings = cols.settings.length;
    }
    if (Array.isArray(cols.academicYears) && cols.academicYears.length > 0) {
      await AcademicYear.insertMany(cols.academicYears, { ordered: false });
      restoredCounts.academicYears = cols.academicYears.length;
    }
    if (Array.isArray(cols.semesters) && cols.semesters.length > 0) {
      await Semester.insertMany(cols.semesters, { ordered: false });
      restoredCounts.semesters = cols.semesters.length;
    }
    if (Array.isArray(cols.students) && cols.students.length > 0) {
      await Student.insertMany(cols.students, { ordered: false });
      restoredCounts.students = cols.students.length;
    }
    if (Array.isArray(cols.subjects) && cols.subjects.length > 0) {
      await Subject.insertMany(cols.subjects, { ordered: false });
      restoredCounts.subjects = cols.subjects.length;
    }
    if (Array.isArray(cols.marks) && cols.marks.length > 0) {
      await MarkEntry.insertMany(cols.marks, { ordered: false });
      restoredCounts.marks = cols.marks.length;
    }
    if (Array.isArray(cols.auditLogs) && cols.auditLogs.length > 0) {
      await AuditLog.deleteMany({});
      await AuditLog.insertMany(cols.auditLogs, { ordered: false }).catch(() => {});
      restoredCounts.auditLogs = cols.auditLogs.length;
    }
  } else {
    restoredCounts.settings = await upsertDocs(Settings, cols.settings);
    restoredCounts.users = await upsertDocs(User, cols.users);
    restoredCounts.academicYears = await upsertDocs(AcademicYear, cols.academicYears);
    restoredCounts.semesters = await upsertDocs(Semester, cols.semesters);
    restoredCounts.students = await upsertDocs(Student, cols.students);
    restoredCounts.subjects = await upsertDocs(Subject, cols.subjects);
    restoredCounts.marks = await upsertDocs(MarkEntry, cols.marks);
    restoredCounts.auditLogs = await upsertDocs(AuditLog, cols.auditLogs);
  }

  await logAudit({
    req,
    entityType: 'backup',
    action: 'BACKUP_RESTORE',
    description: `Restored database backup (${mode} mode): ${restoredCounts.students || 0} students, ${restoredCounts.marks || 0} marks`,
  });

  res.json({
    success: true,
    message: `Database restored successfully (${mode} mode).`,
    data: { restoredCounts },
  });
});

