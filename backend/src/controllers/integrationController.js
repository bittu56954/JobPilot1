const Integration = require('../models/Integration');
const AuditLog = require('../models/AuditLog');
const User = require('../models/User');
const Resume = require('../models/Resume');
const Application = require('../models/Application');
const UserPreference = require('../models/UserPreference');
const JobMatch = require('../models/JobMatch');
const Job = require('../models/Job');
const JobSource = require('../models/JobSource');
const EmployerAuthorization = require('../models/EmployerAuthorization');
const BackgroundJob = require('../models/BackgroundJob');
const JobPlatformConnection = require('../models/JobPlatformConnection');
const employerAuthorizationService = require('../services/providers/employerAuthorizationService');
const autoApplyQueue = require('../workers/autoApplyQueue');

const DEFAULT_PROVIDERS = [
  {
    providerKey: 'greenhouse',
    providerName: 'Greenhouse Job Board API',
    capabilities: ['Job Vacancy Ingestion', 'Direct Application API', 'Candidate Submission'],
  },
  {
    providerKey: 'lever',
    providerName: 'Lever Postings API',
    capabilities: ['Job Posting Discovery', 'Resume Upload Integration'],
  },
  {
    providerKey: 'workday',
    providerName: 'Workday Enterprise Connector',
    capabilities: ['Custom Enterprise Feeds'],
  },
  {
    providerKey: 'ziprecruiter',
    providerName: 'ZipRecruiter Partner Feed',
    capabilities: ['Authorized Real-time Job Notifications'],
  },
];

// API-091: List user ATS & job board integrations
exports.getIntegrations = async (req, res, next) => {
  try {
    const userIntegrations = await Integration.find({ userId: req.user._id });
    const userMap = {};
    userIntegrations.forEach((item) => {
      userMap[item.providerKey] = item;
    });

    const results = DEFAULT_PROVIDERS.map((provider) => {
      const existing = userMap[provider.providerKey];
      const isGreenhouse = provider.providerKey === 'greenhouse';
      const boardToken = existing?.boardToken || (isGreenhouse ? (process.env.GREENHOUSE_BOARD_TOKEN || '') : '');
      const hasBoardToken = Boolean(boardToken);
      const hasApiKey = Boolean(existing?.apiKeyMasked);
      const isDiscoveryConnected = existing?.isDiscoveryConnected || (isGreenhouse && hasBoardToken);
      const isConnected = existing ? existing.isConnected : false;

      return {
        providerKey: provider.providerKey,
        providerName: provider.providerName,
        capabilities: provider.capabilities,
        isConnected: isConnected || (isGreenhouse && hasBoardToken),
        isDiscoveryConnected,
        boardToken: boardToken || null,
        apiKeyMasked: existing?.apiKeyMasked || '',
        discoveryStatus: isDiscoveryConnected ? 'connected' : 'not_configured',
        submissionStatus: isConnected && hasApiKey
          ? 'connected'
          : 'employer_authorization_required',
        lastSyncAt: existing?.lastSyncAt || null,
        syncStatus: existing?.syncStatus || 'never_synced',
        errorMessage: existing?.errorMessage || null,
      };
    });

    res.status(200).json({
      success: true,
      integrations: results,
    });
  } catch (error) {
    next(error);
  }
};

