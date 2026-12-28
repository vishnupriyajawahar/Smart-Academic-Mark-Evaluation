import { Settings } from '../models/Settings.js';
import { MarkEntry } from '../models/MarkEntry.js';
import { asyncHandler } from '../utils/errors.js';
import { calculateInternalMarks, DEFAULT_ASSESSMENT_RULES } from '../utils/marksCalculator.js';
import { logAudit } from '../utils/audit.js';

export async function ensureSettingsDoc() {
  let doc = await Settings.findOne({ key: 'default' });
  if (!doc) {
    doc = await Settings.create({
      key: 'default',
      assessmentRules: DEFAULT_ASSESSMENT_RULES,
    });
  }
  return doc;
}

export const getSettings = asyncHandler(async (_req, res) => {
  const settings = await ensureSettingsDoc();
  res.json({ success: true, data: settings });
});

export const getPublicCollegeInfo = asyncHandler(async (_req, res) => {
  const settings = await ensureSettingsDoc();
  res.json({
    success: true,
    data: {
      collegeName: settings.collegeName,
      collegeCode: settings.collegeCode,
      collegeSubtitle: settings.collegeSubtitle,
    },
  });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const settings = await ensureSettingsDoc();
  const payload = req.body;
  let rulesChanged = false;

  if (payload.collegeName !== undefined) settings.collegeName = payload.collegeName;
  if (payload.collegeCode !== undefined) settings.collegeCode = payload.collegeCode;
  if (payload.collegeSubtitle !== undefined) settings.collegeSubtitle = payload.collegeSubtitle;
  if (payload.departments !== undefined) settings.departments = payload.departments;
  if (payload.allowStaffEditAfterSubmit !== undefined) {
    settings.allowStaffEditAfterSubmit = payload.allowStaffEditAfterSubmit;
  }
  if (payload.requireReasonForSubmittedEdit !== undefined) {
    settings.requireReasonForSubmittedEdit = payload.requireReasonForSubmittedEdit;
  }

  if (payload.assessmentRules) {
    rulesChanged = true;
    const currentRules = settings.assessmentRules?.toObject
      ? settings.assessmentRules.toObject()
      : { ...settings.assessmentRules };

    settings.assessmentRules = {
      ...currentRules,
      ...payload.assessmentRules,
      version: (currentRules.version || 1) + 1,
    };
  }

  settings.updatedBy = req.user._id;
  await settings.save();

  let recalculatedCount = 0;
  let skippedCount = 0;
  const plainRules = settings.assessmentRules?.toObject
    ? settings.assessmentRules.toObject()
    : { ...settings.assessmentRules };

  if (rulesChanged && req.query.recalculate === 'true') {
    const entries = await MarkEntry.find();
    for (const entry of entries) {
      const comps = entry.components?.toObject ? entry.components.toObject() : entry.components;
      try {
        entry.calculated = calculateInternalMarks(comps, plainRules);
        await entry.save();
        recalculatedCount += 1;
      } catch {
        // Keep existing entry untouched if a legacy component score exceeds a newly lowered max
        skippedCount += 1;
      }
    }
  }

  const recalcSummary =
    rulesChanged && req.query.recalculate === 'true'
      ? ` and recalculated ${recalculatedCount} mark record(s)${skippedCount ? ` (${skippedCount} skipped due to legacy marks exceeding new max)` : ''}`
      : '';

  await logAudit({
    req,
    entityType: 'settings',
    entityId: settings._id,
    action: 'SETTINGS_UPDATE',
    description: rulesChanged
      ? `Updated assessment calculation rules (v${plainRules.version})${recalcSummary}`
      : 'Updated college & system settings',
  });

  res.json({
    success: true,
    message: rulesChanged
      ? `Settings saved${recalcSummary ? ` — recalculated ${recalculatedCount} mark record(s)` : ''}${skippedCount ? ` (${skippedCount} skipped)` : ''}.`
      : 'Settings saved successfully.',
    data: settings,
    meta: { recalculatedCount, skippedCount },
  });
});

