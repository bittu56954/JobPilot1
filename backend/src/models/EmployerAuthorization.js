const mongoose = require('mongoose');

const employerAuthorizationSchema = new mongoose.Schema(
  {
    organizationName: {
      type: String,
      required: [true, 'Organization name is required'],
      trim: true,
      index: true,
    },
    boardToken: {
      type: String,
      required: [true, 'Greenhouse board token / slug is required'],
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    authorizedContactEmail: {
      type: String,
      required: [true, 'Authorized recruiter/HR email is required'],
      trim: true,
      lowercase: true,
    },
    authorizedContactName: {
      type: String,
      required: [true, 'Authorized contact name is required'],
      trim: true,
    },
    // ATS Provider: currently greenhouse
    atsProvider: {
      type: String,
      enum: ['greenhouse', 'lever', 'workday'],
      default: 'greenhouse',
    },
    // AES-256-GCM encrypted API key (never stored in plaintext)
    encryptedApiKey: {
      type: String,
      required: [true, 'Encrypted API key is required'],
      select: false, // Never return in default queries
    },
    apiKeyMasked: {
      type: String,
      required: true,
    },
    // Submission status and permissions granted
    isAuthorizedForAutoApply: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ['pending_verification', 'authorized', 'suspended', 'revoked'],
      default: 'authorized',
      index: true,
    },
    // Scope of permission (e.g. only designated job boards or all published jobs)
    allowedDepartmentScope: [{ type: String }],
    agreementSignedAt: {
      type: Date,
      default: Date.now,
    },
    agreementIpAddress: {
      type: String,
      default: '',
    },
    verificationNotes: {
      type: String,
      default: '',
    },
    lastVerifiedAt: {
      type: Date,
      default: Date.now,
    },
    // Statistics for this specific authorized employer
    submissionCount: {
      type: Number,
      default: 0,
    },
    lastSubmissionAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('EmployerAuthorization', employerAuthorizationSchema);