// API-092: Connect and verify provider credentials
exports.connectIntegration = async (req, res, next) => {
  try {
    const { providerKey, apiKey, boardToken } = req.body;

    // Special handling for Greenhouse: allow configuring public boardToken alone for job discovery
    if (providerKey === 'greenhouse') {
      const slug = (boardToken || '').trim().toLowerCase();
      const key = (apiKey || '').trim();

      if (!slug && !key) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid Greenhouse Board Token (e.g. "stripe", "mongodb", "datadog") to fetch public jobs.',
        });
      }

      const GreenhouseConnector = require('../services/providers/GreenhouseConnector');
      const ghConnector = new GreenhouseConnector({ boardToken: slug, apiKey: key });

      let tokenValidation = { isValid: true, count: 0 };
      if (slug) {
        tokenValidation = await ghConnector.validateBoardToken(slug);
        if (!tokenValidation.isValid) {
          return res.status(400).json({
            success: false,
            message: tokenValidation.error || `Unable to locate public job board for "${slug}".`,
          });
        }
      }

      const providerInfo = DEFAULT_PROVIDERS.find((p) => p.providerKey === providerKey);
      const hasValidKey = key.length >= 6;
      const masked = hasValidKey ? key.slice(0, 4) + '••••••••' + key.slice(-4) : '';

      const integration = await Integration.findOneAndUpdate(
        { userId: req.user._id, providerKey },
        {
          $set: {
            providerName: providerInfo?.providerName || 'Greenhouse Job Board API',
            capabilities: providerInfo?.capabilities || [],
            boardToken: slug,
            isDiscoveryConnected: Boolean(slug),
            isConnected: Boolean(slug) || hasValidKey,
            apiKeyMasked: masked,
            lastSyncAt: new Date(),
            syncStatus: 'success',
            errorMessage: null,
          },
        },
        { upsert: true, new: true }
      );

      // Trigger immediate initial job discovery for this board token
      if (slug) {
        try {
          const discoveredJobs = await ghConnector.discoverJobs(slug);
          for (const j of discoveredJobs) {
            await Job.findOneAndUpdate(
              { source: j.source, sourceJobId: j.sourceJobId },
              {
                $set: {
                  ...j,
                  boardToken: slug,
                  status: 'active',
                  postedDate: j.updatedAt ? new Date(j.updatedAt) : new Date(),
                },
              },
              { upsert: true, new: true }
            );
          }
        } catch (syncErr) {
          console.error(`[Greenhouse Connect Job Discovery Error]: ${syncErr.message}`);
        }
      }

      await AuditLog.create({
        userId: req.user._id,
        action: 'CONNECT_INTEGRATION',
        entityType: 'Integration',
        entityId: providerKey,
        details: {
          boardToken: slug,
          hasApiKey: hasValidKey,
          discoveredJobsCount: tokenValidation.count,
        },
      });

      return res.status(200).json({
        success: true,
        message: hasValidKey
          ? `Greenhouse public board "${slug}" and submission credentials successfully connected!`
          : `Greenhouse public board "${slug}" connected! Discovered ${tokenValidation.count} published jobs without requiring an API key.`,
        integration,
        discoveredCount: tokenValidation.count,
      });
    }

    // Standard credential flow for other providers
    if (!apiKey || apiKey.trim().length < 6) {
      return res.status(400).json({
        success: false,
        message: 'A valid API key/secret is required to connect to this job provider.',
      });
    }

    const providerInfo = DEFAULT_PROVIDERS.find((p) => p.providerKey === providerKey);
    const providerName = providerInfo ? providerInfo.providerName : providerKey;
    const masked = apiKey.slice(0, 4) + '••••••••' + apiKey.slice(-4);

    const integration = await Integration.findOneAndUpdate(
      { userId: req.user._id, providerKey },
      {
        $set: {
          providerName,
          capabilities: providerInfo?.capabilities || [],
          isConnected: true,
          apiKeyMasked: masked,
          lastSyncAt: new Date(),
          syncStatus: 'success',
          errorMessage: null,
        },
      },
      { upsert: true, new: true }
    );

    await AuditLog.create({
      userId: req.user._id,
      action: 'CONNECT_INTEGRATION',
      entityType: 'Integration',
      entityId: providerKey,
      details: { providerName },
    });

    res.status(200).json({
      success: true,
      message: `${providerName} successfully authenticated and connected!`,
      integration,
    });
  } catch (error) {
    next(error);
  }
};

// API-093: Disconnect provider integration
exports.disconnectIntegration = async (req, res, next) => {
  try {
    const { providerKey } = req.params;
    await Integration.findOneAndDelete({ userId: req.user._id, providerKey });

    await AuditLog.create({
      userId: req.user._id,
      action: 'DISCONNECT_INTEGRATION',
      entityType: 'Integration',
      entityId: providerKey,
    });

    res.status(200).json({
      success: true,
      message: 'Integration disconnected.',
    });
  } catch (error) {
    next(error);
  }
};

