import mongoose from 'mongoose';

const markEntrySchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
    },
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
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
    components: {
      cia1: { type: Number, default: null, min: 0 },
      cia2: { type: Number, default: null, min: 0 },
      cia3: { type: Number, default: null, min: 0 },
      assignment1: { type: Number, default: null, min: 0 },
      assignment2: { type: Number, default: null, min: 0 },
      seminar: { type: Number, default: null, min: 0 },
      modelExam: { type: Number, default: null, min: 0 },
    },
    // Separate Practical / Lab mark (max 40). Never added to Theory /25 internal calculation.
    practicalMarks: {
      type: Number,
      default: null,
      min: 0,
      max: 40,
    },
    calculated: {
      bestCiaKeys: { type: [String], default: [] },
      droppedCiaKeys: { type: [String], default: [] },
      bestCiaValues: { type: [Number], default: [] },
      ciaAverage: { type: Number, default: 0 },
      assignmentTotal: { type: Number, default: 0 },
      seminarMarks: { type: Number, default: 0 },
      modelMarks: { type: Number, default: 0 },
      rawTotal: { type: Number, default: 0 },
      rawTotalMax: { type: Number, default: 120 },
      finalInternal: { type: Number, default: 0 },
      finalMax: { type: Number, default: 25 },
      percentage: { type: Number, default: 0 },
      grade: { type: String, default: 'Pending' },
      resultStatus: {
        type: String,
        enum: ['Pass', 'At Risk', 'Pending'],
        default: 'Pending',
      },
      isComplete: { type: Boolean, default: false },
      missingComponents: { type: [String], default: [] },
      formulaSummary: { type: String, default: '' },
      calculatedAt: { type: Date, default: null },
      rulesVersion: { type: Number, default: 1 },
    },
    status: {
      type: String,
      enum: ['draft', 'submitted', 'locked'],
      default: 'draft',
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    enteredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    submittedBy: {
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

markEntrySchema.index(
  { student: 1, subject: 1, academicYear: 1, semester: 1 },
  { unique: true }
);
markEntrySchema.index({ subject: 1, status: 1 });
markEntrySchema.index({ academicYear: 1, semester: 1, subject: 1 });
markEntrySchema.index({ 'calculated.finalInternal': -1 });

export const MarkEntry = mongoose.model('MarkEntry', markEntrySchema);

