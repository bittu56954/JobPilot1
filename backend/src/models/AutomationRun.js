const mongoose = require('mongoose');

const automationRunSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['running', 'completed', 'failed', 'stopped'],
      default: 'completed',
    },
    jobsEvaluated: { type: Number, default: 0 },
    jobsMatched: { type: Number, default: 0 },
    applicationsQueued: { type: Number, default: 0 },
    applicationsSubmitted: { type: Number, default: 0 },
    errorsEncountered: [{ type: String }],
    summary: { type: String, default: '' },
    executionTimeMs: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AutomationRun', automationRunSchema);
