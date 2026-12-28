import { MarkEntry } from '../models/MarkEntry.js';
import { Student } from '../models/Student.js';
import { Subject } from '../models/Subject.js';
import { Settings } from '../models/Settings.js';
import { ensureSubjectAccess } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { assertObjectId } from '../utils/validators.js';
import { diffMarkComponents, logAudit } from '../utils/audit.js';
import {
  calculateInternalMarks,
  DEFAULT_ASSESSMENT_RULES,
  roundNumber,
  validateComponentMarks,
} from '../utils/marksCalculator.js';

export const PRACTICAL_MAX_MARKS = 40;

function isLabSubjectType(subject) {
  return String(subject?.subjectType || '').trim().toLowerCase() === 'lab';
}

function validatePracticalMark(rawVal, isLabSubject) {
  if (!isLabSubject) {
    return { isValid: true, value: null, error: null };
  }
  if (rawVal === undefined || rawVal === null || rawVal === '') {
    return { isValid: true, value: null, error: null };
  }
  const num = Number(rawVal);
  if (typeof rawVal === 'boolean' || Number.isNaN(num) || !Number.isFinite(num)) {
    return { isValid: false, value: null, error: 'Practical Marks must be a valid number.' };
  }
  if (num < 0) {
    return { isValid: false, value: null, error: 'Practical Marks cannot be negative.' };
  }
  if (num > PRACTICAL_MAX_MARKS) {
    return {
      isValid: false,
      value: null,
      error: `Practical Marks cannot exceed ${PRACTICAL_MAX_MARKS}.`,
    };
  }
  return { isValid: true, value: roundNumber(num, 2, 'half_up'), error: null };
}

async function getActiveSettings() {
  const settings = await Settings.findOne({ key: 'default' }).lean();
  if (!settings) {
    return {
      allowStaffEditAfterSubmit: true,
      requireReasonForSubmittedEdit: true,
      assessmentRules: DEFAULT_ASSESSMENT_RULES,
    };
  }
  return settings;
}

export const getSubjectSheet = asyncHandler(async (req, res) => {
  const subjectId = assertObjectId(req.params.subjectId, 'subject ID');
  const subject = await ensureSubjectAccess(req.user, subjectId);
  const settings = await getActiveSettings();

  const students = await Student.find({
    academicYear: subject.academicYear._id,
    semester: subject.semester._id,
    department: subject.department,
    className: subject.className,
    status: 'active',
  })
    .sort({ registerNumber: 1 })
    .lean();

  const existingMarks = await MarkEntry.find({ subject: subject._id })
    .populate('updatedBy', 'name role')
    .populate('submittedBy', 'name role')
    .lean();

  const markMap = new Map(existingMarks.map((m) => [m.student.toString(), m]));

  const rows = students.map((student) => {
    const entry = markMap.get(student._id.toString());
    if (entry) {
      return {
        student,
        markEntryId: entry._id,
        components: entry.components,
        practicalMarks: entry.practicalMarks ?? null,
        calculated: entry.calculated,
        status: entry.status,
        remarks: entry.remarks || '',
        updatedAt: entry.updatedAt,
        updatedBy: entry.updatedBy,
        submittedAt: entry.submittedAt,
        submittedBy: entry.submittedBy,
      };
    }

    const emptyComponents = {
      cia1: null,
      cia2: null,
      cia3: null,
      assignment1: null,
      assignment2: null,
      seminar: null,
      modelExam: null,
    };
    return {
      student,
      markEntryId: null,
      components: emptyComponents,
      practicalMarks: null,
      calculated: calculateInternalMarks(emptyComponents, settings.assessmentRules),
      status: 'draft',
      remarks: '',
      updatedAt: null,
      updatedBy: null,
      submittedAt: null,
      submittedBy: null,
    };
  });

  // Compute subject sheet summary
  const isLab = isLabSubjectType(subject);
  const dp = settings.assessmentRules.decimalPlaces || 2;
  const enteredRows = isLab
    ? rows.filter((r) => r.practicalMarks !== null && r.practicalMarks !== undefined)
    : rows.filter((r) => r.markEntryId && r.calculated.missingComponents.length < 7);
  const finals = enteredRows.map((r) => r.calculated.finalInternal);
  const avg = finals.length ? finals.reduce((a, b) => a + b, 0) / finals.length : 0;
  const practicalValues = rows
    .map((r) => r.practicalMarks)
    .filter((v) => v !== null && v !== undefined && Number.isFinite(Number(v)))
    .map(Number);
  const practicalAvg = practicalValues.length
    ? practicalValues.reduce((a, b) => a + b, 0) / practicalValues.length
    : 0;

  res.json({
    success: true,
    data: {
      subject,
      rules: settings.assessmentRules,
      allowStaffEditAfterSubmit: settings.allowStaffEditAfterSubmit,
      requireReasonForSubmittedEdit: settings.requireReasonForSubmittedEdit,
      rows,
      summary: {
        totalStudents: rows.length,
        enteredCount: enteredRows.length,
        submittedCount: rows.filter((r) => r.status === 'submitted' || r.status === 'locked').length,
        completeCount: isLab
          ? rows.filter(
              (r) =>
                r.calculated?.isComplete &&
                r.practicalMarks !== null &&
                r.practicalMarks !== undefined
            ).length
          : rows.filter((r) => r.calculated?.isComplete).length,
        average: Number(avg.toFixed(dp)),
        highest: finals.length ? Math.max(...finals) : 0,
        lowest: finals.length ? Math.min(...finals) : 0,
        practicalAverage: Number(practicalAvg.toFixed(dp)),
        practicalHighest: practicalValues.length ? Math.max(...practicalValues) : 0,
        practicalLowest: practicalValues.length ? Math.min(...practicalValues) : 0,
      },
    },
  });
});

