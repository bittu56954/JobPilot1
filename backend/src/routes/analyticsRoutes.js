const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { getAnalyticsOverview } = require('../controllers/analyticsController');

router.use(protect);

router.get('/overview', getAnalyticsOverview);

module.exports = router;
