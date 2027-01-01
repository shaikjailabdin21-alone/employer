const mongoose = require('mongoose');
const { TEST_STATUSES } = require('../utils/constants');

const subjectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    isEditableOther: { type: Boolean, default: false },
    topics: { type: [String], default: [] },
    maxMarks: { type: Number, required: true, min: 1, max: 1000, default: 100 },
    passingMarks: { type: Number, required: true, min: 0, default: 40 },
  },
  { _id: true }
);

const testSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Test title is required'],
      trim: true,
      maxlength: 140,
    },
    code: {
      type: String,
      required: [true, 'Test code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 32,
    },
    weekNumber: {
      type: Number,
      required: true,
      min: 1,
      max: 53,
    },
    year: {
      type: Number,
      required: true,
      default: () => new Date().getFullYear(),
    },
    testDate: {
      type: Date,
      required: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    subjects: {
      type: [subjectSchema],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one subject is required',
      },
    },
    allowCustomOtherSubject: {
      type: Boolean,
      default: true,
    },
    assignedDepartments: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Department' }],
      default: [],
    },
    assignedTeams: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Team' }],
      default: [],
    },
    status: {
      type: String,
      enum: TEST_STATUSES,
      default: 'draft',
      index: true,
    },
    publishedAt: {
      type: Date,
      default: null,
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
  { timestamps: true }
);

testSchema.index({ year: -1, weekNumber: -1 });

module.exports = mongoose.model('Test', testSchema);
