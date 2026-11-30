const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const dashCtrl = require('../controllers/dashboardController');

router.use(protect);

// API-071: Get real-time dashboard summary metrics & KPI cards
router.get('/', dashCtrl.getDashboardSummary);
router.get('/summary', dashCtrl.getDashboardSummary);
router.get('/stats', dashCtrl.getDashboardSummary);

// API-072: Get 7-day activity timeline chart data
router.get('/activity', dashCtrl.getActivityChartData);

// API-073: Get high-match opportunity recommendations for dashboard
router.get('/high-matches', dashCtrl.getHighMatchOpportunities);

// API-074: Get application lifecycle conversion rates
router.get('/pipeline-metrics', dashCtrl.getPipelineMetrics);

// API-075: Get daily submission velocity & quotas
router.get('/daily-velocity', dashCtrl.getDailyVelocity);

// API-076: Get recent activity stream feed
router.get('/activity-stream', dashCtrl.getActivityStream);

// API-077: Get average match score progression
router.get('/score-trends', dashCtrl.getScoreTrends);

// API-078: Get skills demand frequency summary
router.get('/top-demanded-skills', dashCtrl.getTopDemandedSkills);

// API-079: Get job source discovery breakdown
router.get('/source-breakdown', dashCtrl.getSourceBreakdown);

// API-080: Get printable/shareable dashboard executive report
router.get('/executive-report', dashCtrl.getExecutiveReport);

module.exports = router;
