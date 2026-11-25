const mongoose = require('mongoose');

const userPreferenceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    preferredJobTitles: [{ type: String }],
    targetSkills: [{ type: String }],
    preferredLocations: [{ type: String }],
    workplaceType: {
      type: String,
      enum: ['remote', 'hybrid', 'on-site', 'any'],
      default: 'any',
    },
    salaryMin: { type: Number, default: 0 },
    salaryMax: { type: Number, default: 0 },
    currency: { type: String, default: 'USD' },
    experienceLevel: {
      type: String,
      enum: ['entry', 'mid', 'senior', 'lead', 'any'],
      default: 'any',
    },
    employmentTypes: [{ type: String }], // 'full-time', 'part-time', 'contract', 'internship'
    minMatchPercentage: { type: Number, default: 65 },
    excludedCompanies: [{ type: String }],
    preferredCompanies: [{ type: String }],
    workAuthorization: { type: String, default: '' },
    dailyApplicationLimit: { type: Number, default: 10 },
    preferredResumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resume',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('UserPreference', userPreferenceSchema);
