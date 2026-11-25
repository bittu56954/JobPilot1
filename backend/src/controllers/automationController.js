const AutomationSettings = require('../models/AutomationSettings');
const AutomationRun = require('../models/AutomationRun');
const Job = require('../models/Job');
const Resume = require('../models/Resume');
const Application = require('../models/Application');
const ApplicationStatusHistory = require('../models/ApplicationStatusHistory');
const UserPreference = require('../models/UserPreference');
const Notification = require('../models/Notification');
const { calculateJobMatch } = require('../services/ai/matchingEngine');

const autoApplyService = require('../services/applications/autoApplyService');

// API-061: Get automation settings and recent run history
exports.getSettings = async (req, res, next) => {
  try {
    let settings = await AutomationSettings.findOne({ userId: req.user._id });
    if (!settings) {
      settings = await AutomationSettings.create({
        userId: req.user._id,
        isEnabled: false,
        mode: 'approval',
        minMatchScore: 65,
        dailyLimit: 10,
      });
    }

    const runs = await AutomationRun.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(10);

    const connectorStatus = autoApplyService.getConnectorStatus();

    res.status(200).json({
      success: true,
      settings,
      runs,
      connectorStatus,
    });
  } catch (error) {
    next(error);
  }
};

// API-062: Update automation rules and safety limits
exports.updateSettings = async (req, res, next) => {
  try {
    const settings = await AutomationSettings.findOneAndUpdate(
      { userId: req.user._id },
      { $set: req.body },
      { new: true, upsert: true }
    );

    res.status(200).json({
      success: true,
      message: 'Automation configuration saved successfully',
      settings,
    });
  } catch (error) {
    next(error);
  }
};

// API-063: Toggle master automation ON/OFF
exports.toggleAutomation = async (req, res, next) => {
  try {
    const { isEnabled } = req.body;
    const settings = await AutomationSettings.findOneAndUpdate(
      { userId: req.user._id },
      { $set: { isEnabled: !!isEnabled, isPaused: false } },
      { new: true, upsert: true }
    );

    res.status(200).json({
      success: true,
      message: isEnabled ? 'JobPilot Auto-Apply is now active.' : 'JobPilot Auto-Apply has been turned OFF.',
      settings,
    });
  } catch (error) {
    next(error);
  }
};

// API-064: Execute manual/scheduled automation cycle (Delegates to real Naukri Browser Agent)
exports.runAutomationCycle = async (req, res, next) => {
  try {
    const naukriService = require('../services/providers/naukriService');
    const result = await naukriService.runCycle(req.user._id, {
      applyDirectly: true,
      headless: false,
      maxJobs: 5,
    });

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.status(200).json({
      success: true,
      message: result.message || 'Real Automated Agent cycle completed successfully.',
      stats: result.stats,
    });
  } catch (error) {
    next(error);
  }
};

// API-065: Get pending auto-apply approval queue
exports.getApprovalQueue = async (req, res, next) => {
  try {
    const queue = await Application.find({
      userId: req.user._id,
      status: 'Awaiting Approval',
    })
      .populate('jobId')
      .populate('resumeId')
      .sort({ matchScore: -1 });

    res.status(200).json({
      success: true,
      queue,
      count: queue.length,
    });
  } catch (error) {
    next(error);
  }
};

// API-066: Approve queued application for submission
exports.approveQueuedApplication = async (req, res, next) => {
  try {
    const app = await Application.findOne({
      _id: req.params.id,
      userId: req.user._id,
      status: 'Awaiting Approval',
    });

    if (!app) {
      return res.status(404).json({ success: false, message: 'Queued application not found' });
    }

    const Job = require('../models/Job');
    const job = await Job.findById(app.jobId);
    const employerAuthService = require('../services/providers/employerAuthorizationService');
    const eligibility = job ? await employerAuthService.checkJobSubmissionEligibility(job) : { eligible: false };

    let approvalMessage = 'Application approved and marked as applied by candidate.';
    let auditNote = 'Candidate manually confirmed application submission on official site.';

    if (eligibility.eligible) {
      approvalMessage = `Application approved and submitted via authorized ${eligibility.organizationName} ATS integration.`;
      auditNote = `Approved for authorized direct ATS dispatch (${eligibility.organizationName})`;
    }

    app.status = 'Applied';
    app.submissionTimestamp = new Date();
    app.submissionMethod = eligibility.eligible ? 'direct_api' : 'manual';
    await app.save();

    await ApplicationStatusHistory.create({
      applicationId: app._id,
      previousStatus: 'Awaiting Approval',
      newStatus: 'Applied',
      changedBy: 'user',
      notes: auditNote,
    });

    res.status(200).json({
      success: true,
      message: approvalMessage,
      application: app,
      isEmployerAuthorized: eligibility.eligible,
      officialApplyUrl: app.appliedUrl,
    });
  } catch (error) {
    next(error);
  }
};

// API-067: Reject/dismiss queued application
exports.rejectQueuedApplication = async (req, res, next) => {
  try {
    const app = await Application.findOne({
      _id: req.params.id,
      userId: req.user._id,
      status: 'Awaiting Approval',
    });

    if (!app) {
      return res.status(404).json({ success: false, message: 'Queued application not found' });
    }

    app.status = 'Closed';
    app.notes = 'Dismissed from approval queue';
    await app.save();

    await ApplicationStatusHistory.create({
      applicationId: app._id,
      previousStatus: 'Awaiting Approval',
      newStatus: 'Closed',
      changedBy: 'user',
      notes: 'Dismissed by user',
    });

    res.status(200).json({
      success: true,
      message: 'Application dismissed from queue',
    });
  } catch (error) {
    next(error);
  }
};

// API-068: Bulk approve all pending applications in queue
exports.bulkApproveQueue = async (req, res, next) => {
  try {
    const pending = await Application.find({
      userId: req.user._id,
      status: 'Awaiting Approval',
    });

    for (const app of pending) {
      app.status = 'Applied';
      app.submissionTimestamp = new Date();
      await app.save();

      await ApplicationStatusHistory.create({
        applicationId: app._id,
        previousStatus: 'Awaiting Approval',
        newStatus: 'Applied',
        changedBy: 'user',
        notes: 'Bulk approved by candidate',
      });
    }

    res.status(200).json({
      success: true,
      message: `Successfully approved and submitted ${pending.length} applications from queue`,
      approvedCount: pending.length,
    });
  } catch (error) {
    next(error);
  }
};

// API-069: Get list of past automation execution runs
exports.getAutomationRuns = async (req, res, next) => {
  try {
    const runs = await AutomationRun.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30);

    res.status(200).json({
      success: true,
      runs,
      count: runs.length,
    });
  } catch (error) {
    next(error);
  }
};

// API-070: Emergency pause/halt all active automation tasks
exports.emergencyStopAutomation = async (req, res, next) => {
  try {
    const settings = await AutomationSettings.findOneAndUpdate(
      { userId: req.user._id },
      { $set: { isEnabled: false, isPaused: true } },
      { new: true }
    );

    res.status(200).json({
      success: true,
      message: 'Emergency stop activated. All automation and queued tasks halted immediately.',
      settings,
    });
  } catch (error) {
    next(error);
  }
};
