/**
 * Centralized, configurable internal marks calculation engine.
 * Default rule set:
 *  - CIA 1, CIA 2, CIA 3 (max 30 each) -> Best 2 averaged -> max 30
 *  - Assignment 1 (max 5) + Assignment 2 (max 5)
 *  - Seminar (max 5)
 *  - Model Exam (max 75)
 *  - Raw Total max = 30 + 5 + 5 + 5 + 75 = 120
 *  - Final Internal Mark = (Raw Total / 120) * 25
 *  - Displayed to 2 decimal places using half-up rounding to avoid binary float artifacts.
 */

export const DEFAULT_ASSESSMENT_RULES = {
  version: 1,
  ciaBestCount: 2,
  ciaAggregation: 'average',
  finalMax: 25,
  decimalPlaces: 2,
  passPercentage: 50,
  allowDecimalEntry: true,
  roundingMode: 'half_up',
  components: [
    { key: 'cia1', label: 'CIA 1', shortLabel: 'CIA 1', maxMarks: 30, group: 'cia' },
    { key: 'cia2', label: 'CIA 2', shortLabel: 'CIA 2', maxMarks: 30, group: 'cia' },
    { key: 'cia3', label: 'CIA 3', shortLabel: 'CIA 3', maxMarks: 30, group: 'cia' },
    { key: 'assignment1', label: 'Assignment 1', shortLabel: 'A1', maxMarks: 5, group: 'assignment' },
    { key: 'assignment2', label: 'Assignment 2', shortLabel: 'A2', maxMarks: 5, group: 'assignment' },
    { key: 'seminar', label: 'Seminar', shortLabel: 'Sem', maxMarks: 5, group: 'seminar' },
    { key: 'modelExam', label: 'Model Exam', shortLabel: 'Model', maxMarks: 75, group: 'model' },
  ],
};

export function normalizeRules(rules) {
  if (!rules || typeof rules !== 'object') {
    return DEFAULT_ASSESSMENT_RULES;
  }
  const components =
    Array.isArray(rules.components) && rules.components.length > 0
      ? rules.components
      : DEFAULT_ASSESSMENT_RULES.components;

  const ciaComponents = components.filter((c) => c.group === 'cia');
  const ciaBestCount = Math.max(
    1,
    Math.min(Number(rules.ciaBestCount) || 2, Math.max(1, ciaComponents.length))
  );

  return {
    version: Number(rules.version) || 1,
    ciaBestCount,
    ciaAggregation: rules.ciaAggregation === 'sum' ? 'sum' : 'average',
    finalMax: Number(rules.finalMax) > 0 ? Number(rules.finalMax) : 25,
    decimalPlaces:
      Number.isInteger(rules.decimalPlaces) && rules.decimalPlaces >= 0 && rules.decimalPlaces <= 4
        ? rules.decimalPlaces
        : 2,
    passPercentage:
      typeof rules.passPercentage === 'number' && rules.passPercentage >= 0 && rules.passPercentage <= 100
        ? rules.passPercentage
        : 50,
    allowDecimalEntry: rules.allowDecimalEntry !== false,
    roundingMode: rules.roundingMode === 'nearest' ? 'nearest' : 'half_up',
    components: components.map((c) => ({
      key: String(c.key),
      label: String(c.label || c.key),
      shortLabel: String(c.shortLabel || c.label || c.key),
      maxMarks: Number(c.maxMarks) > 0 ? Number(c.maxMarks) : 0,
      group: c.group || 'other',
    })),
  };
}

export function roundNumber(value, decimalPlaces = 2, mode = 'half_up') {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimalPlaces;
  if (mode === 'nearest') {
    return Math.round((value + Number.EPSILON) * factor) / factor;
  }
  // Standard half-up rounding avoiding JS float inaccuracy (e.g. 20.625 -> 20.63)
  const sign = value < 0 ? -1 : 1;
  return (sign * Math.floor(Math.abs(value) * factor + 0.5 + 1e-12)) / factor;
}

export function formatMark(value, decimalPlaces = 2) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return num.toFixed(decimalPlaces);
}

