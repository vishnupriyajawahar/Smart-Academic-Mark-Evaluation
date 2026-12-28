/**
 * Frontend mirror of the centralized configurable calculation engine.
 * Always receives the live assessmentRules loaded from the backend Settings API
 * so institutional rule changes reflect immediately everywhere in the UI.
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
  if (!rules || typeof rules !== 'object') return DEFAULT_ASSESSMENT_RULES;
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
    ...DEFAULT_ASSESSMENT_RULES,
    ...rules,
    ciaBestCount,
    components,
  };
}

export function roundNumber(value, decimalPlaces = 2, mode = 'half_up') {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimalPlaces;
  if (mode === 'nearest') {
    return Math.round((value + Number.EPSILON) * factor) / factor;
  }
  const sign = value < 0 ? -1 : 1;
  return (sign * Math.floor(Math.abs(value) * factor + 0.5 + 1e-12)) / factor;
}

export function getRawTotalMax(rulesInput) {
  const rules = normalizeRules(rulesInput);
  const ciaMaxList = rules.components
    .filter((c) => c.group === 'cia')
    .map((c) => Number(c.maxMarks) || 0)
    .sort((a, b) => b - a)
    .slice(0, rules.ciaBestCount);

  const ciaMax =
    rules.ciaAggregation === 'sum'
      ? ciaMaxList.reduce((a, b) => a + b, 0)
      : ciaMaxList.reduce((a, b) => a + b, 0) / Math.max(1, rules.ciaBestCount);

  const otherMax = rules.components
    .filter((c) => c.group !== 'cia')
    .reduce((a, c) => a + (Number(c.maxMarks) || 0), 0);

  return roundNumber(ciaMax + otherMax, rules.decimalPlaces, rules.roundingMode);
}

export function validateComponentInput(rawVal, componentRule, rulesInput) {
  const rules = normalizeRules(rulesInput);
  if (rawVal === '' || rawVal === null || rawVal === undefined) return null;
  const num = Number(rawVal);
  if (Number.isNaN(num) || !Number.isFinite(num)) return 'Must be a number';
  if (num < 0) return 'No negatives';
  if (num > componentRule.maxMarks) return `Max ${componentRule.maxMarks}`;
  if (!rules.allowDecimalEntry && !Number.isInteger(num)) return 'Whole number only';
  return null;
}

export function calculateInternalMarksClient(componentsInput = {}, rulesInput) {
  const rules = normalizeRules(rulesInput);
  const dp = rules.decimalPlaces ?? 2;
  const mode = rules.roundingMode || 'half_up';
  const rawTotalMax = getRawTotalMax(rules);

  const missingComponents = [];
  const normalizedValues = {};
  const errors = {};

  for (const comp of rules.components) {
    const val = componentsInput[comp.key];
    if (val === undefined || val === null || val === '') {
      missingComponents.push(comp.key);
      normalizedValues[comp.key] = 0;
      continue;
    }
    const err = validateComponentInput(val, comp, rules);
    if (err) {
      errors[comp.key] = err;
      normalizedValues[comp.key] = 0;
    } else {
      normalizedValues[comp.key] = Number(val);
    }
  }

  const ciaList = rules.components
    .filter((c) => c.group === 'cia')
    .map((c, order) => ({
      key: c.key,
      label: c.label,
      value: normalizedValues[c.key],
      order,
    }))
    .sort((a, b) => (b.value !== a.value ? b.value - a.value : a.order - b.order));

  const bestCia = ciaList.slice(0, rules.ciaBestCount);
  const droppedCia = ciaList.slice(rules.ciaBestCount);
  const bestSum = bestCia.reduce((a, b) => a + b.value, 0);
  const ciaRaw = rules.ciaAggregation === 'sum' ? bestSum : bestSum / rules.ciaBestCount;

  const assignmentRaw = rules.components
    .filter((c) => c.group === 'assignment')
    .reduce((a, c) => a + normalizedValues[c.key], 0);
  const seminarRaw = rules.components
    .filter((c) => c.group === 'seminar')
    .reduce((a, c) => a + normalizedValues[c.key], 0);
  const modelRaw = rules.components
    .filter((c) => c.group === 'model')
    .reduce((a, c) => a + normalizedValues[c.key], 0);

  const rawTotalUnrounded = ciaRaw + assignmentRaw + seminarRaw + modelRaw;
  const finalUnrounded = rawTotalMax > 0 ? (rawTotalUnrounded / rawTotalMax) * rules.finalMax : 0;
  const percentage = rules.finalMax > 0 ? roundNumber((finalUnrounded / rules.finalMax) * 100, dp, mode) : 0;
  const finalInternal = roundNumber(finalUnrounded, dp, mode);

  const isComplete = missingComponents.length === 0;
  const anyEntered = missingComponents.length < rules.components.length;
  const passThreshold = (rules.finalMax * (rules.passPercentage ?? 50)) / 100;

  let resultStatus = 'Pending';
  if (anyEntered) {
    if (isComplete) resultStatus = finalInternal >= passThreshold ? 'Pass' : 'At Risk';
    else resultStatus = finalInternal >= passThreshold ? 'Pass' : 'Pending';
  }

  let grade = 'Pending';
  if (anyEntered) {
    if (percentage >= 90) grade = 'O';
    else if (percentage >= 80) grade = 'A+';
    else if (percentage >= 70) grade = 'A';
    else if (percentage >= 60) grade = 'B+';
    else if (percentage >= 50) grade = 'B';
    else grade = 'RA';
  }

  return {
    bestCiaKeys: bestCia.map((b) => b.key),
    droppedCiaKeys: droppedCia.map((d) => d.key),
    bestCiaValues: bestCia.map((b) => roundNumber(b.value, dp, mode)),
    ciaAverage: roundNumber(ciaRaw, dp, mode),
    assignmentTotal: roundNumber(assignmentRaw, dp, mode),
    seminarMarks: roundNumber(seminarRaw, dp, mode),
    modelMarks: roundNumber(modelRaw, dp, mode),
    rawTotal: roundNumber(rawTotalUnrounded, dp, mode),
    rawTotalMax,
    finalInternal,
    finalMax: rules.finalMax,
    percentage,
    grade,
    resultStatus,
    isComplete,
    missingComponents,
    errors,
    hasErrors: Object.keys(errors).length > 0,
  };
}