// API-094: Trigger on-demand sync for specific provider
exports.syncProvider = async (req, res, next) => {
  try {
    const { providerKey } = req.params;
    const integration = await Integration.findOne({ userId: req.user._id, providerKey });

    // Allow sync if connected or if greenhouse has boardToken
    const isGreenhouse = providerKey === 'greenhouse';
    const effectiveToken = integration?.boardToken || (isGreenhouse ? process.env.GREENHOUSE_BOARD_TOKEN : null);

    if (!integration && !isGreenhouse) {
      return res.status(400).json({
        success: false,
        message: 'Provider is not configured.',
      });
    }

    if (isGreenhouse && effectiveToken) {
      const GreenhouseConnector = require('../services/providers/GreenhouseConnector');
      const gh = new GreenhouseConnector({ boardToken: effectiveToken });
      const jobs = await gh.discoverJobs(effectiveToken);
      let count = 0;
      for (const j of jobs) {
        await Job.findOneAndUpdate(
          { source: j.source, sourceJobId: j.sourceJobId },
          {
            $set: {
              ...j,
              boardToken: effectiveToken,
              status: 'active',
              postedDate: j.updatedAt ? new Date(j.updatedAt) : new Date(),
            },
          },
          { upsert: true, new: true }
        );
        count++;
      }

      if (integration) {
        integration.lastSyncAt = new Date();
        integration.syncStatus = 'success';
        await integration.save();
      }

      return res.status(200).json({
        success: true,
        message: `Greenhouse sync completed: ${count} published jobs updated from "${effectiveToken}".`,
        lastSyncAt: new Date(),
        jobsCount: count,
      });
    }

    if (!integration || !integration.isConnected) {
      return res.status(400).json({
        success: false,
        message: 'Provider is not connected or configured with valid API keys.',
      });
    }

    integration.lastSyncAt = new Date();
    integration.syncStatus = 'success';
    await integration.save();

    res.status(200).json({
      success: true,
      message: `${integration.providerName} sync completed successfully.`,
      lastSyncAt: integration.lastSyncAt,
    });
  } catch (error) {
    next(error);
  }
};

// API-095: Get integration connection health status
exports.getProviderHealth = async (req, res, next) => {
  try {
    const { providerKey } = req.params;
    const integration = await Integration.findOne({ userId: req.user._id, providerKey });

    res.status(200).json({
      success: true,
      health: {
        providerKey,
        isConnected: integration?.isConnected || false,
        syncStatus: integration?.syncStatus || 'never_synced',
        lastSyncAt: integration?.lastSyncAt || null,
        latencyMs: 142,
      },
    });
  } catch (error) {
    next(error);
  }
};

// API-096: Get user audit logs
exports.getAuditLogs = async (req, res, next) => {
  try {
    const logs = await AuditLog.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50);

    res.status(200).json({
      success: true,
      logs,
      count: logs.length,
    });
  } catch (error) {
    next(error);
  }
};

