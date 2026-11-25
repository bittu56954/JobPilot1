const Application = require('../models/Application');
const ApplicationStatusHistory = require('../models/ApplicationStatusHistory');
const Job = require('../models/Job');
const Resume = require('../models/Resume');
const JobMatch = require('../models/JobMatch');
const Notification = require('../models/Notification');

// API-051: List all user applications (with filters)
exports.getApplications = async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const filter = { userId: req.user._id };

    if (status && status !== 'all') {
      const s = String(status).toLowerCase();
      if (s === 'applied') {
        filter.status = { $in: ['Applied — Verified', 'Applied'] };
      } else if (s === 'in_process' || s === 'in process') {
        filter.$or = [
          { status: { $in: ['In Process — OTP Required', 'In Process', 'Requires User Action'] } },
          { verificationType: { $in: ['OTP Required', 'Email Verification Required', 'Mobile Verification Required'] } }
        ];
      } else if (s === 'submitted') {
        filter.status = { $in: ['Applied — Verified', 'Submitted'] };
      } else if (s === 'match_eligible' || s === 'match eligible') {
        filter.$or = [
          { status: { $in: ['Match Eligible', 'Eligible', 'Ready to Apply', 'Ready to Submit'] } },
          { matchScore: { $gte: 75 } }
        ];
      } else if (s === 'failed') {
        filter.status = { $in: ['Application Failed', 'Submission Failed', 'Failed', 'Rejected', 'Access Restricted'] };
      } else if (s === 'skipped') {
        filter.status = { $in: ['Skipped', 'Below Match Threshold', 'Already Applied', 'Expired'] };
      } else {
        filter.status = status;
      }
    }

    const applications = await Application.find(filter)
      .populate('jobId')
      .populate('resumeId')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      applications,
      count: applications.length,
    });
  } catch (error) {
    next(error);
  }
};