export function getRawTotalMax(rulesInput) {
  const rules = normalizeRules(rulesInput);
  const ciaComponents = rules.components.filter((c) => c.group === 'cia');
  const otherComponents = rules.components.filter((c) => c.group !== 'cia');

  const sortedCiaMax = ciaComponents
    .map((c) => c.maxMarks)
    .sort((a, b) => b - a)
    .slice(0, rules.ciaBestCount);

  const ciaMax =
    rules.ciaAggregation === 'sum'
      ? sortedCiaMax.reduce((acc, v) => acc + v, 0)
      : sortedCiaMax.reduce((acc, v) => acc + v, 0) / Math.max(1, rules.ciaBestCount);

  const otherMax = otherComponents.reduce((acc, c) => acc + c.maxMarks, 0);
  return roundNumber(ciaMax + otherMax, rules.decimalPlaces, rules.roundingMode);
}

export function getComponentMaxMap(rulesInput) {
  const rules = normalizeRules(rulesInput);
  const map = {};
  for (const c of rules.components) {
    map[c.key] = c.maxMarks;
  }
  return map;
}

export function validateComponentMarks(componentsInput = {}, rulesInput) {
  const rules = normalizeRules(rulesInput);
  const errors = {};
  const sanitized = {};

  for (const comp of rules.components) {
    const rawVal = componentsInput[comp.key];
    if (rawVal === undefined || rawVal === null || rawVal === '') {
      sanitized[comp.key] = null;
      continue;
    }

    const num = Number(rawVal);
    if (typeof rawVal === 'boolean' || Number.isNaN(num) || !Number.isFinite(num)) {
      errors[comp.key] = `${comp.label} must be a valid number`;
      continue;
    }

    if (num < 0) {
      errors[comp.key] = `${comp.label} cannot be negative`;
      continue;
    }

    if (num > comp.maxMarks) {
      errors[comp.key] = `${comp.label} cannot exceed ${comp.maxMarks}`;
      continue;
    }

    if (!rules.allowDecimalEntry && !Number.isInteger(num)) {
      errors[comp.key] = `${comp.label} must be a whole number`;
      continue;
    }

    sanitized[comp.key] = roundNumber(num, 2, rules.roundingMode);
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized,
  };
}

export function getGradeFromPercentage(percentage, isComplete) {
  if (!isComplete && percentage === 0) return 'Pending';
  if (percentage >= 90) return 'O';
  if (percentage >= 80) return 'A+';
  if (percentage >= 70) return 'A';
  if (percentage >= 60) return 'B+';
  if (percentage >= 50) return 'B';
  return 'RA';
}

/**
 * Pure calculation function.
 * Treats null/missing marks as 0 during live preview calculation while recording missingComponents.
 */
