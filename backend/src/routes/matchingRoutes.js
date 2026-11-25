const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const matchCtrl = require('../controllers/matchingController');

router.use(protect);

// API-041: Get all job matches
router.get('/', matchCtrl.getAllMatches);

// API-042: Recalculate all matches for user
router.post('/recalculate', matchCtrl.recalculateAllMatches);

// API-043: Get high-match eligible jobs (Score >= 75%)
router.get('/eligible-high-score', matchCtrl.getEligibleMatches);

// API-044: Get detailed match breakdown for specific job
router.get('/job/:jobId', matchCtrl.getMatchForJob);

// API-045: Recalculate match for single job
router.post('/job/:jobId/recalculate', matchCtrl.recalculateJobMatch);

// API-046: Get skills gap analysis report across matches
router.get('/insights/skills-gap', matchCtrl.getSkillsGapAnalysis);

// API-047: Compare match against specific resume version
router.post('/compare-version', matchCtrl.compareResumeVersionMatch);

// API-048: Check hard eligibility criteria for job
router.get('/job/:jobId/eligibility', matchCtrl.checkJobEligibility);

// API-049: Get match scoring model configuration & weight distribution
router.get('/config/weights', matchCtrl.getScoringWeights);

// API-050: Simulate match with custom prospective skills
router.post('/simulate', matchCtrl.simulateMatchScore);

module.exports = router;
