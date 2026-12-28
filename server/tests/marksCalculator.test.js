import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateInternalMarks,
  DEFAULT_ASSESSMENT_RULES,
  getRawTotalMax,
  roundNumber,
  validateComponentMarks,
} from '../src/utils/marksCalculator.js';

test('raw total max equals 120 under default rules', () => {
  assert.equal(getRawTotalMax(DEFAULT_ASSESSMENT_RULES), 120);
});

test('all maximum marks gives 25.00 final internal mark', () => {
  const result = calculateInternalMarks({
    cia1: 30,
    cia2: 30,
    cia3: 30,
    assignment1: 5,
    assignment2: 5,
    seminar: 5,
    modelExam: 75,
  });
  assert.equal(result.ciaAverage, 30);
  assert.equal(result.rawTotal, 120);
  assert.equal(result.finalInternal, 25);
  assert.equal(result.percentage, 100);
  assert.equal(result.grade, 'O');
  assert.equal(result.resultStatus, 'Pass');
  assert.equal(result.isComplete, true);
});

test('all zero marks gives 0.00 and At Risk status', () => {
  const result = calculateInternalMarks({
    cia1: 0,
    cia2: 0,
    cia3: 0,
    assignment1: 0,
    assignment2: 0,
    seminar: 0,
    modelExam: 0,
  });
  assert.equal(result.ciaAverage, 0);
  assert.equal(result.rawTotal, 0);
  assert.equal(result.finalInternal, 0);
  assert.equal(result.resultStatus, 'At Risk');
  assert.equal(result.grade, 'RA');
  assert.equal(result.isComplete, true);
});

test('selects best 2 out of 3 CIA marks and rounds 20.625 half-up to 20.63', () => {
  const result = calculateInternalMarks({
    cia1: 24,
    cia2: 18,
    cia3: 28,
    assignment1: 4,
    assignment2: 5,
    seminar: 4,
    modelExam: 60,
  });
  assert.deepEqual(result.bestCiaKeys, ['cia3', 'cia1']);
  assert.deepEqual(result.droppedCiaKeys, ['cia2']);
  assert.deepEqual(result.bestCiaValues, [28, 24]);
  assert.equal(result.ciaAverage, 26);
  assert.equal(result.assignmentTotal, 9);
  assert.equal(result.rawTotal, 99);
  assert.equal(result.finalInternal, 20.63);
  assert.equal(result.resultStatus, 'Pass');
});

test('handles CIA ties deterministically', () => {
  const result = calculateInternalMarks({
    cia1: 25,
    cia2: 25,
    cia3: 20,
    assignment1: 5,
    assignment2: 5,
    seminar: 5,
    modelExam: 55,
  });
  assert.deepEqual(result.bestCiaKeys, ['cia1', 'cia2']);
  assert.deepEqual(result.droppedCiaKeys, ['cia3']);
  assert.equal(result.ciaAverage, 25);
  assert.equal(result.rawTotal, 95);
  assert.equal(result.finalInternal, 19.79);
});

test('handles decimal component marks cleanly', () => {
  const result = calculateInternalMarks({
    cia1: 22.5,
    cia2: 26.5,
    cia3: 19,
    assignment1: 4.5,
    assignment2: 4.0,
    seminar: 4.5,
    modelExam: 58.5,
  });
  assert.equal(result.ciaAverage, 24.5);
  assert.equal(result.rawTotal, 96);
  assert.equal(result.finalInternal, 20);
});

test('tracks missing components as incomplete draft while computing preview', () => {
  const result = calculateInternalMarks({
    cia1: 28,
    cia2: null,
    cia3: 26,
    assignment1: 5,
    assignment2: null,
    seminar: 4,
    modelExam: null,
  });
  assert.equal(result.isComplete, false);
  assert.deepEqual(result.missingComponents, ['cia2', 'assignment2', 'modelExam']);
  assert.equal(result.ciaAverage, 27);
  assert.equal(result.rawTotal, 36);
  assert.equal(result.finalInternal, 7.5);
});

test('validateComponentMarks rejects negative, above-max, and non-numeric values', () => {
  const res = validateComponentMarks({
    cia1: -2,
    cia2: 31,
    cia3: 'abc',
    assignment1: 6,
    assignment2: 4,
    seminar: 5,
    modelExam: 80,
  });
  assert.equal(res.isValid, false);
  assert.ok(res.errors.cia1);
  assert.ok(res.errors.cia2);
  assert.ok(res.errors.cia3);
  assert.ok(res.errors.assignment1);
  assert.ok(res.errors.modelExam);
  assert.equal(res.errors.assignment2, undefined);
  assert.equal(res.errors.seminar, undefined);
});

test('supports configurable finalMax without code changes', () => {
  const customRules = { ...DEFAULT_ASSESSMENT_RULES, finalMax: 20 };
  const result = calculateInternalMarks(
    {
      cia1: 24,
      cia2: 24,
      cia3: 10,
      assignment1: 4,
      assignment2: 4,
      seminar: 4,
      modelExam: 60,
    },
    customRules
  );
  // Raw = 24 + 4 + 4 + 4 + 60 = 96; (96/120)*20 = 16.00
  assert.equal(result.finalMax, 20);
  assert.equal(result.finalInternal, 16);
});

test('half-up rounding handles classic binary float edge case 1.005', () => {
  assert.equal(roundNumber(1.005, 2, 'half_up'), 1.01);
  assert.equal(roundNumber(20.625, 2, 'half_up'), 20.63);
});