export function calculateInternalMarks(componentsInput = {}, rulesInput) {
  const rules = normalizeRules(rulesInput);
  const dp = rules.decimalPlaces;
  const mode = rules.roundingMode;
  const rawTotalMax = getRawTotalMax(rules);

  const missingComponents = [];
  const normalizedValues = {};

  for (const comp of rules.components) {
    const val = componentsInput[comp.key];
    if (val === undefined || val === null || val === '') {
      missingComponents.push(comp.key);
      normalizedValues[comp.key] = 0;
    } else {
      const num = Number(val);
      if (!Number.isFinite(num) || num < 0 || num > comp.maxMarks) {
        throw new Error(
          `Invalid mark for ${comp.label}: received ${val}. Must be between 0 and ${comp.maxMarks}.`
        );
      }
      normalizedValues[comp.key] = num;
    }
  }

  const ciaComponents = rules.components.filter((c) => c.group === 'cia');
  // Stable sort descending by value so tie-breaking is deterministic by component order
  const rankedCia = ciaComponents.map((comp, idx) => ({
    key: comp.key,
    label: comp.label,
    value: normalizedValues[comp.key],
    isMissing: missingComponents.includes(comp.key),
    order: idx,
  }));

  rankedCia.sort((a, b) => {
    if (b.value !== a.value) return b.value - a.value;
    return a.order - b.order;
  });

  const bestCia = rankedCia.slice(0, rules.ciaBestCount);
  const droppedCia = rankedCia.slice(rules.ciaBestCount);

  const bestCiaSum = bestCia.reduce((acc, item) => acc + item.value, 0);
  const ciaRawScore =
    rules.ciaAggregation === 'sum' ? bestCiaSum : bestCiaSum / rules.ciaBestCount;

  const assignmentTotalRaw = rules.components
    .filter((c) => c.group === 'assignment')
    .reduce((acc, c) => acc + normalizedValues[c.key], 0);

  const seminarMarksRaw = rules.components
    .filter((c) => c.group === 'seminar')
    .reduce((acc, c) => acc + normalizedValues[c.key], 0);

  const modelMarksRaw = rules.components
    .filter((c) => c.group === 'model')
    .reduce((acc, c) => acc + normalizedValues[c.key], 0);

  const otherRaw = rules.components
    .filter((c) => !['cia', 'assignment', 'seminar', 'model'].includes(c.group))
    .reduce((acc, c) => acc + normalizedValues[c.key], 0);

  const rawTotalUnrounded =
    ciaRawScore + assignmentTotalRaw + seminarMarksRaw + modelMarksRaw + otherRaw;

  const finalUnrounded =
    rawTotalMax > 0 ? (rawTotalUnrounded / rawTotalMax) * rules.finalMax : 0;

  const ciaAverage = roundNumber(ciaRawScore, dp, mode);
  const assignmentTotal = roundNumber(assignmentTotalRaw, dp, mode);
  const seminarMarks = roundNumber(seminarMarksRaw, dp, mode);
  const modelMarks = roundNumber(modelMarksRaw, dp, mode);
  const rawTotal = roundNumber(rawTotalUnrounded, dp, mode);
  const finalInternal = roundNumber(finalUnrounded, dp, mode);
  const percentage =
    rules.finalMax > 0 ? roundNumber((finalUnrounded / rules.finalMax) * 100, dp, mode) : 0;

  const isComplete = missingComponents.length === 0;
  const anyEntered = missingComponents.length < rules.components.length;
  const passThreshold = (rules.finalMax * rules.passPercentage) / 100;

  let resultStatus = 'Pending';
  if (anyEntered) {
    if (isComplete) {
      resultStatus = finalInternal >= passThreshold ? 'Pass' : 'At Risk';
    } else {
      resultStatus = finalInternal >= passThreshold ? 'Pass' : 'Pending';
    }
  }

  const grade = anyEntered ? getGradeFromPercentage(percentage, isComplete) : 'Pending';

  const bestExpr = bestCia.map((b) => formatMark(b.value, dp)).join(' + ');
  const ciaLine =
    rules.ciaAggregation === 'sum'
      ? `Best ${rules.ciaBestCount} CIA Sum = ${bestExpr} = ${formatMark(ciaAverage, dp)}`
      : `CIA Avg = (${bestExpr}) / ${rules.ciaBestCount} = ${formatMark(ciaAverage, dp)}`;
  const totalLine = `Total = ${formatMark(ciaAverage, dp)} + ${formatMark(assignmentTotal, dp)} + ${formatMark(seminarMarks, dp)} + ${formatMark(modelMarks, dp)} = ${formatMark(rawTotal, dp)} / ${rawTotalMax}`;
  const finalLine = `Final = (${formatMark(rawTotal, dp)} / ${rawTotalMax}) × ${rules.finalMax} = ${formatMark(finalInternal, dp)} / ${rules.finalMax}`;

  return {
    bestCiaKeys: bestCia.map((b) => b.key),
    droppedCiaKeys: droppedCia.map((d) => d.key),
    bestCiaValues: bestCia.map((b) => roundNumber(b.value, dp, mode)),
    ciaAverage,
    assignmentTotal,
    seminarMarks,
    modelMarks,
    rawTotal,
    rawTotalMax,
    finalInternal,
    finalMax: rules.finalMax,
    percentage,
    grade,
    resultStatus,
    isComplete,
    missingComponents,
    formulaSummary: `${ciaLine} | ${totalLine} | ${finalLine}`,
    calculatedAt: new Date(),
    rulesVersion: rules.version,
  };
}

