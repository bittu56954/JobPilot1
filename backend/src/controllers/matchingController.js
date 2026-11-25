const JobMatch = require('../models/JobMatch');
const Job = require('../models/Job');
const Resume = require('../models/Resume');
const UserPreference = require('../models/UserPreference');
const { calculateJobMatch } = require('../services/ai/matchingEngine');

// API-041: Get all job matches
exports.getAllMatches = async (req, res, next) => {
  try {
    const matches = await JobMatch.find({ userId: req.user._id })
      .populate('jobId')
      .populate('resumeId')
      .sort({ overallScore: -1 });

    res.status(200).json({
      success: true,
      matches,
    });
  } catch (error) {
    next(error);
  }
};

// API-042: Recalculate all matches for user
exports.recalculateAllMatches = async (req, res, next) => {
  try {
    const resume = (await Resume.findOne({ userId: req.user._id, isDefault: true })) ||
                   (await Resume.findOne({ userId: req.user._id }).sort({ createdAt: -1 }));

    if (!resume) {
      return res.status(400).json({
        success: false,
        message: 'No resume found. Please upload a resume before calculating matches.',
      });
    }

    const preferences = await UserPreference.findOne({ userId: req.user._id });
    const jobs = await Job.find({ status: 'active' });

    let updatedCount = 0;
    for (const job of jobs) {
      const matchResult = calculateJobMatch(resume, job, preferences);
      await JobMatch.findOneAndUpdate(
        { userId: req.user._id, jobId: job._id },
        {
          $set: {
            resumeId: resume._id,
            ...matchResult,
            calculatedAt: new Date(),
          },
        },
        { upsert: true }
      );
      updatedCount++;
    }

    res.status(200).json({
      success: true,
      message: `Successfully recalculated match scores for ${updatedCount} available jobs.`,
      updatedCount,
    });
  } catch (error) {
    next(error);
  }
};

// API-043: Get high-match eligible jobs (Score >= 75%)
exports.getEligibleMatches = async (req, res, next) => {
  try {
    const { DEFAULT_MATCH_THRESHOLD } = require('../config/constants');
    const minScore = Number(req.query.minScore) || DEFAULT_MATCH_THRESHOLD;
    const matches = await JobMatch.find({
      userId: req.user._id,
      overallScore: { $gte: minScore },
      isEligible: true,
    })
      .populate('jobId')
      .sort({ overallScore: -1 });

    res.status(200).json({
      success: true,
      matches,
      count: matches.length,
      threshold: minScore,
    });
  } catch (error) {
    next(error);
  }
};

// API-044: Get detailed match breakdown for specific job
exports.getMatchForJob = async (req, res, next) => {
  try {
    const match = await JobMatch.findOne({
      userId: req.user._id,
      jobId: req.params.jobId,
    }).populate('jobId');

    if (!match) {
      return res.status(404).json({ success: false, message: 'Match score not yet calculated for this job' });
    }

    res.status(200).json({
      success: true,
      match,
    });
  } catch (error) {
    next(error);
  }
};

// API-045: Recalculate match for single job
exports.recalculateJobMatch = async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.jobId);
    if (!job) {
      return res.status(404).json({ success: false, message: 'Job vacancy not found' });
    }

    const resume = (await Resume.findOne({ userId: req.user._id, isDefault: true })) ||
                   (await Resume.findOne({ userId: req.user._id }).sort({ createdAt: -1 }));

    if (!resume) {
      return res.status(400).json({ success: false, message: 'Upload a resume first to run calculation' });
    }

    const preferences = await UserPreference.findOne({ userId: req.user._id });
    const matchResult = calculateJobMatch(resume, job, preferences);

    const match = await JobMatch.findOneAndUpdate(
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
      match,
      message: 'Job match recalculated successfully',
    });
  } catch (error) {
    next(error);
  }
};