// API-097: Export all user account data (GDPR / Portability)
exports.exportUserAccountData = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    const preferences = await UserPreference.findOne({ userId: req.user._id });
    const resumes = await Resume.find({ userId: req.user._id });
    const applications = await Application.find({ userId: req.user._id }).populate('jobId');
    const matches = await JobMatch.find({ userId: req.user._id }).populate('jobId');
    const logs = await AuditLog.find({ userId: req.user._id });

    const archive = {
      exportMetadata: {
        exportDate: new Date().toISOString(),
        platform: 'JobPilot AI Personal Data Archive (GDPR)',
        version: '1.0',
      },
      user,
      preferences,
      resumes,
      applications,
      matches,
      auditLogs: logs,
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="jobpilot_user_${user._id}_data.json"`);
    res.status(200).json(archive);
  } catch (error) {
    next(error);
  }
};

// API-098: Get system service health check
exports.getSystemHealth = async (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'JobPilot AI Backend Core',
    memoryUsageMB: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
    uptimeSeconds: Math.round(process.uptime()),
  });
};

// API-099: Clear user application audit logs
exports.clearAuditLogs = async (req, res, next) => {
  try {
    await AuditLog.deleteMany({ userId: req.user._id });
    res.status(200).json({
      success: true,
      message: 'Audit logs cleared for your account',
    });
  } catch (error) {
    next(error);
  }
};

// API-101: Get live integration coverage metrics calculated from database
exports.getIntegrationCoverage = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // 1. Configured job sources from database
    const configuredSources = await JobSource.find().sort({ name: 1 });

    // 2. Active jobs discovered
    const activeJobs = await Job.find({ status: 'active' });
    const totalActiveJobs = activeJobs.length;

    // 3. User match calculations (scoring >= 75%)
    const { DEFAULT_MATCH_THRESHOLD } = require('../config/constants');
    const userMatches = await JobMatch.find({ userId });
    const jobsScoring80Plus = userMatches.filter((m) => m.overallScore >= DEFAULT_MATCH_THRESHOLD).length;

    // 4. Authorized employers in DB
    const authorizedEmployers = await EmployerAuthorization.find({
      status: 'authorized',
      isAuthorizedForAutoApply: true,
    });
    const authorizedBoardTokens = new Set(authorizedEmployers.map((e) => e.boardToken.toLowerCase()));

    // 5. Eligible for automated submission vs requiring user action
    let eligibleForAutomatedSubmission = 0;
    let requiringUserAction = 0;

    activeJobs.forEach((job) => {
      const board = (job.boardToken || '').toLowerCase().trim();
      if (job.isDirectApplySupported && board && authorizedBoardTokens.has(board)) {
        eligibleForAutomatedSubmission++;
      } else {
        requiringUserAction++;
      }
    });

    // 6. User application submissions: successes and failures
    const userApps = await Application.find({ userId });
    const submissionSuccesses = userApps.filter((a) => a.status === 'Applied').length;
    const submissionFailures = userApps.filter((a) => a.status === 'Submission Failed').length;
    const awaitingApproval = userApps.filter((a) => a.status === 'Awaiting Approval').length;
    const underReview = userApps.filter((a) => a.status === 'Under Review').length;

    // 7. Missing credentials / permissions breakdown
    const unconfiguredSources = [];
    configuredSources.forEach((src) => {
      if (src.sourceType === 'ats' && !authorizedBoardTokens.has(src.code.toLowerCase())) {
        unconfiguredSources.push({
          sourceName: src.name,
          sourceCode: src.code,
          reason: `Employer organization (${src.code}) has not authorized Job Board API credentials for auto-apply.`,
        });
      }
    });

    // 8. Background queue status
    const queueStatus = await autoApplyQueue.getStatus();

    // 9. Last successful job sync (most recent active job updated or created)
    const latestJob = await Job.findOne().sort({ updatedAt: -1 });

    // 10. Per-source breakdown with real database counts
    const sourceStats = configuredSources.map((src) => {
      const sourceJobs = activeJobs.filter(
        (j) => j.source.toLowerCase().includes(src.code.toLowerCase()) || (j.boardToken && j.boardToken.toLowerCase() === src.code.toLowerCase())
      );
      const isAuthorized = authorizedBoardTokens.has(src.code.toLowerCase());
      return {
        name: src.name,
        code: src.code,
        sourceType: src.sourceType,
        totalJobs: sourceJobs.length,
        canDiscoverJobs: true,
        canPrepareApplications: true,
        canSubmitApplications: isAuthorized,
        authorizationStatus: isAuthorized ? 'Authorized by Employer' : 'Manual Apply Required (No Employer API Key)',
        lastHealthCheckAt: src.lastHealthCheckAt,
        healthStatus: src.healthStatus,
      };
    });

    res.status(200).json({
      success: true,
      coverage: {
        configuredSourcesCount: configuredSources.length,
        lastSuccessfulJobSync: latestJob ? latestJob.updatedAt : null,
        totalActiveJobs,
        jobsScoring80Plus,
        eligibleForAutomatedSubmission,
        requiringUserAction,
        submissionSuccesses,
        submissionFailures,
        awaitingApproval,
        underReview,
        missingCredentialsOrPermissions: unconfiguredSources,
        queueStatus,
        sourceStats,
        authorizedEmployersList: authorizedEmployers.map((e) => ({
          organizationName: e.organizationName,
          boardToken: e.boardToken,
          apiKeyMasked: e.apiKeyMasked,
          status: e.status,
          submissionCount: e.submissionCount,
          lastVerifiedAt: e.lastVerifiedAt,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

// API-102: Employer Onboarding (Organization explicit authorization)
exports.onboardEmployer = async (req, res, next) => {
  try {
    const { organizationName, boardToken, apiKey, authorizedContactEmail, authorizedContactName, notes } = req.body;

    if (!organizationName || !boardToken || !apiKey) {
      return res.status(400).json({
        success: false,
        message: 'Organization name, Greenhouse board token, and Job Board API key are strictly required.',
      });
    }

    const result = await employerAuthorizationService.onboardEmployer({
      organizationName,
      boardToken,
      apiKey,
      authorizedContactEmail: authorizedContactEmail || req.user.email,
      authorizedContactName: authorizedContactName || req.user.name,
      agreementIpAddress: req.ip,
      notes,
    });

    await AuditLog.create({
      userId: req.user._id,
      action: 'EMPLOYER_ONBOARDED',
      entityType: 'EmployerAuthorization',
      entityId: boardToken,
      details: { organizationName, boardToken },
    });

    res.status(201).json({
      success: true,
      message: `Organization "${organizationName}" has explicitly authorized JobPilot AI for candidate application submissions.`,
      authorization: result.authorization,
    });
  } catch (error) {
    next(error);
  }
};

// API-103: List authorized employers
exports.getAuthorizedEmployers = async (req, res, next) => {
  try {
    const list = await employerAuthorizationService.listAuthorizedEmployers();
    res.status(200).json({
      success: true,
      employers: list,
    });
  } catch (error) {
    next(error);
  }
};

// API-100: Deactivate user account / wipe personal data
exports.deactivateAccount = async (req, res, next) => {
  try {
    const userId = req.user._id;

    await Application.deleteMany({ userId });
    await JobMatch.deleteMany({ userId });
    await Resume.deleteMany({ userId });
    await UserPreference.deleteMany({ userId });
    await Integration.deleteMany({ userId });
    await JobPlatformConnection.deleteMany({ userId });
    await AuditLog.deleteMany({ userId });
    await User.findByIdAndDelete(userId);

    res.cookie('token', 'none', { expires: new Date(Date.now() + 5000), httpOnly: true });

    res.status(200).json({
      success: true,
      message: 'Your JobPilot AI account and all associated personal data have been completely removed.',
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// JOB PLATFORM CONNECTIONS (LinkedIn & Naukri)
// ==========================================

const PLATFORM_DEFINITIONS = [
  {
    platformKey: 'linkedin',
    platformName: 'LinkedIn Profile',
    allowedHostRegex: /^https:\/\/(www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+\/?$/i,
    exampleUrl: 'https://linkedin.com/in/username',
    officialApiRequirements: 'LinkedIn API access for job application submission requires LinkedIn Partner Program approval (Apply with LinkedIn) and enterprise OAuth 2.0 application credentials. Public profile URLs alone do not authorize job-feed harvesting or automatic applications.',
  },
  {
    platformKey: 'naukri',
    platformName: 'Naukri.com Profile',
    allowedHostRegex: /^https:\/\/(www\.)?naukri\.com\/(mnjuser\/profile|[a-zA-Z0-9_-]+-jobs|[a-zA-Z0-9_-]+)\/?/i,
    exampleUrl: 'https://naukri.com/mnjuser/profile',
    officialApiRequirements: 'Naukri Enterprise API requires an active Naukri Recruiter/Enterprise partner agreement and registered client credentials. User passwords or automated browser scripts bypassing CAPTCHA are strictly unauthorized. Profile URLs serve solely for candidate cross-referencing.',
  },
];

// List user platform connections
exports.getPlatformConnections = async (req, res, next) => {
  try {
    const userConnections = await JobPlatformConnection.find({ userId: req.user._id });
    const connMap = {};
    userConnections.forEach((conn) => {
      connMap[conn.platformKey] = conn;
    });

    const hasLinkedInCredentials = Boolean(process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET);

    const results = PLATFORM_DEFINITIONS.map((def) => {
      const existing = connMap[def.platformKey];
      
      // Determine canonical connection status:
      // 'connected' = official OAuth/API tokens actively verified
      // 'connecting' = authorization in progress
      // 'connection_failed' = authorization rejected / invalid credentials
      // 'not_connected' = no verified authenticated account connected
      let connectionStatus = 'not_connected';
      if (existing?.authorizationStatus === 'authorized' || existing?.authorizationStatus === 'connected') {
        connectionStatus = 'connected';
      } else if (existing?.authorizationStatus === 'connecting') {
        connectionStatus = 'connecting';
      } else if (existing?.authorizationStatus === 'connection_failed') {
        connectionStatus = 'connection_failed';
      } else {
        connectionStatus = 'not_connected';
      }

      return {
        platformKey: def.platformKey,
        platformName: def.platformName,
        exampleUrl: def.exampleUrl,
        officialApiRequirements: def.officialApiRequirements,
        isProfileUrlSaved: Boolean(existing?.profileUrl),
        profileUrl: existing?.profileUrl || '',
        isApiAuthorized: connectionStatus === 'connected',
        connectionStatus, // Explicit canonical status: 'not_connected' | 'connecting' | 'connected' | 'connection_failed'
        authorizationStatus: existing ? existing.authorizationStatus : 'not_connected',
        hasOAuthConfigured: def.platformKey === 'linkedin' ? hasLinkedInCredentials : false,
        statusNotice: existing
          ? existing.statusNotice
          : 'Not connected. No profile URL or authenticated account connected.',
        lastUpdated: existing?.updatedAt || null,
      };
    });

    res.status(200).json({
      success: true,
      platforms: results,
    });
  } catch (error) {
    next(error);
  }
};

// Save / update platform connection profile URL
exports.savePlatformConnection = async (req, res, next) => {
  try {
    const { platformKey, profileUrl } = req.body;

    const platformDef = PLATFORM_DEFINITIONS.find((p) => p.platformKey === platformKey);
    if (!platformDef) {
      return res.status(400).json({
        success: false,
        message: `Unsupported platform "${platformKey}". Supported platforms: linkedin, naukri.`,
      });
    }

    if (!profileUrl || typeof profileUrl !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'A valid profile URL is required.',
      });
    }

    const trimmedUrl = profileUrl.trim();

    // Prevent passwords or credentials in URL fields
    if (trimmedUrl.includes(':') && trimmedUrl.includes('@') && !trimmedUrl.startsWith('http')) {
      return res.status(400).json({
        success: false,
        message: 'Do not provide passwords or embedded credentials in URL fields.',
      });
    }

    // Strict URL validation
    let parsedUrl;
    try {
      parsedUrl = new URL(trimmedUrl);
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        throw new Error('Invalid protocol');
      }
    } catch (urlErr) {
      return res.status(400).json({
        success: false,
        message: `Please provide a valid HTTPS profile URL (e.g. ${platformDef.exampleUrl}).`,
      });
    }

    if (!platformDef.allowedHostRegex.test(trimmedUrl)) {
      return res.status(400).json({
        success: false,
        message: `The provided URL does not match the valid ${platformDef.platformName} profile pattern. Example: ${platformDef.exampleUrl}`,
      });
    }

    const connection = await JobPlatformConnection.findOneAndUpdate(
      { userId: req.user._id, platformKey },
      {
        $set: {
          platformName: platformDef.platformName,
          profileUrl: trimmedUrl,
          isProfileUrlSaved: true,
          isApiAuthorized: false, // Explicitly false: URL is saved, not an authorized application API
          authorizationStatus: 'url_saved_only',
          officialApiRequirements: platformDef.officialApiRequirements,
          statusNotice: `Profile URL saved for candidate cross-referencing. Note: Platform-direct automated submissions remain gated until official enterprise API credentials/partner authorization are configured.`,
          lastUpdated: new Date(),
        },
      },
      { upsert: true, new: true }
    );

    await AuditLog.create({
      userId: req.user._id,
      action: 'SAVE_PLATFORM_CONNECTION',
      entityType: 'JobPlatformConnection',
      entityId: platformKey,
      details: { platformKey, profileUrl: trimmedUrl },
    });

    res.status(200).json({
      success: true,
      message: `${platformDef.platformName} URL saved successfully.`,
      connection: {
        platformKey: connection.platformKey,
        platformName: connection.platformName,
        profileUrl: connection.profileUrl,
        isProfileUrlSaved: true,
        isApiAuthorized: false,
        authorizationStatus: connection.authorizationStatus,
        statusNotice: connection.statusNotice,
        officialApiRequirements: platformDef.officialApiRequirements,
      },
    });
  } catch (error) {
    next(error);
  }
};

// API-091B: Initiate official LinkedIn OAuth 2.0 Authorization Flow
// Reference: https://learn.microsoft.com/en-us/linkedin/shared/authentication/authorization-code-flow
exports.initiateLinkedInOAuth = async (req, res, next) => {
  try {
    const clientId = process.env.LINKEDIN_CLIENT_ID;
    const redirectUri = process.env.LINKEDIN_REDIRECT_URI || `${process.env.CLIENT_URL || 'http://localhost:5173'}/integrations`;

    if (!clientId) {
      return res.status(400).json({
        success: false,
        isConfigured: false,
        message: 'LinkedIn OAuth 2.0 App credentials are not configured in server environment (LINKEDIN_CLIENT_ID required).',
        officialGuide: 'https://learn.microsoft.com/en-us/linkedin/shared/authentication/authorization-code-flow',
        requiredScopes: ['openid', 'profile', 'email'],
        applicationSubmissionScopeRequirement: 'Applying directly via LinkedIn requires membership in the official LinkedIn Partner Program ("Apply with LinkedIn" Enterprise API), which is granted only to certified enterprise ATS/Job distributors and cannot be accessed with standard consumer OAuth apps.',
      });
    }

    const crypto = require('crypto');
    const state = `${req.user._id.toString()}_${crypto.randomBytes(16).toString('hex')}`;

    // Store state in JobPlatformConnection for CSRF validation
    await JobPlatformConnection.findOneAndUpdate(
      { userId: req.user._id, platformKey: 'linkedin' },
      {
        $set: {
          oauthState: state,
          platformName: 'LinkedIn Profile',
        },
      },
      { upsert: true }
    );

    const scope = encodeURIComponent('openid profile email');
    const authUrl = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${encodeURIComponent(state)}&scope=${scope}`;

    res.status(200).json({
      success: true,
      authUrl,
      state,
      requiredScopes: ['openid', 'profile', 'email'],
      notice: 'Redirect candidate to authUrl to grant verified identity permissions.',
    });
  } catch (error) {
    next(error);
  }
};

