import mongoose from 'mongoose';

const studentSchema = new mongoose.Schema(
  {
    registerNumber: {
      type: String,
      required: [true, 'Register number is required'],
      trim: true,
      uppercase: true,
      maxlength: 30,
    },
    name: {
      type: String,
      required: [true, 'Student name is required'],
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      maxlength: 150,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
      maxlength: 25,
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
    batch: {
      type: String,
      trim: true,
      default: '',
      maxlength: 30,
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
    status: {
      type: String,
      enum: ['active', 'inactive', 'archived'],
      default: 'active',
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

// Prevent duplicate register numbers within the same academic year & semester context
studentSchema.index(
  { registerNumber: 1, academicYear: 1, semester: 1 },
  { unique: true }
);
studentSchema.index({ academicYear: 1, semester: 1, department: 1, className: 1 });
studentSchema.index({ name: 'text', registerNumber: 'text' });

export const Student = mongoose.model('Student', studentSchema);