// API-046: Get skills gap analysis report across matches
exports.getSkillsGapAnalysis = async (req, res, next) => {
  try {
    const matches = await JobMatch.find({ userId: req.user._id });
    const missingFrequency = {};

    matches.forEach((m) => {
      (m.missingSkills || []).forEach((skill) => {
        const s = skill.toLowerCase();
        missingFrequency[s] = (missingFrequency[s] || 0) + 1;
      });
    });

    const sortedSkills = Object.entries(missingFrequency)
      .map(([skill, count]) => ({ skill, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    res.status(200).json({
      success: true,
      skillsGap: sortedSkills,
      totalMatchesAnalyzed: matches.length,
    });
  } catch (error) {
    next(error);
  }
};

// API-047: Compare match against specific resume version
exports.compareResumeVersionMatch = async (req, res, next) => {
  try {
    const { resumeId, jobId } = req.body;
    const resume = await Resume.findOne({ _id: resumeId, userId: req.user._id });
    const job = await Job.findById(jobId);

    if (!resume || !job) {
      return res.status(404).json({ success: false, message: 'Resume or job record not found' });
    }

    const preferences = await UserPreference.findOne({ userId: req.user._id });
    const matchResult = calculateJobMatch(resume, job, preferences);

    res.status(200).json({
      success: true,
      comparison: {
        resumeVersion: resume.version,
        resumeName: resume.originalName,
        jobTitle: job.title,
        ...matchResult,
      },
    });
  } catch (error) {
    next(error);
  }
};

// API-048: Check hard eligibility criteria for job
exports.checkJobEligibility = async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.jobId);
    if (!job) return res.status(404).json({ success: false, message: 'Job not found' });

    const preferences = await UserPreference.findOne({ userId: req.user._id });
    const resume = await Resume.findOne({ userId: req.user._id, isDefault: true });

    const matchResult = calculateJobMatch(resume, job, preferences);

    res.status(200).json({
      success: true,
      isEligible: matchResult.isEligible,
      reasons: matchResult.eligibilityReasons,
      score: matchResult.overallScore,
      threshold: preferences?.minMatchPercentage || 80,
    });
  } catch (error) {
    next(error);
  }
};

// API-049: Get match scoring model configuration & weight distribution
exports.getScoringWeights = async (req, res) => {
  res.status(200).json({
    success: true,
    model: 'Explainable Multi-Tier Deterministic Engine',
    weights: {
      skillsMatch: { percentage: 40, description: 'Direct overlap between parsed resume skills and job requirements' },
      experienceRelevance: { percentage: 25, description: 'Candidate years of experience vs seniority required' },
      responsibilitiesOverlap: { percentage: 15, description: 'Contextual keyword match with job responsibilities' },
      educationAndCertifications: { percentage: 10, description: 'Degree level and structured credentials' },
      locationAndPreferences: { percentage: 10, description: 'Workplace format (remote/hybrid/on-site) alignment' },
    },
  });
};

// API-050: Simulate match with custom prospective skills
exports.simulateMatchScore = async (req, res, next) => {
  try {
    const { prospectiveSkills, jobId } = req.body;
    const job = await Job.findById(jobId);
    if (!job) return res.status(404).json({ success: false, message: 'Job not found' });

    const resume = await Resume.findOne({ userId: req.user._id, isDefault: true });
    const fakeResume = JSON.parse(JSON.stringify(resume || { parsedData: { skills: [] } }));

    const currentSkills = fakeResume.parsedData?.skills || [];
    fakeResume.parsedData.skills = [...new Set([...currentSkills, ...(prospectiveSkills || [])])];

    const preferences = await UserPreference.findOne({ userId: req.user._id });
    const simulated = calculateJobMatch(fakeResume, job, preferences);

    res.status(200).json({
      success: true,
      simulatedScore: simulated.overallScore,
      difference: simulated.overallScore - (fakeResume.currentScore || 0),
      simulatedBreakdown: simulated.breakdown,
      simulatedMatchedSkills: simulated.matchedSkills,
    });
  } catch (error) {
    next(error);
  }
};
