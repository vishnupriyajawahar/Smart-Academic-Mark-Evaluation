import mongoose from 'mongoose';

const componentRuleSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    shortLabel: { type: String, required: true },
    maxMarks: { type: Number, required: true, min: 1 },
    group: { type: String, enum: ['cia', 'assignment', 'seminar', 'model'], required: true },
  },
  { _id: false }
);

const settingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: 'default',
    },
    collegeName: {
      type: String,
      default: "St. Xavier's Institute of Engineering & Science",
      trim: true,
      maxlength: 200,
    },
    collegeCode: {
      type: String,
      default: 'SXIES',
      trim: true,
      maxlength: 30,
    },
    collegeSubtitle: {
      type: String,
      default: 'Autonomous · Affiliated to State University · NAAC Accredited A+',
      trim: true,
      maxlength: 250,
    },
    departments: {
      type: [String],
      default: [
        'Computer Science',
        'Information Technology',
        'Electronics & Communication',
        'Mathematics',
        'Commerce',
      ],
    },
    allowStaffEditAfterSubmit: {
      type: Boolean,
      default: true,
    },
    requireReasonForSubmittedEdit: {
      type: Boolean,
      default: true,
    },
    assessmentRules: {
      version: { type: Number, default: 1 },
      ciaBestCount: { type: Number, default: 2, min: 1, max: 3 },
      ciaAggregation: { type: String, enum: ['average', 'sum'], default: 'average' },
      finalMax: { type: Number, default: 25, min: 1, max: 100 },
      decimalPlaces: { type: Number, default: 2, min: 0, max: 4 },
      passPercentage: { type: Number, default: 50, min: 0, max: 100 },
      allowDecimalEntry: { type: Boolean, default: true },
      roundingMode: { type: String, enum: ['half_up', 'nearest'], default: 'half_up' },
      components: {
        type: [componentRuleSchema],
        default: () => [
          { key: 'cia1', label: 'CIA 1', shortLabel: 'CIA 1', maxMarks: 30, group: 'cia' },
          { key: 'cia2', label: 'CIA 2', shortLabel: 'CIA 2', maxMarks: 30, group: 'cia' },
          { key: 'cia3', label: 'CIA 3', shortLabel: 'CIA 3', maxMarks: 30, group: 'cia' },
          { key: 'assignment1', label: 'Assignment 1', shortLabel: 'A1', maxMarks: 5, group: 'assignment' },
          { key: 'assignment2', label: 'Assignment 2', shortLabel: 'A2', maxMarks: 5, group: 'assignment' },
          { key: 'seminar', label: 'Seminar', shortLabel: 'Sem', maxMarks: 5, group: 'seminar' },
          { key: 'modelExam', label: 'Model Exam', shortLabel: 'Model', maxMarks: 75, group: 'model' },
        ],
      },
    },
    updatedBy: {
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

export const Settings = mongoose.model('Settings', settingsSchema);

