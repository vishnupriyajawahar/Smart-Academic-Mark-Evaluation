import mongoose from 'mongoose';

const semesterSchema = new mongoose.Schema(
  {
    academicYear: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: [true, 'Academic year is required'],
    },
    number: {
      type: Number,
      required: [true, 'Semester number is required'],
      min: 1,
      max: 12,
    },
    name: {
      type: String,
      required: [true, 'Semester name is required'],
      trim: true,
      maxlength: 50,
    },
    term: {
      type: String,
      enum: ['odd', 'even'],
      required: true,
    },
    startDate: {
      type: Date,
      default: null,
    },
    endDate: {
      type: Date,
      default: null,
    },
    isCurrent: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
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

semesterSchema.index({ academicYear: 1, number: 1 }, { unique: true });
semesterSchema.index({ academicYear: 1, isCurrent: 1 });

export const Semester = mongoose.model('Semester', semesterSchema);

