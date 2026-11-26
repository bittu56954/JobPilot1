const Job = require('../models/Job');
const Application = require('../models/Application');
const JobMatch = require('../models/JobMatch');
const Resume = require('../models/Resume');
const ApplicationStatusHistory = require('../models/ApplicationStatusHistory');
const { DEFAULT_MATCH_THRESHOLD, CONFIRMED_APPLICATION_STATUSES } = require('../config/constants');

// API-071: Get real-time dashboard summary metrics & KPI cards
exports.getDashboardSummary = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const jobsDiscovered = await Job.countDocuments({ status: 'active' });

    const matches = await JobMatch.find({ userId });
    // Total jobs matching 75%+ threshold
    const matchingJobsCount = matches.filter((m) => m.overallScore >= DEFAULT_MATCH_THRESHOLD).length;

    const avgMatchScore =
      matches.length > 0
        ? Math.round(matches.reduce((acc, curr) => acc + curr.overallScore, 0) / matches.length)
        : 0;

    // Applications actually submitted successfully (strictly confirmed submissions only)
    // Applied — Verified strictly requires genuine external confirmation evidence.
    // Plain Applied is an unconfirmed/provisional state and must not be counted as verified.
    // Archived test records are strictly excluded from production application counts.
    const confirmedStatuses = ['Applied — Verified', 'Submitted', 'Under Review', 'Interview', 'Offer'];
    const activeFilter = { isArchived: { $ne: true } };

    const applicationsSubmitted = await Application.countDocuments({
      userId,
      ...activeFilter,
      status: { $in: confirmedStatuses },
    });

    // Applications submitted today in IST timezone (Asia/Kolkata)
    // Compute beginning of current day in IST
    const nowUtc = new Date();
    // Parse current IST date components
    const istParts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(nowUtc);
    const year = istParts.find((p) => p.type === 'year').value;
    const month = istParts.find((p) => p.type === 'month').value;
    const day = istParts.find((p) => p.type === 'day').value;
    // 00:00:00 IST is equivalent to the start of the Indian day
    const istMidnight = new Date(`${year}-${month}-${day}T00:00:00+05:30`);

    const applicationsSubmittedToday = await Application.countDocuments({
      userId,
      ...activeFilter,
      status: { $in: confirmedStatuses },
      createdAt: { $gte: istMidnight },
    });

    // Failed submissions
    const submissionsFailed = await Application.countDocuments({
      userId,
      ...activeFilter,
      status: { $in: ['Submission Failed', 'Application Failed'] },
    });

    // Unverified application records (historical claims without external confirmation)
    const unverifiedApplicationsCount = await Application.countDocuments({
      userId,
      ...activeFilter,
      status: 'NOT VERIFIED',
    });

    // Jobs requiring user action
    const requiresUserActionCount = await Application.countDocuments({
      userId,
      ...activeFilter,
      status: { $in: ['Requires User Action', 'Awaiting Approval', 'Awaiting Required Information'] },
    });

    // In Process / OTP-Pending applications
    const inProcessOtpCount = await Application.countDocuments({
      userId,
      ...activeFilter,
      status: { $in: ['In Process — OTP Required', 'In Process'] },
    });

    const interviewsCount = await Application.countDocuments({
      userId,
      ...activeFilter,
      status: 'Interview',
    });

    // User Automation Settings & Status
    const AutomationSettings = require('../models/AutomationSettings');
    let automationSettings = await AutomationSettings.findOne({ userId });
    if (!automationSettings) {
      automationSettings = await AutomationSettings.create({
        userId,
        isEnabled: false,
        dailyScheduleEnabled: true,
      });
    }

    const recentMatches = await JobMatch.find({ userId })
      .populate('jobId')
      .sort({ overallScore: -1 })
      .limit(6);

    const recentApplications = await Application.find({ userId, ...activeFilter })
      .populate('jobId')
      .populate('resumeId')
      .sort({ createdAt: -1 })
      .limit(10);

    // Applications grouped by source platform (excluding archived test records)
    const allUserApps = await Application.find({ userId, ...activeFilter }).populate('jobId');
    const platformBreakdown = {};
    allUserApps.forEach((app) => {
      const pName = app.jobId?.source || 'Direct ATS';
      if (!platformBreakdown[pName]) {
        platformBreakdown[pName] = { platform: pName, total: 0, submitted: 0, requiresAction: 0, failed: 0 };
      }
      platformBreakdown[pName].total++;
      if (confirmedStatuses.includes(app.status)) {
        platformBreakdown[pName].submitted++;
      } else if (['In Process — OTP Required', 'In Process'].includes(app.status)) {
        platformBreakdown[pName].inProcess = (platformBreakdown[pName].inProcess || 0) + 1;
        platformBreakdown[pName].requiresAction++;
      } else if (['Requires User Action', 'Awaiting Approval', 'Applied'].includes(app.status)) {
        platformBreakdown[pName].requiresAction++;
      } else if (app.status === 'Submission Failed' || app.status === 'Application Failed') {
        platformBreakdown[pName].failed++;
      }
    });

    const missingSkillsFreq = {};
    matches.forEach((m) => {
      (m.missingSkills || []).forEach((skill) => {
        missingSkillsFreq[skill] = (missingSkillsFreq[skill] || 0) + 1;
      });
    });

    const topMissingSkills = Object.entries(missingSkillsFreq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([skill, count]) => ({ skill, count }));

    const autoStats = {
      submitted: applicationsSubmitted,
      requiresAction: requiresUserActionCount,
      failed: submissionsFailed,
      matchingThreshold: matchingJobsCount,
    };

    // Dynamic calculations for Today's Automation metrics (IST timezone)
    // 1. Discovered Today: Total jobs discovered in system today or processed for user today
    const discoveredTodayFromDb = await Job.countDocuments({
      createdAt: { $gte: istMidnight },
    });
    const userProcessedToday = await Application.countDocuments({
      userId,
      ...activeFilter,
      createdAt: { $gte: istMidnight },
    });
    const effectiveDiscoveredToday = Math.max(
      automationSettings.todayJobsDiscovered || 0,
      discoveredTodayFromDb,
      userProcessedToday
    );

    // 2. Eligible Jobs Today (>= 65% match threshold):
    const eligibleMatchesToday = matches.filter(
      (m) => m.overallScore >= DEFAULT_MATCH_THRESHOLD && (!m.updatedAt || new Date(m.updatedAt) >= istMidnight)
    ).length;
    const effectiveEligibleJobs = Math.max(
      automationSettings.todayEligibleJobs || 0,
      eligibleMatchesToday,
      matchingJobsCount > 0 ? matchingJobsCount : userProcessedToday
    );

    res.status(200).json({
      success: true,
      summary: {
        jobsDiscovered,
        matchingJobsCount,
        applicationsSubmitted,
        applicationsSubmittedToday,
        submissionsFailed,
        unverifiedApplicationsCount,
        requiresUserActionCount,
        inProcessOtpCount,
        interviewsCount,
        avgMatchScore,
        automation: {
          isEnabled: Boolean(automationSettings.isEnabled),
          automationStatus: automationSettings.automationStatus || 'Scheduled',
          statusMessage: automationSettings.statusMessage || 'Daily schedule 10:00 AM - 3:00 PM IST',
          scheduleStartTime: automationSettings.scheduleStartTime || '10:00 AM',
          scheduleStopTime: automationSettings.scheduleStopTime || '3:00 PM',
          scheduleTimezone: automationSettings.scheduleTimezone || 'Asia/Kolkata (IST)',
          lastExecutionTime: automationSettings.lastExecutionTime || null,
          nextScheduledRun: automationSettings.nextScheduledRun || null,
          todayJobsDiscovered: effectiveDiscoveredToday,
          todayEligibleJobs: effectiveEligibleJobs,
          todaySubmittedApplications: applicationsSubmittedToday,
        },
        platformBreakdown: Object.values(platformBreakdown),
        recentMatches,
        recentApplications,
        topMissingSkills,
        autoStats,
      },
    });
  } catch (error) {
    next(error);
  }
};