export const saveSingleMark = asyncHandler(async (req, res) => {
  const { studentId, subjectId, components, practicalMarks, remarks, reason } = req.body;
  const subject = await ensureSubjectAccess(req.user, subjectId);
  const student = await Student.findById(studentId);
  if (!student) throw new AppError('Student not found.', 404);

  const settings = await getActiveSettings();
  const isLab = isLabSubjectType(subject);
  const practicalCheck = validatePracticalMark(practicalMarks, isLab);
  if (!practicalCheck.isValid) {
    throw new AppError(practicalCheck.error, 400, { practicalMarks: practicalCheck.error });
  }

  let validation = { isValid: true, sanitized: null, errors: {} };
  const hasIncomingComponents =
    components !== undefined && components !== null && Object.keys(components).length > 0;
  if (!isLab || hasIncomingComponents) {
    validation = validateComponentMarks(components || {}, settings.assessmentRules);
    if (!validation.isValid) {
      throw new AppError(
        Object.values(validation.errors)[0] || 'Invalid marks entered.',
        400,
        validation.errors
      );
    }
  }

  let entry = await MarkEntry.findOne({
    student: student._id,
    subject: subject._id,
    academicYear: subject.academicYear._id,
    semester: subject.semester._id,
  });

  if (entry && ['submitted', 'locked'].includes(entry.status) && req.user.role !== 'admin') {
    if (!settings.allowStaffEditAfterSubmit) {
      throw new AppError(
        'Submitted marks are locked by Institution Policy. Ask an administrator to unlock them before editing.',
        403
      );
    }
    if (settings.requireReasonForSubmittedEdit && !reason.trim()) {
      throw new AppError('Please provide a reason for editing submitted marks.', 400);
    }
  }

  const nextComponents = validation.sanitized;
  const effectiveComponents =
    nextComponents ||
    (entry?.components?.toObject ? entry.components.toObject() : entry?.components) || {
      cia1: null,
      cia2: null,
      cia3: null,
      assignment1: null,
      assignment2: null,
      seminar: null,
      modelExam: null,
    };
  const calculated = calculateInternalMarks(effectiveComponents, settings.assessmentRules);

  if (!entry) {
    entry = await MarkEntry.create({
      student: student._id,
      subject: subject._id,
      academicYear: subject.academicYear._id,
      semester: subject.semester._id,
      components: effectiveComponents,
      practicalMarks: isLab ? practicalCheck.value : null,
      calculated,
      status: 'draft',
      remarks,
      enteredBy: req.user._id,
      updatedBy: req.user._id,
    });

    await logAudit({
      req,
      entityType: 'mark',
      entityId: entry._id,
      action: 'CREATE',
      description: `Entered marks for ${student.registerNumber} (${student.name}) in ${subject.code}`,
      student: student._id,
      subject: subject._id,
      academicYear: subject.academicYear._id,
      semester: subject.semester._id,
      changes: diffMarkComponents(
        {},
        effectiveComponents,
        null,
        calculated.finalInternal,
        isLab ? null : undefined,
        isLab ? practicalCheck.value : undefined
      ),
      reason,
    });
  } else {
    const prevComponents = entry.components?.toObject
      ? entry.components.toObject()
      : { ...entry.components };
    const prevFinal = entry.calculated?.finalInternal ?? 0;
    const prevPractical = entry.practicalMarks ?? null;

    if (nextComponents) {
      entry.components = nextComponents;
      entry.calculated = calculated;
    }
    if (isLab && practicalMarks !== undefined) {
      entry.practicalMarks = practicalCheck.value;
    }
    entry.remarks = remarks;
    entry.updatedBy = req.user._id;
    await entry.save();

    const changes = diffMarkComponents(
      prevComponents,
      entry.components?.toObject ? entry.components.toObject() : entry.components,
      prevFinal,
      entry.calculated?.finalInternal ?? prevFinal,
      isLab && practicalMarks !== undefined ? prevPractical : undefined,
      isLab && practicalMarks !== undefined ? entry.practicalMarks : undefined
    );

    if (changes.length > 0 || reason) {
      await logAudit({
        req,
        entityType: 'mark',
        entityId: entry._id,
        action: 'UPDATE',
        description: `Updated marks for ${student.registerNumber} (${student.name}) in ${subject.code}`,
        student: student._id,
        subject: subject._id,
        academicYear: subject.academicYear._id,
        semester: subject.semester._id,
        changes,
        reason,
      });
    }
  }

  const populated = await MarkEntry.findById(entry._id)
    .populate('updatedBy', 'name role')
    .populate('submittedBy', 'name role');

  res.json({
    success: true,
    message: 'Marks saved successfully.',
    data: populated,
  });
});

