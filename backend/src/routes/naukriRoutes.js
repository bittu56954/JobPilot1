const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const naukriService = require('../services/providers/naukriService');

router.use(protect);

// GET /api/naukri/status - Get Naukri agent session & configuration status
router.get('/status', async (req, res, next) => {
  try {
    const status = await naukriService.getAgentStatus(req.user._id);
    res.status(200).json({
      success: true,
      status,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/naukri/credentials - Securely save per-user Naukri credentials (AES-256-GCM)
router.post('/credentials', async (req, res, next) => {
  try {
    const { username, password } = req.body;
    const result = await naukriService.saveCredentials(req.user._id, { username, password });
    if (!result.success) {
      return res.status(400).json(result);
    }
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

// POST /api/naukri/disconnect - Disconnect user's Naukri account and purge encrypted credentials
router.post('/disconnect', async (req, res, next) => {
  try {
    const result = await naukriService.disconnectAccount(req.user._id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

// GET /api/naukri/candidate-profile - Get verified candidate profile facts
router.get('/candidate-profile', async (req, res, next) => {
  try {
    const CandidateProfile = require('../models/CandidateProfile');
    let profile = await CandidateProfile.findOne({ userId: req.user._id });
    if (!profile) {
      profile = await CandidateProfile.create({ userId: req.user._id });
    }
    res.status(200).json({ success: true, profile });
  } catch (error) {
    next(error);
  }
});

// PUT /api/naukri/candidate-profile - Save verified candidate profile facts
router.put('/candidate-profile', async (req, res, next) => {
  try {
    const CandidateProfile = require('../models/CandidateProfile');
    const profile = await CandidateProfile.findOneAndUpdate(
      { userId: req.user._id },
      { $set: req.body },
      { new: true, upsert: true }
    );
    res.status(200).json({
      success: true,
      message: 'Verified candidate profile saved successfully.',
      profile,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/naukri/toggle - Enable or disable Naukri automation and schedule
router.post('/toggle', async (req, res, next) => {
  try {
    const { naukriEnabled } = req.body;
    const AutomationSettings = require('../models/AutomationSettings');

    const updateFields = {
      naukriScheduleEnabled: false,
    };
    if (typeof naukriEnabled === 'boolean') updateFields.naukriEnabled = naukriEnabled;

    const settings = await AutomationSettings.findOneAndUpdate(
      { userId: req.user._id },
      { $set: updateFields },
      { new: true, upsert: true }
    );

    // If turned ON, launch continuous 5-hour runner in background
    if (naukriEnabled) {
      naukriService.startContinuousRunner(req.user._id, {
        durationHours: 5,
        maxJobsPerCycle: 10,
      }).catch((err) => {
        console.warn('[NaukriRoutes] Continuous runner error:', err.message);
      });
    } else {
      // If turned OFF, immediately request active agent to stop and update state
      await naukriService.stopAgent(req.user._id);
    }

    res.status(200).json({
      success: true,
      message: naukriEnabled
        ? 'Naukri Auto-Apply started. Continuous 5-hour active application session initiated.'
        : 'Naukri Auto-Apply stopped.',
      settings,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/naukri/run - Trigger on-demand Naukri agent discovery and matching cycle
router.post('/run', async (req, res, next) => {
  try {
    const { applyDirectly = false, headless = true, maxJobs = 5, keywords, location, experienceYears } = req.body;

    const result = await naukriService.runCycle(req.user._id, {
      applyDirectly: Boolean(applyDirectly),
      headless: Boolean(headless),
      maxJobs: Number(maxJobs) || 5,
      keywords,
      location,
      experienceYears,
    });

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

// POST /api/naukri/stop - Stop running agent process for the user
router.post('/stop', async (req, res, next) => {
  try {
    const result = await naukriService.stopAgent(req.user._id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

// GET /api/naukri/challenge-screen - Live browser viewport frame for user CAPTCHA/OTP verification
router.get('/challenge-screen', async (req, res, next) => {
  try {
    const result = await naukriService.getChallengeScreen(req.user._id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

// POST /api/naukri/challenge-action - Relay human user clicks or OTP typing to active Naukri browser
router.post('/challenge-action', async (req, res, next) => {
  try {
    const result = await naukriService.sendChallengeAction(req.user._id, req.body || {});
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

// POST /api/naukri/cancel-connect - Cancel in-progress Naukri connection attempt
router.post('/cancel-connect', async (req, res, next) => {
  try {
    const result = await naukriService.cancelPendingConnect(req.user._id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

// POST /api/naukri/verify-application/:id - Authoritatively check application status on Naukri
router.post('/verify-application/:id', async (req, res, next) => {
  try {
    const result = await naukriService.verifyApplicationStatus(req.user._id, req.params.id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

module.exports = router;

