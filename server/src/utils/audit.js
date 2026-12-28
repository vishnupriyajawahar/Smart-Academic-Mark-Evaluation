import { AuditLog } from '../models/AuditLog.js';

export function getClientIp(req) {
  if (!req) return '';
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || '';
}

export async function logAudit({
  req = null,
  user = null,
  entityType,
  entityId = null,
  action,
  description,
  student = null,
  subject = null,
  academicYear = null,
  semester = null,
  changes = [],
  reason = '',
}) {
  try {
    const actor = user || req?.user || null;
    await AuditLog.create({
      entityType,
      entityId,
      action,
      description,
      performedBy: actor?._id || actor?.id || null,
      performedByName: actor?.name || 'System',
      performedByRole: actor?.role || 'system',
      student,
      subject,
      academicYear,
      semester,
      changes,
      reason,
      ipAddress: getClientIp(req),
    });
  } catch (err) {
    // Audit logging should not crash the primary operation, but log loudly.
    console.error('Failed to write audit log:', err.message);
  }
}

const COMPONENT_LABELS = {
  cia1: 'CIA 1',
  cia2: 'CIA 2',
  cia3: 'CIA 3',
  assignment1: 'Assignment 1',
  assignment2: 'Assignment 2',
  seminar: 'Seminar',
  modelExam: 'Model Exam',
};

export function diffMarkComponents(
  oldComponents = {},
  newComponents = {},
  oldFinal = null,
  newFinal = null,
  oldPractical = undefined,
  newPractical = undefined
) {
  const changes = [];
  for (const [key, label] of Object.entries(COMPONENT_LABELS)) {
    const prev = oldComponents?.[key] ?? null;
    const next = newComponents?.[key] ?? null;
    if (prev !== next) {
      changes.push({
        field: `components.${key}`,
        label,
        oldValue: prev,
        newValue: next,
      });
    }
  }
  if (oldFinal !== null && newFinal !== null && oldFinal !== newFinal) {
    changes.push({
      field: 'calculated.finalInternal',
      label: 'Final Internal (/25)',
      oldValue: Number(oldFinal).toFixed(2),
      newValue: Number(newFinal).toFixed(2),
    });
  }
  if (oldPractical !== undefined && newPractical !== undefined && oldPractical !== newPractical) {
    changes.push({
      field: 'practicalMarks',
      label: 'Practical (/40)',
      oldValue: oldPractical === null ? null : Number(oldPractical).toFixed(2),
      newValue: newPractical === null ? null : Number(newPractical).toFixed(2),
    });
  }
  return changes;
}