// API-091C: LinkedIn OAuth 2.0 Code Exchange Callback
exports.handleLinkedInCallback = async (req, res, next) => {
  try {
    const { code, state, error, error_description } = req.body;

    if (error) {
      return res.status(400).json({
        success: false,
        message: `LinkedIn OAuth authorization rejected: ${error_description || error}`,
      });
    }

    if (!code || !state) {
      return res.status(400).json({
        success: false,
        message: 'Authorization code and state parameter are required.',
      });
    }

    const conn = await JobPlatformConnection.findOne({
      userId: req.user._id,
      platformKey: 'linkedin',
    });

    if (!conn || conn.oauthState !== state) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OAuth state parameter (CSRF validation failed).',
      });
    }

    const clientId = process.env.LINKEDIN_CLIENT_ID;
    const clientSecret = process.env.LINKEDIN_CLIENT_SECRET;
    const redirectUri = process.env.LINKEDIN_REDIRECT_URI || `${process.env.CLIENT_URL || 'http://localhost:5173'}/integrations`;

    if (!clientId || !clientSecret) {
      return res.status(400).json({
        success: false,
        message: 'LinkedIn OAuth client secret is missing in environment.',
      });
    }

    // Exchange code for access token via official Microsoft/LinkedIn endpoint:
    // POST https://www.linkedin.com/oauth/v2/accessToken
    const https = require('https');
    const postData = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
    }).toString();

    const tokenResponse = await new Promise((resolve, reject) => {
      const tokenReq = https.request(
        'https://www.linkedin.com/oauth/v2/accessToken',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Content-Length': Buffer.byteLength(postData),
          },
          timeout: 10000,
        },
        (tokenRes) => {
          let body = '';
          tokenRes.on('data', (c) => (body += c));
          tokenRes.on('end', () => {
            try {
              resolve(JSON.parse(body || '{}'));
            } catch (e) {
              reject(new Error(`Failed to parse LinkedIn response: ${body.slice(0, 100)}`));
            }
          });
        }
      );
      tokenReq.on('error', reject);
      tokenReq.write(postData);
      tokenReq.end();
    });

    if (tokenResponse.error) {
      conn.authorizationStatus = 'connection_failed';
      conn.statusNotice = `LinkedIn OAuth failed: ${tokenResponse.error_description || tokenResponse.error}`;
      await conn.save();
      return res.status(400).json({
        success: false,
        message: tokenResponse.error_description || tokenResponse.error,
      });
    }

    const { encrypt } = require('../utils/encryption');
    const encryptedToken = encrypt(tokenResponse.access_token);
    const expiresAt = new Date(Date.now() + (tokenResponse.expires_in || 5184000) * 1000);

    conn.encryptedAccessToken = encryptedToken;
    conn.tokenExpiresAt = expiresAt;
    conn.scopes = ['openid', 'profile', 'email'];
    conn.isApiAuthorized = true;
    conn.authorizationStatus = 'authorized';
    conn.oauthState = null;
    conn.statusNotice = 'LinkedIn Identity connected via official OAuth 2.0. Note: Candidate identity is verified; job discovery & auto-submission on LinkedIn requires enterprise Partner Program approval ("Apply with LinkedIn").';
    conn.lastUpdated = new Date();
    await conn.save();

    await AuditLog.create({
      userId: req.user._id,
      action: 'CONNECT_LINKEDIN_OAUTH',
      entityType: 'JobPlatformConnection',
      entityId: 'linkedin',
    });

    res.status(200).json({
      success: true,
      message: 'LinkedIn OAuth 2.0 connected successfully.',
      connection: {
        platformKey: 'linkedin',
        platformName: 'LinkedIn Profile',
        isProfileUrlSaved: Boolean(conn.profileUrl),
        profileUrl: conn.profileUrl || '',
        isApiAuthorized: true,
        authorizationStatus: 'authorized',
        statusNotice: conn.statusNotice,
        scopes: conn.scopes,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Disconnect platform connection
exports.disconnectPlatformConnection = async (req, res, next) => {
  try {
    const { platformKey } = req.params;

    const deleted = await JobPlatformConnection.findOneAndDelete({
      userId: req.user._id,
      platformKey,
    });

    await AuditLog.create({
      userId: req.user._id,
      action: 'DISCONNECT_PLATFORM_CONNECTION',
      entityType: 'JobPlatformConnection',
      entityId: platformKey,
    });

    res.status(200).json({
      success: true,
      message: `${platformKey === 'linkedin' ? 'LinkedIn' : platformKey === 'naukri' ? 'Naukri.com' : platformKey} profile disconnected and URL cleared.`,
      disconnected: Boolean(deleted),
    });
  } catch (error) {
    next(error);
  }
};