export const bulkSaveMarks = asyncHandler(async (req, res) => {
  const { subjectId, entries, reason } = req.body;
  const subject = await ensureSubjectAccess(req.user, subjectId);
  const settings = await getActiveSettings();

  const isLab = isLabSubjectType(subject);
  const rowErrors = [];
  const validated = [];

  for (const item of entries) {
    const practicalCheck = validatePracticalMark(item.practicalMarks, isLab);
    const hasIncomingComponents =
      item.components !== undefined &&
      item.components !== null &&
      Object.keys(item.components).length > 0;
    const validation =
      !isLab || hasIncomingComponents
        ? validateComponentMarks(item.components || {}, settings.assessmentRules)
        : { isValid: true, sanitized: null, errors: {} };

    if (!validation.isValid || !practicalCheck.isValid) {
      rowErrors.push({
        studentId: item.studentId,
        errors: {
          ...validation.errors,
          ...(!practicalCheck.isValid ? { practicalMarks: practicalCheck.error } : {}),
        },
      });
    } else {
      validated.push({
        studentId: item.studentId,
        components: validation.sanitized,
        hasPractical: isLab && item.practicalMarks !== undefined,
        practicalMarks: isLab ? practicalCheck.value : null,
        remarks: item.remarks || '',
      });
    }
  }

  if (rowErrors.length > 0) {
    throw new AppError(
      `Validation failed for ${rowErrors.length} student row(s). Check highlighted marks.`,
      400,
      { rowErrors }
    );
  }

  const results = [];
  let lockedSkippedCount = 0;

  // Enforce mandatory audit reason upfront when staff bulk-edit submitted/locked marks
  if (req.user.role !== 'admin' && settings.allowStaffEditAfterSubmit && settings.requireReasonForSubmittedEdit && !reason.trim()) {
    for (const item of validated) {
      const existing = await MarkEntry.findOne({
        student: item.studentId,
        subject: subject._id,
        academicYear: subject.academicYear._id,
        semester: subject.semester._id,
      }).lean();
      if (existing && ['submitted', 'locked'].includes(existing.status)) {
        const nextComps = item.components || existing.components || {};
        const calc = item.components
          ? calculateInternalMarks(item.components, settings.assessmentRules)
          : existing.calculated;
        const changes = diffMarkComponents(
          existing.components,
          nextComps,
          existing.calculated?.finalInternal ?? 0,
          calc?.finalInternal ?? 0,
          item.hasPractical ? existing.practicalMarks ?? null : undefined,
          item.hasPractical ? item.practicalMarks : undefined
        );
        if (changes.length > 0) {
          throw new AppError('Please provide a reason for editing submitted marks.', 400);
        }
      }
    }
  }

  for (const item of validated) {
    const student = await Student.findById(item.studentId).lean();
    if (!student) continue;

    let entry = await MarkEntry.findOne({
      student: student._id,
      subject: subject._id,
      academicYear: subject.academicYear._id,
      semester: subject.semester._id,
    });

    if (
      entry &&
      ['submitted', 'locked'].includes(entry.status) &&
      req.user.role !== 'admin' &&
      !settings.allowStaffEditAfterSubmit
    ) {
      lockedSkippedCount += 1;
      continue;
    }

    const effectiveComponents =
      item.components ||
      (entry?.components?.toObject ? entry.components.toObject() : entry?.components) || {
        cia1: null,
        cia2: null,
        cia3: null,
        assignment1: null,
        assignment2: null,
        seminar: null,
        modelExam: null,
      };
    const calculated = calculateInternalMarks(effectiveComponents, settings.assessmentRules);

    if (!entry) {
      entry = await MarkEntry.create({
        student: student._id,
        subject: subject._id,
        academicYear: subject.academicYear._id,
        semester: subject.semester._id,
        components: effectiveComponents,
        practicalMarks: isLab ? item.practicalMarks : null,
        calculated,
        status: 'draft',
        remarks: item.remarks,
        enteredBy: req.user._id,
        updatedBy: req.user._id,
      });

      const changes = diffMarkComponents(
        {},
        effectiveComponents,
        null,
        calculated.finalInternal,
        isLab ? null : undefined,
        isLab ? item.practicalMarks : undefined
      );
      if (changes.length > 0) {
        await logAudit({
          req,
          entityType: 'mark',
          entityId: entry._id,
          action: 'CREATE',
          description: `Bulk saved marks for ${student.registerNumber} in ${subject.code}`,
          student: student._id,
          subject: subject._id,
          academicYear: subject.academicYear._id,
          semester: subject.semester._id,
          changes,
          reason,
        });
      }
    } else {
      const prevComponents = entry.components?.toObject
        ? entry.components.toObject()
        : { ...entry.components };
      const prevFinal = entry.calculated?.finalInternal ?? 0;
      const prevPractical = entry.practicalMarks ?? null;

      if (item.components) {
        entry.components = item.components;
        entry.calculated = calculated;
      }
      if (item.hasPractical) {
        entry.practicalMarks = item.practicalMarks;
      }
      entry.remarks = item.remarks;
      entry.updatedBy = req.user._id;
      await entry.save();

      const changes = diffMarkComponents(
        prevComponents,
        entry.components?.toObject ? entry.components.toObject() : entry.components,
        prevFinal,
        entry.calculated?.finalInternal ?? prevFinal,
        item.hasPractical ? prevPractical : undefined,
        item.hasPractical ? entry.practicalMarks : undefined
      );

      if (changes.length > 0) {
        await logAudit({
          req,
          entityType: 'mark',
          entityId: entry._id,
          action: 'UPDATE',
          description: `Bulk updated marks for ${student.registerNumber} in ${subject.code}`,
          student: student._id,
          subject: subject._id,
          academicYear: subject.academicYear._id,
          semester: subject.semester._id,
          changes,
          reason,
        });
      }
    }

    results.push(entry);
  }

  if (results.length === 0 && lockedSkippedCount > 0) {
    throw new AppError(
      'These marks are locked after final submission. Contact an administrator to unlock them before editing.',
      403
    );
  }

  res.json({
    success: true,
    message: `Saved marks for ${results.length} student(s).`,
    data: { savedCount: results.length },
  });
});