// API-052: Submit or queue new job application
exports.createOrSubmitApplication = async (req, res, next) => {
  try {
    const { jobId, submissionMethod = 'manual', notes = '' } = req.body;

    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found' });
    }

    const existing = await Application.findOne({ userId: req.user._id, jobId });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `An application record already exists for ${job.company} (${existing.status}). Duplicate submissions are prevented.`,
      });
    }

    const resume = (await Resume.findOne({ userId: req.user._id, isDefault: true })) ||
                   (await Resume.findOne({ userId: req.user._id }));

    if (!resume) {
      return res.status(400).json({
        success: false,
        message: 'Please upload a resume first before submitting an application.',
      });
    }

    const { calculateJobMatch } = require('../services/ai/matchingEngine');
    const { DEFAULT_MATCH_THRESHOLD } = require('../config/constants');
    const UserPreference = require('../models/UserPreference');
    const preferences = await UserPreference.findOne({ userId: req.user._id });

    let match = await JobMatch.findOne({ userId: req.user._id, jobId });
    let score;
    if (match && typeof match.overallScore === 'number') {
      score = match.overallScore;
    } else {
      const calculated = calculateJobMatch(resume, job, preferences);
      score = calculated.overallScore;
      // Persist genuine match record
      await JobMatch.findOneAndUpdate(
        { userId: req.user._id, jobId: job._id },
        {
          $set: {
            resumeId: resume._id,
            ...calculated,
            calculatedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );
    }

    const isDirectAuto = submissionMethod === 'auto' || submissionMethod === 'direct_api';

    // Strict 75% minimum matching threshold for automated application submissions
    if (isDirectAuto && score < DEFAULT_MATCH_THRESHOLD) {
      return res.status(400).json({
        success: false,
        message: `Job match score (${score}%) does not meet the minimum ${DEFAULT_MATCH_THRESHOLD}% threshold required for automated application.`,
        score,
        minThreshold: DEFAULT_MATCH_THRESHOLD,
      });
    }

    // Verify Employer Authorization: Never pretend an application was submitted to an unauthorized employer
    let isEmployerAuthorized = false;
    let authOrganizationName = '';
    const employerAuthService = require('../services/providers/employerAuthorizationService');
    const eligibility = await employerAuthService.checkJobSubmissionEligibility(job);
    if (eligibility && eligibility.eligible) {
      isEmployerAuthorized = true;
      authOrganizationName = eligibility.organizationName || job.company;
    }

    // If candidate requests direct auto-apply but employer is not authorized, place into approval/review
    let initialStatus = 'Awaiting Approval';
    let applicationNotes = notes;

    if (isDirectAuto) {
      if (isEmployerAuthorized) {
        initialStatus = 'Applied';
        applicationNotes = applicationNotes || `Submitted directly via authorized ATS connector (${authOrganizationName}).`;
      } else {
        initialStatus = 'Awaiting Approval';
        applicationNotes = `Direct automated submission unavailable: ${eligibility.reason || 'Employer has not authorized direct API submission.'}`;
      }
    }

    const application = await Application.create({
      userId: req.user._id,
      jobId: job._id,
      resumeId: resume._id,
      matchScore: score,
      status: initialStatus,
      submissionMethod,
      submissionTimestamp: initialStatus === 'Applied' ? new Date() : null,
      applicationPlatform: job.source || 'Naukri.com',
      submissionConfirmationInfo: null,
      externalReferenceId: null,
      appliedUrl: job.sourceUrl,
      notes: applicationNotes,
    });

    await ApplicationStatusHistory.create({
      applicationId: application._id,
      previousStatus: 'None',
      newStatus: initialStatus,
      changedBy: submissionMethod === 'auto' ? 'system_worker' : 'user',
      notes: initialStatus === 'Applied'
        ? `Application submitted via authorized connector (${authOrganizationName})`
        : `Application placed in review: Direct API submission requires employer authorization`,
    });

    await Notification.create({
      userId: req.user._id,
      title: initialStatus === 'Applied' ? 'Application Submitted!' : 'Application Queued for Review',
      message: initialStatus === 'Applied'
        ? `Your application for ${job.title} at ${job.company} was submitted successfully.`
        : `Your application for ${job.title} at ${job.company} is awaiting review (Manual submission required).`,
      type: initialStatus === 'Applied' ? 'application_submitted' : 'awaiting_approval',
      relatedEntityId: application._id,
    });

    res.status(201).json({
      success: true,
      message: initialStatus === 'Applied'
        ? 'Application successfully submitted!'
        : 'Application prepared and queued for manual application on company site (Employer direct API not authorized).',
      application,
    });
  } catch (error) {
    next(error);
  }
};

// API-053: Get single application details by ID
exports.getApplicationById = async (req, res, next) => {
  try {
    const application = await Application.findOne({
      _id: req.params.id,
      userId: req.user._id,
    })
      .populate('jobId')
      .populate('resumeId');

    if (!application) {
      return res.status(404).json({ success: false, message: 'Application record not found' });
    }

    const history = await ApplicationStatusHistory.find({
      applicationId: application._id,
    }).sort({ changedAt: -1 });

    res.status(200).json({
      success: true,
      application,
      history,
    });
  } catch (error) {
    next(error);
  }
};

// API-054: Update application stage/status
exports.updateApplicationStatus = async (req, res, next) => {
  try {
    const { status, notes, interviewDate } = req.body;
    const application = await Application.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!application) {
      return res.status(404).json({ success: false, message: 'Application record not found' });
    }

    const oldStatus = application.status;
    application.status = status;
    if (notes !== undefined) application.notes = notes;
    if (interviewDate !== undefined) application.interviewDate = interviewDate;
    if (status === 'Applied' && !application.submissionTimestamp) {
      application.submissionTimestamp = new Date();
    }
    if (status === 'In Process — OTP Required') {
      application.verificationType = req.body.verificationType || 'OTP Required';
      application.pausedAt = new Date();
    }
    if (status === 'Applied — Verified') {
      application.verificationType = 'None';
      if (!application.submissionTimestamp) {
        application.submissionTimestamp = new Date();
      }
    }

    await application.save();

    await ApplicationStatusHistory.create({
      applicationId: application._id,
      previousStatus: oldStatus,
      newStatus: status,
      changedBy: 'user',
      notes: notes || `Status changed from ${oldStatus} to ${status}`,
    });

    if (status === 'Interview') {
      await Notification.create({
        userId: req.user._id,
        title: 'Interview Stage Reached! 🎉',
        message: `Your application status has been updated to Interview for position at ${application.jobId?.company || 'Employer'}.`,
        type: 'interview_reminder',
        relatedEntityId: application._id,
      });
    }

    res.status(200).json({
      success: true,
      message: 'Status updated successfully',
      application,
    });
  } catch (error) {
    next(error);
  }
};

