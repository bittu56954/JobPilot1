const mongoose = require('mongoose');

const applicationSchema = new mongoose.Schema(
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
    matchScore: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: [
        'Discovered',
        'Evaluated',
        'Below Match Threshold',
        'Eligible',
        'Match Eligible',
        'Awaiting Required Information',
        'Ready to Apply',
        'Ready to Submit',
        'Queued',
        'Submitting',
        'Applying',
        'Applied — Verified',
        'NOT VERIFIED',
        'Skipped',
        'Applied',
        'Submitted',
        'Submission Unconfirmed',
        'Outcome Unknown',
        'Application Failed',
        'Submission Failed',
        'Authentication Required',
        'Access Restricted',
        'Requires User Action',
        'In Process — OTP Required',
        'In Process',
        'Already Applied',
        'Expired',
        // Existing statuses kept for backward compatibility with existing Atlas records:
        'Awaiting Approval',
        'Under Review',
        'Interview',
        'Rejected',
        'Offer',
        'Withdrawn',
        'Closed',
        'Archived',
      ],
      default: 'Requires User Action',
      index: true,
    },
    submissionMethod: {
      type: String,
      enum: ['auto', 'manual', 'direct_api'],
      default: 'manual',
    },
    submissionTimestamp: {
      type: Date,
      default: null,
    },
    applicationPlatform: {
      type: String,
      default: 'Naukri.com',
    },
    submissionConfirmationInfo: {
      type: String,
      default: null,
    },
    externalReferenceId: {
      type: String,
      default: null,
    },
    appliedUrl: {
      type: String,
      default: '',
    },
    // OTP / In-Process workflow additions:
    verificationType: {
      type: String,
      enum: [
        'None',
        'OTP Required',
        'Email Verification Required',
        'Mobile Verification Required',
        'Human Verification Required',
        'Authentication Challenge',
      ],
      default: 'None',
    },
    pausedAt: {
      type: Date,
      default: null,
    },
    lastWorkflowCheckpoint: {
      type: String,
      default: null,
    },
    lastVerificationTimestamp: {
      type: Date,
      default: null,
    },
    answeredQuestions: [
      {
        questionText: { type: String, required: true },
        answer: { type: String, required: true },
        explanation: { type: String, default: '' },
        source: { type: String, default: 'resume' }, // 'resume' | 'profile' | 'system_default'
      },
    ],
    notes: {
      type: String,
      default: '',
    },
    interviewDate: {
      type: Date,
      default: null,
    },
    errorDetails: {
      type: String,
      default: null,
    },
    retryCount: {
      type: Number,
      default: 0,
    },
    // Archival metadata for auditability and preservation
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
    archiveReason: {
      type: String,
      default: null,
    },
    originalStatusBeforeArchival: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

// Prevent duplicate application records for the same user and job
applicationSchema.index({ userId: 1, jobId: 1 }, { unique: true });

module.exports = mongoose.model('Application', applicationSchema);