export const recalculateSubjectMarks = asyncHandler(async (req, res) => {
  const subjectId = assertObjectId(req.params.subjectId, 'subject ID');
  const subject = await ensureSubjectAccess(req.user, subjectId);
  const settings = await getActiveSettings();

  const entries = await MarkEntry.find({ subject: subject._id });
  for (const entry of entries) {
    const comps = entry.components?.toObject ? entry.components.toObject() : entry.components;
    entry.calculated = calculateInternalMarks(comps, settings.assessmentRules);
    entry.updatedBy = req.user._id;
    await entry.save();
  }

  await logAudit({
    req,
    entityType: 'mark',
    entityId: subject._id,
    action: 'CALCULATE',
    description: `Recalculated internal marks for ${entries.length} student(s) in ${subject.code}`,
    subject: subject._id,
    academicYear: subject.academicYear._id,
    semester: subject.semester._id,
  });

  res.json({
    success: true,
    message: `Recalculated internal marks for ${entries.length} record(s).`,
    data: { recalculatedCount: entries.length },
  });
});

export const submitSubjectMarks = asyncHandler(async (req, res) => {
  const subjectId = assertObjectId(req.params.subjectId, 'subject ID');
  const subject = await ensureSubjectAccess(req.user, subjectId);
  const settings = await getActiveSettings();
  const note = String(req.body?.reason || '').trim();

  const activeStudents = await Student.find({
    academicYear: subject.academicYear._id,
    semester: subject.semester._id,
    department: subject.department,
    className: subject.className,
    status: 'active',
  })
    .sort({ registerNumber: 1 })
    .lean();

  if (activeStudents.length === 0) {
    throw new AppError('No active students are enrolled in this subject’s class.', 400);
  }

  const entries = await MarkEntry.find({ subject: subject._id });
  const entryByStudent = new Map(entries.map((e) => [e.student.toString(), e]));

  // Prevent duplicate submission unless Institution Policy allows staff post-submit edits (or Admin)
  const allLocked = activeStudents.every(
    (s) => entryByStudent.get(s._id.toString())?.status === 'locked'
  );
  if (allLocked && req.user.role !== 'admin' && !settings.allowStaffEditAfterSubmit) {
    throw new AppError(
      'Marks for this subject have already been submitted and locked. Ask an administrator to unlock if corrections are required.',
      409
    );
  }

  // Strictly validate completeness & component bounds BEFORE locking anything
  const isLab = isLabSubjectType(subject);
  const incompleteRegs = [];
  const invalidDetails = [];
  const recalculatedMap = new Map();

  for (const student of activeStudents) {
    const entry = entryByStudent.get(student._id.toString());
    if (!entry) {
      incompleteRegs.push(student.registerNumber);
      continue;
    }

    const rawComps = entry.components?.toObject
      ? entry.components.toObject()
      : { ...entry.components };

    const validation = validateComponentMarks(rawComps, settings.assessmentRules);
    if (!validation.isValid) {
      invalidDetails.push(
        `${student.registerNumber} (${Object.values(validation.errors).join(', ')})`
      );
      continue;
    }

    const practicalCheck = validatePracticalMark(entry.practicalMarks, isLab);
    if (!practicalCheck.isValid) {
      invalidDetails.push(`${student.registerNumber} (${practicalCheck.error})`);
      continue;
    }

    const calculated = calculateInternalMarks(validation.sanitized, settings.assessmentRules);
    const missingPractical = isLab && practicalCheck.value === null;
    if (!calculated.isComplete || missingPractical) {
      incompleteRegs.push(student.registerNumber);
      continue;
    }

    recalculatedMap.set(entry._id.toString(), {
      components: validation.sanitized,
      practicalMarks: isLab ? practicalCheck.value : entry.practicalMarks ?? null,
      calculated,
    });
  }

  if (invalidDetails.length > 0) {
    throw new AppError(
      `Cannot submit: invalid marks found for ${invalidDetails.slice(0, 5).join('; ')}${invalidDetails.length > 5 ? ` and ${invalidDetails.length - 5} more` : ''}. Marks were NOT locked.`,
      400
    );
  }

  if (incompleteRegs.length > 0) {
    throw new AppError(
      isLab
        ? `Cannot submit: ${incompleteRegs.length} student record(s) have incomplete Theory or Practical marks (${incompleteRegs.slice(0, 5).join(', ')}${incompleteRegs.length > 5 ? ', ...' : ''}). Complete all Theory components and Practical marks (0–${PRACTICAL_MAX_MARKS}) before final submission.`
        : `Cannot submit: ${incompleteRegs.length} student record(s) have incomplete marks (${incompleteRegs.slice(0, 5).join(', ')}${incompleteRegs.length > 5 ? ', ...' : ''}). Complete all required components before final submission.`,
      400
    );
  }

  // All entries verified — persist fresh calculations and lock atomically
  const now = new Date();
  let submittedCount = 0;
  let totalInternalScore = 0;
  let totalPracticalScore = 0;

  for (const student of activeStudents) {
    const entry = entryByStudent.get(student._id.toString());
    const fresh = recalculatedMap.get(entry._id.toString());
    entry.components = fresh.components;
    entry.calculated = fresh.calculated;
    totalInternalScore += fresh.calculated.finalInternal || 0;
    if (isLab) {
      entry.practicalMarks = fresh.practicalMarks;
      totalPracticalScore += fresh.practicalMarks || 0;
    }
    entry.status = 'locked';
    entry.submittedAt = now;
    entry.submittedBy = req.user._id;
    entry.updatedBy = req.user._id;
    await entry.save();
    submittedCount += 1;
  }

  const dp = settings.assessmentRules?.decimalPlaces ?? 2;
  const classAverage = submittedCount ? Number((totalInternalScore / submittedCount).toFixed(dp)) : 0;
  const practicalAverage =
    isLab && submittedCount ? Number((totalPracticalScore / submittedCount).toFixed(dp)) : null;

  // Publish subject results so enrolled students can view official marks
  await Subject.findByIdAndUpdate(subject._id, {
    $set: {
      resultsStatus: 'published',
      wasPublished: true,
      publishedAt: now,
      publishedBy: req.user._id,
    },
  });

  await logAudit({
    req,
    entityType: 'mark',
    entityId: subject._id,
    action: 'SUBMIT',
    description: isLab
      ? `Final submission locked & published for ${submittedCount} student(s) in ${subject.code} (${subject.name}) · Class: ${subject.className} · Avg: ${classAverage.toFixed(dp)}/${settings.assessmentRules?.finalMax || 25} · Practical Avg: ${practicalAverage.toFixed(dp)}/${PRACTICAL_MAX_MARKS}`
      : `Final submission locked & published for ${submittedCount} student(s) in ${subject.code} (${subject.name}) · Class: ${subject.className} · Avg: ${classAverage.toFixed(dp)}/${settings.assessmentRules?.finalMax || 25}`,
    subject: subject._id,
    academicYear: subject.academicYear._id,
    semester: subject.semester._id,
    reason: note || 'Final marks submission',
  });

  res.json({
    success: true,
    message: `Final marks submitted, locked, and published for ${submittedCount} student(s) in ${subject.code}.`,
    data: {
      submittedCount,
      classAverage,
      submittedAt: now,
      status: 'locked',
      resultsStatus: 'published',
    },
  });
});

