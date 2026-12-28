import test from 'node:test';
import assert from 'node:assert/strict';
import { generateDefaultStudentPassword } from '../src/utils/studentPassword.js';

test('generates 01@EASC for register number 24CS001', () => {
  assert.equal(generateDefaultStudentPassword('24CS001'), '01@EASC');
});

test('generates last 2 digits + @EASC for various register numbers', () => {
  assert.equal(generateDefaultStudentPassword('24CS012'), '12@EASC');
  assert.equal(generateDefaultStudentPassword('24IT006'), '06@EASC');
  assert.equal(generateDefaultStudentPassword('23ECE100'), '00@EASC');
  assert.equal(generateDefaultStudentPassword('  24cs005  '), '05@EASC');
});

test('throws clear error when register number has fewer than 2 digits', () => {
  assert.throws(() => generateDefaultStudentPassword('CS1'));
  assert.throws(() => generateDefaultStudentPassword('ABC'));
});

