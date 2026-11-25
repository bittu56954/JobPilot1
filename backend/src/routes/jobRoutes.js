const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const jobCtrl = require('../controllers/jobController');

const optionalAuth = (req, res, next) => {
  protect(req, res, () => {
    next();
  }).catch(() => {
    next();
  });
};

// API-031: Discover & filter active jobs
router.get('/', optionalAuth, jobCtrl.getJobs);

// API-032: Get single job details by ID
router.get('/:id', optionalAuth, jobCtrl.getJobById);

// Calculate AI match for specific job
const matchCtrl = require('../controllers/matchingController');
router.post('/:jobId/match', protect, matchCtrl.recalculateJobMatch);

// API-033: Toggle save/bookmark job
router.post('/:id/save', protect, jobCtrl.toggleSaveJob);

// API-034: Get all user saved/bookmarked jobs
router.get('/user/saved', protect, jobCtrl.getSavedJobs);

// API-035: Remove job from saved bookmarks
router.delete('/:id/save', protect, jobCtrl.removeSavedJob);

// API-036: List all supported job sources
router.get('/sources/list', jobCtrl.getJobSources);

// API-037: Trigger manual job discovery sync
router.post('/sources/sync', protect, jobCtrl.syncJobSources);

// API-038: Get featured/trending high-demand tech jobs
router.get('/feed/featured', optionalAuth, jobCtrl.getFeaturedJobs);

// API-039: Search jobs by skills array query
router.post('/search/by-skills', optionalAuth, jobCtrl.searchJobsBySkills);

// API-040: Get job application requirements preview
router.get('/:id/requirements', protect, jobCtrl.getJobRequirements);

module.exports = router;