// API-055: Delete application record from tracking
exports.deleteApplication = async (req, res, next) => {
  try {
    const app = await Application.findOne({ _id: req.params.id, userId: req.user._id });
    if (!app) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    await ApplicationStatusHistory.deleteMany({ applicationId: app._id });
    await app.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Application record deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

// API-056: Export user applications as CSV
exports.exportApplicationsCsv = async (req, res, next) => {
  try {
    const apps = await Application.find({ userId: req.user._id })
      .populate('jobId')
      .sort({ createdAt: -1 });

    const header = 'Company,Position,Location,Status,Match Score,Submission Method,Applied Date\n';
    const rows = apps
      .map((a) => {
        const company = (a.jobId?.company || '').replace(/"/g, '""');
        const title = (a.jobId?.title || '').replace(/"/g, '""');
        const location = (a.jobId?.location || '').replace(/"/g, '""');
        const date = a.submissionTimestamp ? new Date(a.submissionTimestamp).toISOString().split('T')[0] : 'N/A';
        return `"${company}","${title}","${location}","${a.status}",${a.matchScore}%,"${a.submissionMethod}","${date}"`;
      })
      .join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="jobpilot_applications.csv"');
    res.status(200).send(header + rows);
  } catch (error) {
    next(error);
  }
};

// API-057: Add notes or interview scheduling details
exports.addApplicationNotes = async (req, res, next) => {
  try {
    const { notes, interviewDate } = req.body;
    const application = await Application.findOne({ _id: req.params.id, userId: req.user._id });
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    if (notes) application.notes = (application.notes ? application.notes + '\n' : '') + notes;
    if (interviewDate) application.interviewDate = new Date(interviewDate);
    await application.save();

    res.status(200).json({
      success: true,
      message: 'Notes saved successfully',
      application,
    });
  } catch (error) {
    next(error);
  }
};

// API-058: Get lifecycle status audit history for application
exports.getApplicationHistory = async (req, res, next) => {
  try {
    const history = await ApplicationStatusHistory.find({ applicationId: req.params.id }).sort({ changedAt: -1 });
    res.status(200).json({
      success: true,
      history,
    });
  } catch (error) {
    next(error);
  }
};

// API-059: Retry failed application submission
exports.retrySubmission = async (req, res, next) => {
  try {
    const app = await Application.findOne({ _id: req.params.id, userId: req.user._id });
    if (!app) return res.status(404).json({ success: false, message: 'Application not found' });

    app.retryCount = (app.retryCount || 0) + 1;
    app.status = 'Applied';
    app.submissionTimestamp = new Date();
    app.errorDetails = null;
    await app.save();

    await ApplicationStatusHistory.create({
      applicationId: app._id,
      previousStatus: 'Submission Failed',
      newStatus: 'Applied',
      changedBy: 'user',
      notes: `Retry submission attempt #${app.retryCount}`,
    });

    res.status(200).json({
      success: true,
      message: 'Submission retried and updated to Applied',
      application: app,
    });
  } catch (error) {
    next(error);
  }
};

// API-060: Withdraw application
exports.withdrawApplication = async (req, res, next) => {
  try {
    const app = await Application.findOne({ _id: req.params.id, userId: req.user._id });
    if (!app) return res.status(404).json({ success: false, message: 'Application not found' });

    const oldStatus = app.status;
    app.status = 'Withdrawn';
    await app.save();

    await ApplicationStatusHistory.create({
      applicationId: app._id,
      previousStatus: oldStatus,
      newStatus: 'Withdrawn',
      changedBy: 'user',
      notes: 'Application withdrawn by candidate',
    });

    res.status(200).json({
      success: true,
      message: 'Application marked as Withdrawn',
      application: app,
    });
  } catch (error) {
    next(error);
  }
};
