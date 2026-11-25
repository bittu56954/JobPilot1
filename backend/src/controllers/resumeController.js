const fs = require('fs');
const path = require('path');
const Resume = require('../models/Resume');
const ResumeProfile = require('../models/ResumeProfile');
const User = require('../models/User');
const { extractTextFromFile, parseResumeDetails } = require('../services/resumes/resumeParser');
const storageAdapter = require('../services/resumes/resumeStorageAdapter');

// API-021: Upload and parse new resume
exports.uploadResume = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid PDF or DOCX file to upload.',
      });
    }

    const { originalname, filename, path: filePath, size, mimetype } = req.file;

    // Validate file size is greater than zero
    if (!size || size <= 0) {
      if (fs.existsSync(filePath)) {
        try { fs.unlinkSync(filePath); } catch (_) { }
      }
      return res.status(400).json({
        success: false,
        message: 'The selected file is empty (0 bytes). Please upload a valid, non-empty resume document.',
      });
    }

    const existingCount = await Resume.countDocuments({ userId: req.user._id });
    const isFirst = existingCount === 0;

    let rawText = '';
    let parsedData = {};
    let parsingStatus = 'completed';
    let parsingError = null;

    try {
      rawText = await extractTextFromFile(filePath, mimetype);
      parsedData = parseResumeDetails(rawText, originalname);
    } catch (parseErr) {
      parsingStatus = 'failed';
      parsingError = parseErr.message;
      console.error('Resume extraction failed:', parseErr);
    }

    if (!rawText || rawText.trim().length < 20) {
      if (fs.existsSync(filePath)) {
        try { fs.unlinkSync(filePath); } catch (_) { }
      }
      return res.status(400).json({
        success: false,
        message: 'Could not extract text from the uploaded file. Please ensure it is a valid text-based PDF or DOCX resume.',
      });
    }

    // Save via storage adapter (local disk or AWS S3 based on RESUME_STORAGE_TYPE)
    const stored = await storageAdapter.saveResumeFile(req.file, req.user._id);

    const newResume = await Resume.create({
      userId: req.user._id,
      fileName: filename,
      originalName: originalname,
      filePath: stored.filePath,
      storageType: stored.storageType,
      s3Key: stored.s3Key,
      fileSize: size,
      mimeType: mimetype,
      version: existingCount + 1,
      isDefault: isFirst,
      parsingStatus,
      parsingError,
      rawText: rawText.slice(0, 50000),
      parsedData,
    });

    if (isFirst) {
      await User.findByIdAndUpdate(req.user._id, { defaultResumeId: newResume._id });
    }

    // Sync ResumeProfile
    await ResumeProfile.findOneAndUpdate(
      { userId: req.user._id, resumeId: newResume._id },
      {
        $set: {
          headline: parsedData.headline || '',
          primarySkills: parsedData.skills || [],
          totalExperienceYears: parsedData.experienceYears !== undefined && parsedData.experienceYears !== null ? parsedData.experienceYears : 0,
        },
      },
      { upsert: true }
    );

    // Sync verified CandidateProfile with parsed resume details
    const CandidateProfile = require('../models/CandidateProfile');
    await CandidateProfile.findOneAndUpdate(
      { userId: req.user._id },
      {
        $set: {
          fullName: parsedData.fullName || '',
          email: parsedData.email || req.user.email || '',
          phone: parsedData.phone || '',
          primarySkills: parsedData.skills || [],
          totalExperienceYears: parsedData.experienceYears !== undefined && parsedData.experienceYears !== null ? parsedData.experienceYears : 0,
          highestEducationDegree: (parsedData.education && parsedData.education[0]?.degree) || 'B.Tech / Bachelor Degree',
        },
      },
      { upsert: true }
    );

    // Sync AutomationSettings target keywords and experience with parsed resume details
    const AutomationSettings = require('../models/AutomationSettings');
    const targetRole = (parsedData.targetJobTitles && parsedData.targetJobTitles[0]) || parsedData.headline || '';
    if (targetRole) {
      await AutomationSettings.findOneAndUpdate(
        { userId: req.user._id },
        {
          $set: {
            preferredJobTitles: parsedData.targetJobTitles || [targetRole],
            naukriSearchKeywords: targetRole,
            naukriExperienceYears: String(parsedData.experienceYears !== undefined && parsedData.experienceYears !== null ? parsedData.experienceYears : '0'),
          },
        },
        { upsert: true }
      );
      console.log(`[ResumeController] Updated automation search keywords to "${targetRole}" for user ${req.user._id}`);
    }

    // If user already has connected Naukri credentials, automatically launch 5-hour Auto-Apply runner!
    let autoApplyStarted = false;
    try {
      const JobPlatformConnection = require('../models/JobPlatformConnection');
      const conn = await JobPlatformConnection.findOne({ userId: req.user._id, platformKey: 'naukri' });
      if (conn && (conn.isApiAuthorized || conn.authorizationStatus === 'connected' || conn.encryptedNaukriPassword)) {
        console.log(`[ResumeController] User ${req.user._id} uploaded resume and has Naukri connected. Starting 5-hour continuous runner for "${targetRole || 'Matching Roles'}"...`);
        const naukriService = require('../services/providers/naukriService');
        naukriService.startContinuousRunner(req.user._id, {
          durationHours: 5,
          maxJobsPerCycle: 10,
          keywords: targetRole || undefined,
          experienceYears: String(parsedData.experienceYears || '0'),
        }).catch((runnerErr) => {
          console.warn('[ResumeController] Error auto-starting Naukri continuous runner on resume upload:', runnerErr.message);
        });
        autoApplyStarted = true;
      }
    } catch (autoErr) {
      console.warn('[ResumeController] Could not check/trigger auto apply runner:', autoErr.message);
    }

    res.status(201).json({
      success: true,
      message: autoApplyStarted
        ? 'Resume uploaded successfully! AI Agent has automatically started 5-Hour Auto-Apply on Naukri.'
        : 'Resume uploaded and processed successfully. Connect your Naukri ID & Password to start Auto-Apply.',
      autoApplyStarted,
      resume: newResume,
    });
  } catch (error) {
    next(error);
  }
};

