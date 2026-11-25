const Job = require('../models/Job');
const SavedJob = require('../models/SavedJob');
const Resume = require('../models/Resume');
const UserPreference = require('../models/UserPreference');
const JobMatch = require('../models/JobMatch');
const JobSource = require('../models/JobSource');
const { calculateJobMatch } = require('../services/ai/matchingEngine');
const { seedVerifiedJobs, INITIAL_VERIFIED_JOBS } = require('../services/jobs/jobDiscoveryService');

// API-031: Discover & filter active jobs
exports.getJobs = async (req, res, next) => {
  try {
    const { search, location, workplaceType, employmentType, experienceLevel, sort } = req.query;

    const query = { status: 'active' };

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } },
        { requiredSkills: { $regex: search, $options: 'i' } },
      ];
    }

    if (location) {
      query.location = { $regex: location, $options: 'i' };
    }

    if (workplaceType && workplaceType !== 'all') {
      query.workplaceType = workplaceType;
    }

    if (employmentType && employmentType !== 'all') {
      query.employmentType = employmentType;
    }

    if (experienceLevel && experienceLevel !== 'all') {
      query.experienceLevel = experienceLevel;
    }

    let sortOptions = { postedDate: -1 };
    if (sort === 'oldest') sortOptions = { postedDate: 1 };
    if (sort === 'company') sortOptions = { company: 1 };

    const jobs = await Job.find(query).sort(sortOptions);

    let savedJobIds = [];
    let matchScoresMap = {};

    if (req.user) {
      const saved = await SavedJob.find({ userId: req.user._id });
      savedJobIds = saved.map((s) => s.jobId.toString());

      const matches = await JobMatch.find({ userId: req.user._id });
      matches.forEach((m) => {
        matchScoresMap[m.jobId.toString()] = {
          score: m.overallScore,
          isEligible: m.isEligible,
        };
      });
    }

    const EmployerAuthorization = require('../models/EmployerAuthorization');
    const authorizedRecords = await EmployerAuthorization.find({
      status: 'authorized',
      isAuthorizedForAutoApply: true,
    });
    const authorizedTokens = new Set(authorizedRecords.map((a) => a.boardToken.toLowerCase()));

    const items = jobs.map((job) => {
      const token = (job.boardToken || '').toLowerCase().trim();
      const isEmployerAuthorized = Boolean(token && authorizedTokens.has(token));
      return {
        ...job.toObject(),
        isSaved: savedJobIds.includes(job._id.toString()),
        matchData: matchScoresMap[job._id.toString()] || null,
        employerAuth: {
          isAuthorized: isEmployerAuthorized,
          boardToken: token || null,
          submissionStatus: isEmployerAuthorized
            ? 'Authorized for automated submission'
            : 'Automated submission unavailable (Manual apply required)',
        },
      };
    });

    res.status(200).json({
      success: true,
      items,
      total: items.length,
    });
  } catch (error) {
    next(error);
  }
};

// API-032: Get single job details by ID
exports.getJobById = async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ success: false, message: 'Job vacancy not found' });
    }

    let isSaved = false;
    let match = null;

    if (req.user) {
      const saved = await SavedJob.findOne({ userId: req.user._id, jobId: job._id });
      isSaved = !!saved;
      match = await JobMatch.findOne({ userId: req.user._id, jobId: job._id });
    }

    res.status(200).json({
      success: true,
      job: {
        ...job.toObject(),
        isSaved,
        match,
      },
    });
  } catch (error) {
    next(error);
  }
};

// API-033: Toggle save/bookmark job
exports.toggleSaveJob = async (req, res, next) => {
  try {
    const jobId = req.params.id;
    const existing = await SavedJob.findOne({ userId: req.user._id, jobId });

    if (existing) {
      await existing.deleteOne();
      return res.status(200).json({
        success: true,
        isSaved: false,
        message: 'Job removed from saved bookmarks',
      });
    } else {
      await SavedJob.create({ userId: req.user._id, jobId });
      return res.status(201).json({
        success: true,
        isSaved: true,
        message: 'Job successfully saved to bookmarks',
      });
    }
  } catch (error) {
    next(error);
  }
};

// API-034: Get all user saved/bookmarked jobs
exports.getSavedJobs = async (req, res, next) => {
  try {
    const saved = await SavedJob.find({ userId: req.user._id })
      .populate('jobId')
      .sort({ createdAt: -1 });

    const savedJobs = saved.map((s) => s.jobId).filter(Boolean);

    res.status(200).json({
      success: true,
      savedJobs,
      count: savedJobs.length,
    });
  } catch (error) {
    next(error);
  }
};

