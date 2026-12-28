import mongoose from 'mongoose';
import { z } from 'zod';
import { AppError } from './errors.js';

export const objectIdSchema = z
  .string()
  .trim()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid identifier format',
  });

export function assertObjectId(id, label = 'ID') {
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label}`, 400);
  }
  return id;
}

export const loginSchema = z.object({
  email: z.string().trim().min(3, 'Enter a valid email address or Admin ID').max(150),
  password: z.string().min(1, 'Password is required'),
});

export const studentLoginSchema = z.object({
  registerNumber: z
    .string()
    .trim()
    .min(3, 'Enter a valid register number')
    .max(30),
  password: z.string().min(1, 'Password is required'),
});

export const createStudentAccountSchema = z.object({
  registerNumber: z
    .string()
    .trim()
    .min(3, 'Register number is required')
    .max(30),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100).optional().or(z.literal('')),
  email: z.string().trim().email('Invalid email').max(150).optional().or(z.literal('')),
  isActive: z.boolean().optional().default(true),
});

export const updateStudentAccountSchema = z.object({
  password: z.string().min(6, 'Password must be at least 6 characters').max(100).optional().or(z.literal('')),
  resetToDefault: z.boolean().optional(),
  email: z.string().trim().email('Invalid email').max(150).optional().or(z.literal('')),
  isActive: z.boolean().optional(),
});

export const createStaffSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Enter a valid email address').max(150),
  employeeId: z.string().trim().max(30).optional().or(z.literal('')),
  department: z.string().trim().min(2, 'Department is required').max(100),
  designation: z.string().trim().max(100).optional().default('Assistant Professor'),
  phone: z.string().trim().max(25).optional().default(''),
  role: z.enum(['admin', 'staff']).default('staff'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  isActive: z.boolean().optional().default(true),
});

export const updateStaffSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().max(150).optional(),
  employeeId: z.string().trim().max(30).optional().or(z.literal('')),
  department: z.string().trim().min(2).max(100).optional(),
  designation: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(25).optional(),
  role: z.enum(['admin', 'staff']).optional(),
  password: z.string().min(6).max(100).optional().or(z.literal('')),
  isActive: z.boolean().optional(),
});

export const academicYearSchema = z.object({
  name: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{4}$/, 'Academic year must be formatted like 2025-2026'),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  isCurrent: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  notes: z.string().trim().max(300).optional().default(''),
});

export const semesterSchema = z.object({
  academicYear: objectIdSchema,
  number: z.coerce.number().int().min(1).max(12),
  name: z.string().trim().min(2).max(50),
  term: z.enum(['odd', 'even']),
  startDate: z.coerce.date().nullable().optional(),
  endDate: z.coerce.date().nullable().optional(),
  isCurrent: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
});

export const studentSchema = z.object({
  registerNumber: z
    .string()
    .trim()
    .min(3, 'Register number must be at least 3 characters')
    .max(30),
  name: z.string().trim().min(2, 'Student name must be at least 2 characters').max(120),
  email: z.string().trim().email('Invalid email').max(150).optional().or(z.literal('')),
  phone: z.string().trim().max(25).optional().default(''),
  department: z.string().trim().min(2, 'Department is required').max(100),
  className: z.string().trim().min(2, 'Class / Section is required').max(80),
  batch: z.string().trim().max(30).optional().default(''),
  academicYear: objectIdSchema,
  semester: objectIdSchema,
  status: z.enum(['active', 'inactive', 'archived']).optional().default('active'),
});

export const subjectSchema = z.object({
  code: z.string().trim().min(2, 'Subject code is required').max(25),
  name: z.string().trim().min(2, 'Subject name is required').max(150),
  department: z.string().trim().min(2, 'Department is required').max(100),
  className: z.string().trim().min(2, 'Class / Section is required').max(80),
  credits: z.coerce.number().min(0).max(12).optional().default(4),
  subjectType: z
    .enum(['elective', 'lab', 'theory', 'project'])
    .optional()
    .default('elective')
    .transform((val) => (val === 'lab' ? 'lab' : 'elective')),
  academicYear: objectIdSchema,
  semester: objectIdSchema,
  assignedStaff: objectIdSchema.nullable().optional().or(z.literal('')),
  isActive: z.boolean().optional().default(true),
});

export const saveMarkEntrySchema = z.object({
  studentId: objectIdSchema,
  subjectId: objectIdSchema,
  components: z
    .object({
      cia1: z.union([z.number(), z.string(), z.null()]).optional(),
      cia2: z.union([z.number(), z.string(), z.null()]).optional(),
      cia3: z.union([z.number(), z.string(), z.null()]).optional(),
      assignment1: z.union([z.number(), z.string(), z.null()]).optional(),
      assignment2: z.union([z.number(), z.string(), z.null()]).optional(),
      seminar: z.union([z.number(), z.string(), z.null()]).optional(),
      modelExam: z.union([z.number(), z.string(), z.null()]).optional(),
    })
    .optional(),
  practicalMarks: z.union([z.number(), z.string(), z.null()]).optional(),
  remarks: z.string().trim().max(300).optional().default(''),
  reason: z.string().trim().max(400).optional().default(''),
});

export const bulkSaveMarksSchema = z.object({
  subjectId: objectIdSchema,
  entries: z.array(
    z.object({
      studentId: objectIdSchema,
      components: z
        .object({
          cia1: z.union([z.number(), z.string(), z.null()]).optional(),
          cia2: z.union([z.number(), z.string(), z.null()]).optional(),
          cia3: z.union([z.number(), z.string(), z.null()]).optional(),
          assignment1: z.union([z.number(), z.string(), z.null()]).optional(),
          assignment2: z.union([z.number(), z.string(), z.null()]).optional(),
          seminar: z.union([z.number(), z.string(), z.null()]).optional(),
          modelExam: z.union([z.number(), z.string(), z.null()]).optional(),
        })
        .optional(),
      practicalMarks: z.union([z.number(), z.string(), z.null()]).optional(),
      remarks: z.string().trim().max(300).optional().default(''),
    })
  ),
  reason: z.string().trim().max(400).optional().default(''),
});

export const createCorrectionRequestSchema = z.object({
  subjectId: objectIdSchema,
  academicYearId: objectIdSchema,
  semesterId: objectIdSchema,
  assessmentType: z.enum([
    'cia1',
    'cia2',
    'cia3',
    'assignment1',
    'assignment2',
    'seminar',
    'modelExam',
    'finalInternal',
  ]),
  reason: z
    .string()
    .trim()
    .min(5, 'Please provide a clear reason (at least 5 characters).')
    .max(500, 'Reason cannot exceed 500 characters.'),
  explanation: z.string().trim().max(1000).optional().default(''),
});

export const updateCorrectionRequestStatusSchema = z.object({
  status: z.enum(['under_review', 'approved', 'rejected', 'resolved']),
  staffResponse: z.string().trim().max(1000).optional().default(''),
  rejectionReason: z.string().trim().max(500).optional().default(''),
});

export const updateSettingsSchema = z.object({
  collegeName: z.string().trim().min(2).max(200).optional(),
  collegeCode: z.string().trim().min(1).max(30).optional(),
  collegeSubtitle: z.string().trim().max(250).optional(),
  departments: z.array(z.string().trim().min(1).max(100)).min(1).optional(),
  allowStaffEditAfterSubmit: z.boolean().optional(),
  requireReasonForSubmittedEdit: z.boolean().optional(),
  assessmentRules: z
    .object({
      ciaBestCount: z.coerce.number().int().min(1).max(3).optional(),
      ciaAggregation: z.enum(['average', 'sum']).optional(),
      finalMax: z.coerce.number().min(1).max(100).optional(),
      decimalPlaces: z.coerce.number().int().min(0).max(4).optional(),
      passPercentage: z.coerce.number().min(0).max(100).optional(),
      allowDecimalEntry: z.boolean().optional(),
      roundingMode: z.enum(['half_up', 'nearest']).optional(),
      components: z
        .array(
          z.object({
            key: z.string().trim().min(1),
            label: z.string().trim().min(1).max(60),
            shortLabel: z.string().trim().min(1).max(20),
            maxMarks: z.coerce.number().min(1).max(500),
            group: z.enum(['cia', 'assignment', 'seminar', 'model']),
          })
        )
        .min(1)
        .optional(),
    })
    .optional(),
});

