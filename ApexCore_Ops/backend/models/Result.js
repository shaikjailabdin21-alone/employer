const mongoose = require('mongoose');
const { RESULT_STATUSES } = require('../utils/constants');

const selectedSubjectSchema = new mongoose.Schema(
  {
    subjectId: { type: mongoose.Schema.Types.ObjectId, required: true },
    subjectName: { type: String, required: true, trim: true },
    customSubjectLabel: { type: String, trim: true, maxlength: 100, default: '' },
    selectedTopic: { type: String, trim: true, maxlength: 150, default: '' },
  },
  { _id: false }
);

const subjectScoreSchema = new mongoose.Schema(
  {
    subjectId: { type: mongoose.Schema.Types.ObjectId, default: null },
    subjectName: { type: String, required: true, trim: true },
    customSubjectLabel: { type: String, trim: true, maxlength: 100, default: '' },
    topic: { type: String, trim: true, maxlength: 150, default: '' },
    marksObtained: { type: Number, required: true, min: 0 },
    maxMarks: { type: Number, required: true, min: 1 },
    percentage: { type: Number, default: 0, min: 0, max: 100 },
    passingMarks: { type: Number, default: 0, min: 0 },
    remarks: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { _id: false }
);

const resultSchema = new mongoose.Schema(
  {
    test: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Test',
      required: true,
      index: true,
    },
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    selectedSubjects: {
      type: [selectedSubjectSchema],
      default: [],
    },
    subjectScores: {
      type: [subjectScoreSchema],
      default: [],
    },
    totalObtained: { type: Number, default: 0, min: 0 },
    totalMax: { type: Number, default: 0, min: 0 },
    percentage: { type: Number, default: 0, min: 0, max: 100 },
    grade: { type: String, trim: true, default: 'N/A' },
    passed: { type: Boolean, default: false },
    status: {
      type: String,
      enum: RESULT_STATUSES,
      default: 'selected',
      index: true,
    },
    overallRemarks: { type: String, trim: true, maxlength: 500, default: '' },
    gradedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    gradedAt: { type: Date, default: null },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

resultSchema.index({ test: 1, employee: 1 }, { unique: true });

resultSchema.methods.recalculateTotals = function recalculateTotals() {
  if (!this.subjectScores || this.subjectScores.length === 0) {
    this.totalObtained = 0;
    this.totalMax = 0;
    this.percentage = 0;
    this.grade = 'N/A';
    this.passed = false;
    return;
  }
  this.subjectScores.forEach((s) => {
    const subMax = Number(s.maxMarks || 0);
    const subObt = Number(s.marksObtained || 0);
    s.percentage = subMax > 0 ? Math.round((subObt / subMax) * 10000) / 100 : 0;
  });
  const obtained = this.subjectScores.reduce((sum, s) => sum + Number(s.marksObtained || 0), 0);
  const max = this.subjectScores.reduce((sum, s) => sum + Number(s.maxMarks || 0), 0);
  const pct = max > 0 ? Math.round((obtained / max) * 10000) / 100 : 0;
  this.totalObtained = obtained;
  this.totalMax = max;
  this.percentage = pct;
  this.passed = this.subjectScores.every((s) => s.marksObtained >= (s.passingMarks || 0));

  if (pct >= 90) this.grade = 'A+';
  else if (pct >= 80) this.grade = 'A';
  else if (pct >= 70) this.grade = 'B+';
  else if (pct >= 60) this.grade = 'B';
  else if (pct >= 50) this.grade = 'C';
  else if (pct >= 40) this.grade = 'D';
  else this.grade = 'F';
};

module.exports = mongoose.model('Result', resultSchema);