export const unlockSubjectMarks = asyncHandler(async (req, res) => {
  const subjectId = assertObjectId(req.params.subjectId, 'subject ID');
  const reason = String(req.body?.reason || '').trim();
  if (reason.length < 3) {
    throw new AppError(
      'Please provide a clear reason (at least 3 characters) to unlock submitted marks.',
      400
    );
  }

  const subject = await Subject.findById(subjectId);
  if (!subject) throw new AppError('Subject not found.', 404);

  const result = await MarkEntry.updateMany(
    { subject: subject._id, status: { $in: ['submitted', 'locked'] } },
    { $set: { status: 'draft' } }
  );

  // Immediately hide marks from Student Portal as "Results Temporarily Unavailable"
  const nextResultsStatus =
    subject.wasPublished || result.modifiedCount > 0 || subject.resultsStatus === 'published'
      ? 'temporarily_unavailable'
      : 'unpublished';

  subject.resultsStatus = nextResultsStatus;
  subject.unlockedAt = new Date();
  subject.unlockedBy = req.user._id;
  await subject.save();

  await logAudit({
    req,
    entityType: 'mark',
    entityId: subject._id,
    action: 'UNLOCK',
    description: `Unlocked ${result.modifiedCount} mark record(s) in ${subject.code} (${subject.name}) · Class: ${subject.className}. Student portal set to Results Temporarily Unavailable.`,
    subject: subject._id,
    academicYear: subject.academicYear,
    semester: subject.semester,
    reason,
  });

  res.json({
    success: true,
    message: `Unlocked ${result.modifiedCount} mark record(s) for editing. Student results are now temporarily unavailable until re-submitted.`,
    data: { unlockedCount: result.modifiedCount, resultsStatus: nextResultsStatus },
  });
});

