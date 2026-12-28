import mongoose from 'mongoose';

export const ASSESSMENT_TYPES = [
  'cia1',
  'cia2',
  'cia3',
  'assignment1',
  'assignment2',
  'seminar',
  'modelExam',
  'finalInternal',
];

export const ASSESSMENT_LABELS = {
  cia1: 'CIA 1',
  cia2: 'CIA 2',
  cia3: 'CIA 3',
  assignment1: 'Assignment 1',
  assignment2: 'Assignment 2',
  seminar: 'Seminar',
  modelExam: 'Model Exam',
  finalInternal: 'Final Internal Mark',
};

const markCorrectionRequestSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
    },
    registerNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 30,
    },
    studentName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
    },
    subjectCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    subjectName: {
      type: String,
      required: true,
      trim: true,
    },
    academicYear: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true,
    },
    semester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
      required: true,
    },
    semesterName: {
      type: String,
      required: true,
      trim: true,
    },
    department: {
      type: String,
      required: true,
      trim: true,
    },
    className: {
      type: String,
      required: true,
      trim: true,
    },
    assignedStaff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assessmentType: {
      type: String,
      enum: ASSESSMENT_TYPES,
      required: true,
    },
    assessmentLabel: {
      type: String,
      required: true,
      trim: true,
    },
    currentMark: {
      type: Number,
      required: true,
      min: 0,
    },
    maxMark: {
      type: Number,
      required: true,
      min: 1,
    },
    reason: {
      type: String,
      required: [true, 'Reason for correction request is required'],
      trim: true,
      minlength: 5,
      maxlength: 500,
    },
    explanation: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: ['pending', 'under_review', 'approved', 'rejected', 'resolved'],
      default: 'pending',
    },
    staffResponse: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedByName: {
      type: String,
      default: '',
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    statusUpdatedAt: {
      type: Date,
      default: Date.now,
    },
    studentLastSeenAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Prevent duplicate active (pending / under_review) requests for the same student, subject & assessment
markCorrectionRequestSchema.index(
  { student: 1, subject: 1, assessmentType: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['pending', 'under_review'] } },
  }
);

markCorrectionRequestSchema.index({ registerNumber: 1, createdAt: -1 });
markCorrectionRequestSchema.index({ assignedStaff: 1, status: 1, createdAt: -1 });
markCorrectionRequestSchema.index({ subject: 1, status: 1 });
markCorrectionRequestSchema.index({ status: 1, createdAt: -1 });

export const MarkCorrectionRequest = mongoose.model(
  'MarkCorrectionRequest',
  markCorrectionRequestSchema
);

