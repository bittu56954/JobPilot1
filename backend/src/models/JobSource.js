const mongoose = require('mongoose');

const jobSourceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    baseUrl: {
      type: String,
      required: true,
    },
    sourceType: {
      type: String,
      enum: ['ats', 'career_feed', 'direct_api', 'official_board'],
      default: 'career_feed',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    supportsDirectApply: {
      type: Boolean,
      default: true,
    },
    rateLimitPerMinute: {
      type: Number,
      default: 60,
    },
    lastHealthCheckAt: {
      type: Date,
      default: Date.now,
    },
    healthStatus: {
      type: String,
      enum: ['healthy', 'degraded', 'offline'],
      default: 'healthy',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('JobSource', jobSourceSchema);
