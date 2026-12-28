import mongoose from 'mongoose';

const subjectSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Subject code is required'],
      trim: true,
      uppercase: true,
      maxlength: 25,
    },
    name: {
      type: String,
      required: [true, 'Subject name is required'],
      trim: true,
      minlength: 2,
      maxlength: 150,
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
      maxlength: 100,
    },
    className: {
      type: String,
      required: [true, 'Class / Section is required'],
      trim: true,
      maxlength: 80,
    },
    credits: {
      type: Number,
      default: 4,
      min: 0,
      max: 12,
    },
    subjectType: {
      type: String,
      enum: ['elective', 'lab', 'theory', 'project'],
      default: 'elective',
    },
    academicYear: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: [true, 'Academic year is required'],
    },
    semester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
      required: [true, 'Semester is required'],
    },
    assignedStaff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // Student-facing result publication lifecycle
    resultsStatus: {
      type: String,
      enum: ['unpublished', 'published', 'temporarily_unavailable'],
      default: 'unpublished',
    },
    wasPublished: {
      type: Boolean,
      default: false,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    publishedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    unlockedAt: {
      type: Date,
      default: null,
    },
    unlockedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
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

subjectSchema.index(
  { code: 1, academicYear: 1, semester: 1, department: 1, className: 1 },
  { unique: true }
);
subjectSchema.index({ assignedStaff: 1, academicYear: 1, semester: 1 });
subjectSchema.index({ department: 1, className: 1 });

export const Subject = mongoose.model('Subject', subjectSchema);

