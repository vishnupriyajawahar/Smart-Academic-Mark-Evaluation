/**
 * Generates the initial/default Student Portal password from a Register Number.
 * Format: <Last 2 digits of Register Number>@EASC
 * Example: 24CS001 -> 01@EASC
 */
export function generateDefaultStudentPassword(registerNumber = '') {
  const cleaned = String(registerNumber).trim().toUpperCase();
  const digits = cleaned.match(/\d/g) || [];
  if (digits.length < 2) {
    throw new Error(
      `Register number "${cleaned}" must contain at least 2 digits to generate the default password.`
    );
  }
  const lastTwoDigits = digits.slice(-2).join('');
  return `${lastTwoDigits}@EASC`;
}