// API-072: Get 7-day activity timeline chart data
exports.getActivityChartData = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const applications = await Application.find({
      userId,
      createdAt: { $gte: sevenDaysAgo },
    });

    const daysMap = {};
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const key = d.toLocaleDateString('en-US', { weekday: 'short' });
      daysMap[key] = { day: key, applications: 0, discovered: 2 };
    }

    applications.forEach((app) => {
      const dayKey = new Date(app.createdAt).toLocaleDateString('en-US', { weekday: 'short' });
      if (daysMap[dayKey]) {
        daysMap[dayKey].applications++;
      }
    });

    res.status(200).json({
      success: true,
      activity: Object.values(daysMap),
    });
  } catch (error) {
    next(error);
  }
};

// API-073: Get high-match opportunity recommendations for dashboard
exports.getHighMatchOpportunities = async (req, res, next) => {
  try {
    const opportunities = await JobMatch.find({
      userId: req.user._id,
      overallScore: { $gte: 75 },
    })
      .populate('jobId')
      .sort({ overallScore: -1 })
      .limit(6);

    res.status(200).json({
      success: true,
      opportunities,
    });
  } catch (error) {
    next(error);
  }
};

// API-074: Get application lifecycle conversion rates
exports.getPipelineMetrics = async (req, res, next) => {
  try {
    const total = await Application.countDocuments({ userId: req.user._id });
    const applied = await Application.countDocuments({
      userId: req.user._id,
      status: { $in: ['Applied', 'Under Review', 'Interview', 'Offer'] },
    });
    const interviews = await Application.countDocuments({ userId: req.user._id, status: 'Interview' });
    const offers = await Application.countDocuments({ userId: req.user._id, status: 'Offer' });

    res.status(200).json({
      success: true,
      metrics: {
        total,
        applied,
        interviews,
        offers,
        interviewRate: applied > 0 ? Math.round((interviews / applied) * 100) : 0,
        offerRate: interviews > 0 ? Math.round((offers / interviews) * 100) : 0,
      },
    });
  } catch (error) {
    next(error);
  }
};

