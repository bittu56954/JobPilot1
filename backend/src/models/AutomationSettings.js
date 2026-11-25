const mongoose = require('mongoose');

const automationSettingsSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    isEnabled: {
      type: Boolean,
      default: false, // OFF by default as required for user safety
    },
    mode: {
      type: String,
      enum: ['approval', 'automatic'],
      default: 'approval', // Safe default
    },
    minMatchScore: {
      type: Number,
      default: 65,
      min: 0,
      max: 100,
    },
    preferredJobTitles: [{ type: String }],
    dailyLimit: {
      type: Number,
      default: 10,
    },
    maxPerCompany: {
      type: Number,
      default: 2,
    },
    allowedSources: [{ type: String }],
    allowedJobTypes: [{ type: String }], // 'full-time', 'contract', etc.
    preferredLocations: [{ type: String }],
    excludedCompanies: [{ type: String }],
    autoResumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resume',
      default: null,
    },
    isPaused: {
      type: Boolean,
      default: false,
    },
    lastRunAt: {
      type: Date,
      default: null,
    },
    dailyScheduleEnabled: {
      type: Boolean,
      default: true,
    },
    scheduleCron: {
      type: String,
      default: '0 10 * * *', // Daily at 10:00 AM IST
    },
    scheduleStartTime: {
      type: String,
      default: '10:00', // 10:00 AM
    },
    scheduleStopTime: {
      type: String,
      default: '15:00', // 03:00 PM (15:00)
    },
    scheduleTimezone: {
      type: String,
      default: 'Asia/Kolkata',
    },
    automationStatus: {
      type: String,
      enum: ['Scheduled', 'Running', 'Searching', 'Applying', 'Waiting', 'Stopped'],
      default: 'Scheduled',
    },
    statusMessage: {
      type: String,
      default: 'Scheduled to run daily between 10:00 AM and 3:00 PM IST',
    },
    todayJobsDiscovered: {
      type: Number,
      default: 0,
    },
    todayEligibleJobs: {
      type: Number,
      default: 0,
    },
    todaySubmittedApplications: {
      type: Number,
      default: 0,
    },
    lastExecutionTime: {
      type: Date,
      default: null,
    },
    nextScheduledRun: {
      type: Date,
      default: null,
    },
    naukriEnabled: {
      type: Boolean,
      default: false,
    },
    naukriScheduleEnabled: {
      type: Boolean,
      default: false, // Explicitly false: background schedulers/workers must NEVER execute Naukri automation
    },
    naukriSearchKeywords: {
      type: String,
      default: '',
    },
    naukriLocation: {
      type: String,
      default: '',
    },
    naukriExperienceYears: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AutomationSettings', automationSettingsSchema);
