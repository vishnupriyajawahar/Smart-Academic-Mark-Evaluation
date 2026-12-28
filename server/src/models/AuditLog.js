import mongoose from 'mongoose';

const changeItemSchema = new mongoose.Schema(
  {
    field: { type: String, required: true },
    label: { type: String, required: true },
    oldValue: { type: mongoose.Schema.Types.Mixed, default: null },
    newValue: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: false }
);

const auditLogSchema = new mongoose.Schema(
  {
    entityType: {
      type: String,
      enum: [
        'mark',
        'correction_request',
        'student',
        'student_account',
        'subject',
        'academic_year',
        'semester',
        'staff',
        'settings',
        'backup',
        'auth',
      ],
      required: true,
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    action: {
      type: String,
      enum: [
        'CREATE',
        'UPDATE',
        'DELETE',
        'CALCULATE',
        'SUBMIT',
        'PUBLISH',
        'UNLOCK',
        'LOGIN',
        'BACKUP_EXPORT',
        'BACKUP_RESTORE',
        'SETTINGS_UPDATE',
      ],
      required: true,
    },
    description: {
      type: String,
      required: true,
      maxlength: 500,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    performedByName: {
      type: String,
      default: 'System',
    },
    performedByRole: {
      type: String,
      default: 'system',
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      default: null,
    },
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      default: null,
    },
    academicYear: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      default: null,
    },
    semester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
      default: null,
    },
    changes: {
      type: [changeItemSchema],
      default: [],
    },
    reason: {
      type: String,
      trim: true,
      default: '',
      maxlength: 400,
    },
    ipAddress: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ entityType: 1, createdAt: -1 });
auditLogSchema.index({ student: 1, subject: 1, createdAt: -1 });
auditLogSchema.index({ performedBy: 1, createdAt: -1 });

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);

