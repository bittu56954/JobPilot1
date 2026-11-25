const mongoose = require('mongoose');

const integrationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    providerKey: {
      type: String,
      required: true,
    },
    providerName: {
      type: String,
      required: true,
    },
    capabilities: [{ type: String }],
    boardToken: {
      type: String,
      default: '',
      trim: true,
    },
    isDiscoveryConnected: {
      type: Boolean,
      default: false,
    },
    isConnected: {
      type: Boolean,
      default: false,
    },
    apiKeyMasked: {
      type: String,
      default: '',
    },
    lastSyncAt: {
      type: Date,
      default: null,
    },
    syncStatus: {
      type: String,
      enum: ['never_synced', 'syncing', 'success', 'failed'],
      default: 'never_synced',
    },
    errorMessage: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

integrationSchema.index({ userId: 1, providerKey: 1 }, { unique: true });

module.exports = mongoose.model('Integration', integrationSchema);
