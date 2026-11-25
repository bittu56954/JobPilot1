const mongoose = require('mongoose');

const resumeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    fileName: {
      type: String,
      required: true,
    },
    originalName: {
      type: String,
      required: true,
    },
    filePath: {
      type: String,
      required: true,
    },
    storageType: {
      type: String,
      enum: ['local', 's3'],
      default: 'local',
    },
    s3Key: {
      type: String,
      default: null,
    },
    fileSize: {
      type: Number,
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    version: {
      type: Number,
      default: 1,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    parsingStatus: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: 'completed',
    },
    parsingError: {
      type: String,
      default: null,
    },
    rawText: {
      type: String,
      default: '',
    },
    parsedData: {
      fullName: { type: String, default: '' },
      headline: { type: String, default: '' },
      targetJobTitles: [{ type: String }],
      email: { type: String, default: '' },
      phone: { type: String, default: '' },
      skills: [{ type: String }],
      experienceYears: { type: Number, default: 0 },
      workExperience: [
        {
          title: String,
          company: String,
          duration: String,
          description: String,
        },
      ],
      education: [
        {
          degree: String,
          institution: String,
          year: String,
        },
      ],
      certifications: [{ type: String }],
      projects: [
        {
          title: String,
          description: String,
        },
      ],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Resume', resumeSchema);
