/**
 * JobPilot AI - Centralized Application & Matching Constants
 * Single Source of Truth for eligibility thresholds, provider definitions, and lifecycle states.
 */

module.exports = {
  // Requirement: Resume Matching Score — 65% Threshold
  DEFAULT_MATCH_THRESHOLD: 65,

  // Application Lifecycle Statuses
  APPLICATION_STATUS: {
    DISCOVERED: 'Discovered',
    EVALUATED: 'Evaluated',
    BELOW_MATCH_THRESHOLD: 'Below Match Threshold',
    MATCHED: 'Matched',
    ELIGIBLE: 'Eligible',
    MATCH_ELIGIBLE: 'Match Eligible',
    AWAITING_REQUIRED_INFO: 'Awaiting Required Information',
    READY_TO_APPLY: 'Ready to Apply',
    READY_TO_SUBMIT: 'Ready to Submit',
    QUEUED: 'Queued',
    SUBMITTING: 'Submitting',
    APPLYING: 'Applying',
    APPLIED: 'Applied',
    APPLIED_VERIFIED: 'Applied — Verified',
    NOT_VERIFIED: 'NOT VERIFIED',
    SKIPPED: 'Skipped',
    SUBMITTED: 'Submitted',
    SUBMISSION_UNCONFIRMED: 'Submission Unconfirmed',
    AWAITING_APPROVAL: 'Awaiting Approval',
    REQUIRES_USER_ACTION: 'Requires User Action',
    IN_PROCESS_OTP_REQUIRED: 'In Process — OTP Required',
    IN_PROCESS: 'In Process',
    FAILED: 'Failed',
    APPLICATION_FAILED: 'Application Failed',
    SUBMISSION_FAILED: 'Submission Failed',
    AUTHENTICATION_REQUIRED: 'Authentication Required',
    ACCESS_RESTRICTED: 'Access Restricted',
    OUTCOME_UNKNOWN: 'Outcome Unknown',
    ALREADY_APPLIED: 'Already Applied',
    UNDER_REVIEW: 'Under Review',
    INTERVIEW: 'Interview',
    OFFER: 'Offer',
    REJECTED: 'Rejected',
    WITHDRAWN: 'Withdrawn',
    CLOSED: 'Closed',
    ARCHIVED: 'Archived',
  },

  // Confirmed Application Statuses (strictly verified external confirmations only)
  // Plain 'Applied' without external confirmation evidence is NOT treated as externally verified.
  CONFIRMED_APPLICATION_STATUSES: [
    'Applied — Verified',
    'Submitted',
    'Under Review',
    'Interview',
    'Offer',
  ],

  // Supported Platforms
  PLATFORM_KEYS: {
    NAUKRI: 'naukri',
    LINKEDIN: 'linkedin',
    GREENHOUSE: 'greenhouse',
    LEVER: 'lever',
  },

  // Background Daily Scheduling defaults
  SCHEDULER_CONFIG: {
    DEFAULT_INTERVAL_MS: 24 * 60 * 60 * 1000, // 24 hours
    DEFAULT_DAILY_LIMIT: 10,
    MAX_DAILY_LIMIT: 50,
  },
};
