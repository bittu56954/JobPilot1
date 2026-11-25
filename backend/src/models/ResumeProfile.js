const mongoose = require('mongoose');

const resumeProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    resumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resume',
      required: true,
      index: true,
    },
    headline: {
      type: String,
      default: '',
    },
    summary: {
      type: String,
      default: '',
    },
    primarySkills: [{ type: String }],
    secondarySkills: [{ type: String }],
    totalExperienceYears: {
      type: Number,
      default: 0,
    },
    highestEducation: {
      degree: { type: String, default: '' },
      field: { type: String, default: '' },
      institution: { type: String, default: '' },
      graduationYear: { type: Number, default: null },
    },
    workHistory: [
      {
        company: { type: String, required: true },
        title: { type: String, required: true },
        location: { type: String, default: '' },
        startDate: { type: String, default: '' },
        endDate: { type: String, default: '' },
        isCurrent: { type: Boolean, default: false },
        highlights: [{ type: String }],
      },
    ],
    certifications: [
      {
        name: { type: String, required: true },
        issuer: { type: String, default: '' },
        issueYear: { type: Number, default: null },
      },
    ],
    projects: [
      {
        title: { type: String, required: true },
        technologies: [{ type: String }],
        summary: { type: String, default: '' },
        url: { type: String, default: '' },
      },
    ],
    languages: [{ type: String }],
  },
  { timestamps: true }
);

resumeProfileSchema.index({ userId: 1, resumeId: 1 }, { unique: true });

module.exports = mongoose.model('ResumeProfile', resumeProfileSchema);
