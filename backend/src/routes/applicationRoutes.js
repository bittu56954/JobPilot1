const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const appCtrl = require('../controllers/applicationController');

router.use(protect);

// API-051: List all user applications (with filters)
router.get('/', appCtrl.getApplications);

// API-052: Submit or queue new job application (both / and /submit supported)
router.post('/', appCtrl.createOrSubmitApplication);
router.post('/submit', appCtrl.createOrSubmitApplication);

// API-053: Get single application details by ID
router.get('/:id', appCtrl.getApplicationById);

// API-054: Update application stage/status
router.patch('/:id/status', appCtrl.updateApplicationStatus);

// API-055: Delete application record from tracking
router.delete('/:id', appCtrl.deleteApplication);

// API-056: Export user applications as CSV
router.get('/export/csv', appCtrl.exportApplicationsCsv);

// API-057: Add notes or interview scheduling details
router.post('/:id/notes', appCtrl.addApplicationNotes);

// API-058: Get lifecycle status audit history for application
router.get('/:id/history', appCtrl.getApplicationHistory);

// API-059: Retry failed application submission
router.post('/:id/retry', appCtrl.retrySubmission);

// API-060: Withdraw application
router.post('/:id/withdraw', appCtrl.withdrawApplication);

module.exports = router;