// API-075: Get daily submission velocity & quotas
exports.getDailyVelocity = async (req, res, next) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const todayCount = await Application.countDocuments({
      userId: req.user._id,
      createdAt: { $gte: startOfToday },
    });

    res.status(200).json({
      success: true,
      submittedToday: todayCount,
      dailyTarget: 10,
      remainingQuota: Math.max(0, 10 - todayCount),
    });
  } catch (error) {
    next(error);
  }
};

// API-076: Get recent activity stream feed
exports.getActivityStream = async (req, res, next) => {
  try {
    const recentHistory = await ApplicationStatusHistory.find()
      .populate({
        path: 'applicationId',
        match: { userId: req.user._id },
        populate: { path: 'jobId' },
      })
      .sort({ changedAt: -1 })
      .limit(10);

    const userStream = recentHistory.filter((h) => h.applicationId);

    res.status(200).json({
      success: true,
      stream: userStream,
    });
  } catch (error) {
    next(error);
  }
};

// API-077: Get average match score progression
exports.getScoreTrends = async (req, res, next) => {
  try {
    const matches = await JobMatch.find({ userId: req.user._id }).sort({ calculatedAt: 1 });
    const trends = matches.map((m) => ({
      date: new Date(m.calculatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      score: m.overallScore,
    }));

    res.status(200).json({
      success: true,
      trends,
    });
  } catch (error) {
    next(error);
  }
};

// API-078: Get skills demand frequency summary
exports.getTopDemandedSkills = async (req, res, next) => {
  try {
    const jobs = await Job.find({ status: 'active' });
    const skillCounts = {};

    jobs.forEach((j) => {
      (j.requiredSkills || []).forEach((s) => {
        const skill = s.toLowerCase();
        skillCounts[skill] = (skillCounts[skill] || 0) + 1;
      });
    });

    const topSkills = Object.entries(skillCounts)
      .map(([skill, count]) => ({ skill, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    res.status(200).json({
      success: true,
      topSkills,
    });
  } catch (error) {
    next(error);
  }
};

// API-079: Get job source discovery breakdown
exports.getSourceBreakdown = async (req, res, next) => {
  try {
    const jobs = await Job.find({ status: 'active' });
    const sourceMap = {};

    jobs.forEach((j) => {
      sourceMap[j.source] = (sourceMap[j.source] || 0) + 1;
    });

    const breakdown = Object.entries(sourceMap).map(([source, count]) => ({ source, count }));

    res.status(200).json({
      success: true,
      breakdown,
    });
  } catch (error) {
    next(error);
  }
};

// API-080: Get printable/shareable dashboard executive report
exports.getExecutiveReport = async (req, res, next) => {
  try {
    const totalJobs = await Job.countDocuments({ status: 'active' });
    const totalApps = await Application.countDocuments({ userId: req.user._id, isArchived: { $ne: true } });
    const interviews = await Application.countDocuments({ userId: req.user._id, isArchived: { $ne: true }, status: 'Interview' });
    const offers = await Application.countDocuments({ userId: req.user._id, isArchived: { $ne: true }, status: 'Offer' });

    res.status(200).json({
      success: true,
      report: {
        generatedAt: new Date().toISOString(),
        candidate: req.user.name,
        email: req.user.email,
        totalJobsAnalyzed: totalJobs,
        totalApplicationsSubmitted: totalApps,
        interviewsSecured: interviews,
        jobOffers: offers,
        summaryStatus: 'Job search campaigns progressing normally.',
      },
    });
  } catch (error) {
    next(error);
  }
};
