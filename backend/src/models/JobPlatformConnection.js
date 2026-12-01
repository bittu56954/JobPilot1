const mongoose = require('mongoose');

const jobPlatformConnectionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    platformKey: {
      type: String,
      required: true,
      enum: ['linkedin', 'naukri'],
    },
    platformName: {
      type: String,
      required: true,
    },
    profileUrl: {
      type: String,
      required: true,
      trim: true,
    },
    // Distinguish a saved profile URL from an authorized working integration:
    // A profile URL alone does NOT grant API access or private application capabilities
    isProfileUrlSaved: {
      type: Boolean,
      default: true,
    },
    isApiAuthorized: {
      type: Boolean,
      default: false,
    },
    authorizationStatus: {
      type: String,
      enum: ['not_connected', 'connecting', 'challenge_required', 'connected', 'connection_failed', 'url_saved_only', 'pending_credentials', 'authorized', 'disconnected'],
      default: 'not_connected',
    },
    // Official API setup & requirements description
    officialApiRequirements: {
      type: String,
      default: '',
    },
    // Encrypted OAuth tokens (when official OAuth 2.0 flow is completed)
    encryptedAccessToken: {
      type: String,
      default: null,
      select: false,
    },
    // Multi-user Naukri credentials (securely AES-256-GCM encrypted, never returned in API / JSON)
    encryptedNaukriUsername: {
      type: String,
      default: null,
      select: false,
    },
    encryptedNaukriPassword: {
      type: String,
      default: null,
      select: false,
    },
    naukriAccountIdentifier: {
      type: String,
      default: '', // Masked account identifier (e.g. k***0@gmail.com) safe for UI display
    },
    tokenExpiresAt: {
      type: Date,
      default: null,
    },
    scopes: [{ type: String }],
    oauthState: {
      type: String,
      default: null,
    },
    // Integration notes and permissions information
    statusNotice: {
      type: String,
      default: 'Profile URL saved for candidate referencing. Private job feeds and automatic submission require official developer authorization.',
    },
    lastUpdated: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// One connection record per platform per user (ensures multi-tenant user isolation)
jobPlatformConnectionSchema.index({ userId: 1, platformKey: 1 }, { unique: true });

module.exports = mongoose.model('JobPlatformConnection', jobPlatformConnectionSchema);
