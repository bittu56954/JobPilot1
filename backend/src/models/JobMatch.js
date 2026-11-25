const mongoose = require('mongoose');

const jobMatchSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      required: true,
      index: true,
    },
    resumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resume',
      required: true,
    },
    overallScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    breakdown: {
      skillsScore: { type: Number, default: 0 },
      experienceScore: { type: Number, default: 0 },
      responsibilitiesScore: { type: Number, default: 0 },
      educationScore: { type: Number, default: 0 },
      preferencesScore: { type: Number, default: 0 },
    },
    matchedSkills: [{ type: String }],
    missingSkills: [{ type: String }],
    isEligible: {
      type: Boolean,
      default: false,
    },
    eligibilityReasons: [{ type: String }],
    explanation: {
      type: String,
      default: '',
    },
    scoringVersion: {
      type: String,
      default: 'v1.0-weighted',
    },
    calculatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

jobMatchSchema.index({ userId: 1, jobId: 1 }, { unique: true });

module.exports = mongoose.model('JobMatch', jobMatchSchema);