export const getStudentMarksheet = asyncHandler(async (req, res) => {
  const registerNumber = req.params.registerNumber.trim().toUpperCase();
  const { academicYear, semester } = req.query;

  const studentFilter = { registerNumber };
  if (academicYear && academicYear !== 'all') {
    assertObjectId(academicYear, 'academic year ID');
    studentFilter.academicYear = academicYear;
  }
  if (semester && semester !== 'all') {
    assertObjectId(semester, 'semester ID');
    studentFilter.semester = semester;
  }

  const student = await Student.findOne(studentFilter)
    .populate('academicYear', 'name isCurrent')
    .populate('semester', 'name number term isCurrent')
    .sort({ createdAt: -1 })
    .lean();

  if (!student) {
    throw new AppError(`No student record found for register number "${registerNumber}".`, 404);
  }

  const settings = await getActiveSettings();

  // Subjects in this student's class, academic year, and semester
  const subjectFilter = {
    academicYear: student.academicYear._id,
    semester: student.semester._id,
    department: student.department,
    className: student.className,
  };
  if (req.user.role === 'staff') {
    // Allow staff to view the student's marksheet for subjects they teach, or all subjects in the same class?
    // For ERP marksheet verification, staff viewing a student in their own class see their assigned subjects clearly;
    // showing full marksheet of students in their assigned classes is helpful, so verify student belongs to a class they teach.
    const teachesClass = await Subject.exists({
      ...subjectFilter,
      assignedStaff: req.user._id,
    });
    if (!teachesClass) {
      throw new AppError('You do not teach this student’s class.', 403);
    }
  }

  const subjects = await Subject.find(subjectFilter)
    .populate('assignedStaff', 'name email designation employeeId')
    .sort({ code: 1 })
    .lean();

  const marks = await MarkEntry.find({
    student: student._id,
    academicYear: student.academicYear._id,
    semester: student.semester._id,
  }).lean();
  const markBySubject = new Map(marks.map((m) => [m.subject.toString(), m]));

  const subjectResults = subjects.map((subject) => {
    const entry = markBySubject.get(subject._id.toString());
    const components = entry?.components || {
      cia1: null,
      cia2: null,
      cia3: null,
      assignment1: null,
      assignment2: null,
      seminar: null,
      modelExam: null,
    };
    const calculated =
      entry?.calculated || calculateInternalMarks(components, settings.assessmentRules);
    return {
      subject,
      markEntryId: entry?._id || null,
      status: entry?.status || 'pending',
      remarks: entry?.remarks || '',
      submittedAt: entry?.submittedAt || null,
      updatedAt: entry?.updatedAt || null,
      components,
      practicalMarks: entry?.practicalMarks ?? null,
      practicalMax: isLabSubjectType(subject) ? PRACTICAL_MAX_MARKS : null,
      calculated,
    };
  });

  // Compute class rank for this student
  const classStudents = await Student.find(subjectFilter).select('_id').lean();
  const classStudentIds = classStudents.map((s) => s._id);
  const classMarks = await MarkEntry.find({
    student: { $in: classStudentIds },
    academicYear: student.academicYear._id,
    semester: student.semester._id,
  }).lean();

  const sumByStudent = new Map();
  for (const m of classMarks) {
    const sid = m.student.toString();
    const prev = sumByStudent.get(sid) || { sum: 0, count: 0 };
    prev.sum += m.calculated?.finalInternal || 0;
    prev.count += 1;
    sumByStudent.set(sid, prev);
  }

  const rankedTotals = classStudentIds
    .map((id) => {
      const info = sumByStudent.get(id.toString()) || { sum: 0, count: 0 };
      return { id: id.toString(), avg: info.count ? info.sum / info.count : 0 };
    })
    .sort((a, b) => b.avg - a.avg);

  const rankIndex = rankedTotals.findIndex((r) => r.id === student._id.toString());
  const classRank = rankIndex >= 0 ? rankIndex + 1 : null;

  const enteredSubjects = subjectResults.filter((r) => r.markEntryId);
  const enteredTheory = enteredSubjects.filter(
    (r) => !isLabSubjectType(r.subject) || r.calculated?.isComplete
  );
  const totalInternal = enteredTheory.reduce(
    (acc, r) => acc + (r.calculated?.finalInternal || 0),
    0
  );
  const averageInternal = enteredTheory.length
    ? totalInternal / enteredTheory.length
    : 0;
  const maxPossibleTotal =
    subjectResults.filter((r) => !isLabSubjectType(r.subject) || r.calculated?.isComplete || !r.markEntryId)
      .length * (settings.assessmentRules.finalMax || 25);
  const passCount = enteredTheory.filter((r) => r.calculated?.resultStatus === 'Pass').length;

  const practicalSubjects = subjectResults.filter((r) => isLabSubjectType(r.subject));
  const evaluatedPractical = practicalSubjects.filter(
    (r) => r.practicalMarks !== null && r.practicalMarks !== undefined
  );
  const totalPractical = evaluatedPractical.reduce(
    (acc, r) => acc + Number(r.practicalMarks || 0),
    0
  );
  const maxPossiblePractical = evaluatedPractical.length * PRACTICAL_MAX_MARKS;
  const averagePractical = evaluatedPractical.length
    ? totalPractical / evaluatedPractical.length
    : 0;
  const dp = settings.assessmentRules.decimalPlaces ?? 2;

  res.json({
    success: true,
    data: {
      college: {
        name: settings.collegeName,
        code: settings.collegeCode,
        subtitle: settings.collegeSubtitle,
      },
      student,
      rules: settings.assessmentRules,
      subjectResults,
      summary: {
        totalSubjects: subjectResults.length,
        evaluatedSubjects: enteredSubjects.length,
        passCount,
        atRiskCount: enteredTheory.filter((r) => r.calculated?.resultStatus === 'At Risk').length,
        totalInternal: Number(totalInternal.toFixed(dp)),
        maxPossibleTotal,
        averageInternal: Number(averageInternal.toFixed(dp)),
        practicalSubjectCount: practicalSubjects.length,
        practicalEvaluatedCount: evaluatedPractical.length,
        totalPractical: Number(totalPractical.toFixed(dp)),
        maxPossiblePractical,
        averagePractical: Number(averagePractical.toFixed(dp)),
        classRank,
        classSize: classStudents.length,
      },
    },
  });
});

