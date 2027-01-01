const mongoose = require('mongoose');
const { EMPLOYMENT_STATUSES } = require('../utils/constants');

const teamHistorySchema = new mongoose.Schema(
  {
    team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null },
    teamName: { type: String, required: true, trim: true },
    roleInTeam: { type: String, enum: ['member', 'leader'], default: 'member' },
    joinedAt: { type: Date, default: Date.now },
    leftAt: { type: Date, default: null },
    reason: { type: String, trim: true, default: '' },
  },
  { _id: true }
);

const academyStartupInterestSchema = new mongoose.Schema(
  {
    // null explicitly represents "not yet recorded" vs an explicit 0%
    academyInterestPercent: { type: Number, min: 0, max: 100, default: null },
    startupInterestPercent: { type: Number, min: 0, max: 100, default: null },
    interestLevel: {
      type: String,
      enum: ['', 'low', 'moderate', 'high', 'very_high'],
      default: '',
    },
    careerPreferences: { type: String, trim: true, maxlength: 500, default: '' },
    areasOfInterest: { type: [String], default: [] },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedAt: { type: Date, default: null },
  },
  { _id: false }
);

const visitJoiningScheduleSchema = new mongoose.Schema(
  {
    expectedVisitDate: { type: Date, default: null },
    expectedArrivalTime: { type: String, trim: true, maxlength: 20, default: '' },
    actualArrivalDate: { type: Date, default: null },
    actualArrivalTime: { type: String, trim: true, maxlength: 20, default: '' },
    status: {
      type: String,
      enum: ['', 'scheduled', 'confirmed', 'visited', 'joined', 'rescheduled', 'no_show', 'cancelled'],
      default: '',
    },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedAt: { type: Date, default: null },
  },
  { _id: false }
);

const employeeSchema = new mongoose.Schema(
  {
    // Internal relationship key ALWAYS uses MongoDB ObjectId of User
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    // Unique business identifier (NOT used as foreign key)
    employeeId: {
      type: String,
      required: [true, 'Employee ID is required'],
      unique: true,
      uppercase: true,
      trim: true,
      minlength: [2, 'Employee ID must be at least 2 characters'],
      maxlength: [32, 'Employee ID cannot exceed 32 characters'],
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 30,
      default: '',
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: [true, 'Department is required'],
      index: true,
    },
    designation: {
      type: String,
      required: [true, 'Designation is required'],
      trim: true,
      maxlength: 100,
    },
    joiningDate: {
      type: Date,
      required: [true, 'Joining date is required'],
    },
    employmentStatus: {
      type: String,
      enum: Object.values(EMPLOYMENT_STATUSES),
      default: EMPLOYMENT_STATUSES.ACTIVE,
      index: true,
    },
    resignationDate: {
      type: Date,
      default: null,
    },
    resignationReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    // Single active primary team per employee
    primaryTeam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      default: null,
      index: true,
    },
    teamHistory: {
      type: [teamHistorySchema],
      default: [],
    },
    address: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    emergencyContact: {
      name: { type: String, trim: true, default: '' },
      relation: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
    },
    skills: {
      type: [String],
      default: [],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    academyStartupInterest: {
      type: academyStartupInterestSchema,
      default: () => ({}),
    },
    visitJoiningSchedule: {
      type: visitJoiningScheduleSchema,
      default: () => ({}),
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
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
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

employeeSchema.index({ employmentStatus: 1, department: 1 });
employeeSchema.index({ fullName: 'text', employeeId: 'text', designation: 'text', email: 'text' });

module.exports = mongoose.model('Employee', employeeSchema);
