const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      index: true,
    },
    company: {
      type: String,
      required: true,
      index: true,
    },
    location: {
      type: String,
      required: true,
    },
    workplaceType: {
      type: String,
      enum: ['remote', 'hybrid', 'on-site'],
      default: 'remote',
    },
    employmentType: {
      type: String,
      enum: ['full-time', 'part-time', 'contract', 'internship'],
      default: 'full-time',
    },
    experienceLevel: {
      type: String,
      enum: ['entry', 'mid', 'senior', 'lead', 'any'],
      default: 'mid',
    },
    description: {
      type: String,
      required: true,
    },
    requiredSkills: [{ type: String }],
    preferredSkills: [{ type: String }],
    salaryMin: { type: Number, default: null },
    salaryMax: { type: Number, default: null },
    currency: { type: String, default: 'USD' },
    source: {
      type: String,
      required: true,
      default: 'JobPilot Official Feed',
    },
    sourceJobId: {
      type: String,
      required: true,
      index: true,
    },
    sourceUrl: {
      type: String,
      required: true,
    },
    isDirectApplySupported: {
      type: Boolean,
      default: true,
    },
    boardToken: {
      type: String,
      default: '',
    },
    postedDate: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['active', 'closed', 'expired'],
      default: 'active',
    },
  },
  { timestamps: true }
);

// Unique index compound on source & external sourceJobId to guarantee no duplicates
jobSchema.index({ source: 1, sourceJobId: 1 }, { unique: true });

module.exports = mongoose.model('Job', jobSchema);