// API-022: List user resumes
exports.getResumes = async (req, res, next) => {
  try {
    const resumes = await Resume.find({ userId: req.user._id }).sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      resumes,
    });
  } catch (error) {
    next(error);
  }
};

// API-023: Get resume by ID
exports.getResumeById = async (req, res, next) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.id, userId: req.user._id });
    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found' });
    }
    res.status(200).json({ success: true, resume });
  } catch (error) {
    next(error);
  }
};

// API-024: Update resume parsed data
exports.updateResumeParsedData = async (req, res, next) => {
  try {
    const { parsedData } = req.body;
    const resume = await Resume.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: { parsedData } },
      { new: true }
    );
    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found' });
    }
    res.status(200).json({
      success: true,
      message: 'Resume data updated successfully',
      resume,
    });
  } catch (error) {
    next(error);
  }
};

// API-025: Set default resume
exports.setDefaultResume = async (req, res, next) => {
  try {
    await Resume.updateMany({ userId: req.user._id }, { $set: { isDefault: false } });
    const resume = await Resume.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: { isDefault: true } },
      { new: true }
    );

    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found' });
    }

    await User.findByIdAndUpdate(req.user._id, { defaultResumeId: resume._id });

    res.status(200).json({
      success: true,
      message: 'Default resume updated',
      resume,
    });
  } catch (error) {
    next(error);
  }
};

// API-026: Delete resume
exports.deleteResume = async (req, res, next) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.id, userId: req.user._id });
    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found' });
    }

    await storageAdapter.deleteResumeFile(resume);
    await ResumeProfile.deleteOne({ resumeId: resume._id });
    await resume.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Resume permanently deleted',
    });
  } catch (error) {
    next(error);
  }
};

// API-027: Re-parse existing resume
exports.reparseResume = async (req, res, next) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.id, userId: req.user._id });
    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found' });
    }

    try {
      const fileBuffer = await storageAdapter.getResumeBuffer(resume);
      const rawText = await extractTextFromFile(fileBuffer, resume.mimeType);
      const parsedData = parseResumeDetails(rawText, resume.originalName);

      resume.rawText = rawText.slice(0, 50000);
      resume.parsedData = parsedData;
      resume.parsingStatus = 'completed';
      await resume.save();
    } catch (parseErr) {
      resume.parsingStatus = 'failed';
      resume.parsingError = parseErr.message;
      await resume.save();
    }

    res.status(200).json({
      success: true,
      message: 'Resume re-parsed successfully',
      resume,
    });
  } catch (error) {
    next(error);
  }
};

// API-028: Get structured profile (ResumeProfile)
exports.getResumeProfile = async (req, res, next) => {
  try {
    let profile = await ResumeProfile.findOne({
      userId: req.user._id,
      resumeId: req.params.id,
    });

    if (!profile) {
      const resume = await Resume.findOne({ _id: req.params.id, userId: req.user._id });
      if (!resume) {
        return res.status(404).json({ success: false, message: 'Resume not found' });
      }
      profile = await ResumeProfile.create({
        userId: req.user._id,
        resumeId: resume._id,
        headline: resume.parsedData?.headline || '',
        primarySkills: resume.parsedData?.skills || [],
        totalExperienceYears: resume.parsedData?.experienceYears !== undefined && resume.parsedData?.experienceYears !== null ? resume.parsedData.experienceYears : null,
      });
    }

    res.status(200).json({
      success: true,
      profile,
    });
  } catch (error) {
    next(error);
  }
};

// API-029: Update structured profile
exports.updateResumeProfile = async (req, res, next) => {
  try {
    const profile = await ResumeProfile.findOneAndUpdate(
      { userId: req.user._id, resumeId: req.params.id },
      { $set: req.body },
      { new: true, upsert: true }
    );

    res.status(200).json({
      success: true,
      message: 'Resume structured profile updated successfully',
      profile,
    });
  } catch (error) {
    next(error);
  }
};

// API-030: Download raw resume file (Authenticated & Authorized)
exports.downloadResumeFile = async (req, res, next) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.id, userId: req.user._id });
    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found' });
    }

    return await storageAdapter.serveResumeFile(resume, res, 'attachment');
  } catch (error) {
    next(error);
  }
};

// API-030B: Preview raw resume file inline (Authenticated & Authorized)
exports.previewResumeFile = async (req, res, next) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.id, userId: req.user._id });
    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found' });
    }

    return await storageAdapter.serveResumeFile(resume, res, 'inline');
  } catch (error) {
    next(error);
  }
};