// API-035: Remove job from saved bookmarks
exports.removeSavedJob = async (req, res, next) => {
  try {
    await SavedJob.deleteOne({ userId: req.user._id, jobId: req.params.id });
    res.status(200).json({
      success: true,
      message: 'Job removed from bookmarks',
    });
  } catch (error) {
    next(error);
  }
};

// API-036: List all supported job sources
exports.getJobSources = async (req, res, next) => {
  try {
    let sources = await JobSource.find().sort({ name: 1 });
    if (sources.length === 0) {
      sources = await JobSource.create([
        { name: 'Stripe Official Careers', code: 'stripe', baseUrl: 'https://stripe.com/jobs', sourceType: 'ats' },
        { name: 'Vercel Careers', code: 'vercel', baseUrl: 'https://vercel.com/careers', sourceType: 'ats' },
        { name: 'MongoDB Jobs', code: 'mongodb', baseUrl: 'https://mongodb.com/careers', sourceType: 'ats' },
        { name: 'GitHub Careers', code: 'github', baseUrl: 'https://github.com/careers', sourceType: 'career_feed' },
        { name: 'Automattic', code: 'automattic', baseUrl: 'https://automattic.com/work-with-us', sourceType: 'career_feed' },
        { name: 'Datadog Careers', code: 'datadog', baseUrl: 'https://datadoghq.com/careers', sourceType: 'ats' },
      ]);
    }

    res.status(200).json({
      success: true,
      sources,
    });
  } catch (error) {
    next(error);
  }
};

// API-037: Trigger manual job discovery sync
exports.syncJobSources = async (req, res, next) => {
  try {
    const { syncAllProviders } = require('../services/jobs/jobDiscoveryService');
    const result = await syncAllProviders();
    res.status(200).json({
      success: true,
      message: 'Job discovery synchronization executed successfully across official public ATS & verified feeds.',
      result,
    });
  } catch (error) {
    next(error);
  }
};

// API-038: Get featured/trending high-demand tech jobs
exports.getFeaturedJobs = async (req, res, next) => {
  try {
    const featured = await Job.find({ status: 'active' })
      .sort({ salaryMax: -1 })
      .limit(4);

    res.status(200).json({
      success: true,
      featured,
    });
  } catch (error) {
    next(error);
  }
};

// API-039: Search jobs by skills array query
exports.searchJobsBySkills = async (req, res, next) => {
  try {
    const { skills } = req.body;
    if (!skills || !Array.isArray(skills) || skills.length === 0) {
      return res.status(400).json({ success: false, message: 'Please provide skills array' });
    }

    const regexArray = skills.map((s) => new RegExp(s.trim(), 'i'));
    const matchingJobs = await Job.find({
      status: 'active',
      requiredSkills: { $in: regexArray },
    }).limit(20);

    res.status(200).json({
      success: true,
      jobs: matchingJobs,
      total: matchingJobs.length,
    });
  } catch (error) {
    next(error);
  }
};

// API-040: Get job application requirements preview
exports.getJobRequirements = async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found' });
    }

    res.status(200).json({
      success: true,
      requirements: {
        title: job.title,
        company: job.company,
        requiredSkills: job.requiredSkills,
        preferredSkills: job.preferredSkills,
        workplaceType: job.workplaceType,
        experienceLevel: job.experienceLevel,
        isDirectApplySupported: job.isDirectApplySupported,
        sourceUrl: job.sourceUrl,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.calculateMatchForJob = async (req, res, next) => {
  try {
    const jobId = req.params.id;
    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found' });
    }

    const resume = (await Resume.findOne({ userId: req.user._id, isDefault: true })) ||
                   (await Resume.findOne({ userId: req.user._id }).sort({ createdAt: -1 }));

    if (!resume) {
      return res.status(400).json({
        success: false,
        message: 'Please upload a resume first to calculate job match scores.',
      });
    }

    const preferences = await UserPreference.findOne({ userId: req.user._id });
    const matchResult = calculateJobMatch(resume, job, preferences);

    const jobMatch = await JobMatch.findOneAndUpdate(
      { userId: req.user._id, jobId: job._id },
      {
        $set: {
          resumeId: resume._id,
          ...matchResult,
          calculatedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );

    res.status(200).json({
      success: true,
      match: jobMatch,
      message: 'Match calculated successfully',
    });
  } catch (error) {
    next(error);
  }
};
