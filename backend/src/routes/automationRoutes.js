const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { requirePaidSubscription } = require('../middleware/entitlement');
const autoCtrl = require('../controllers/automationController');

router.use(protect);

// API-061: Get automation settings and recent run history
router.get('/settings', autoCtrl.getSettings);

// API-062: Update automation rules and safety limits
router.put('/settings', autoCtrl.updateSettings);

// API-063: Toggle master automation ON/OFF
router.post('/toggle', autoCtrl.toggleAutomation);

// API-064: Execute manual/scheduled automation cycle (Protected by Paid Subscription Entitlement)
router.post('/run-cycle', requirePaidSubscription, autoCtrl.runAutomationCycle);

// API-065: Get pending auto-apply approval queue
router.get('/queue', autoCtrl.getApprovalQueue);

// API-066: Approve queued application for submission
router.post('/queue/:id/approve', autoCtrl.approveQueuedApplication);

// API-067: Reject/dismiss queued application
router.post('/queue/:id/reject', autoCtrl.rejectQueuedApplication);

// API-068: Bulk approve all pending applications in queue (Protected by Paid Subscription Entitlement)
router.post('/queue/bulk-approve', requirePaidSubscription, autoCtrl.bulkApproveQueue);

// API-069: Get list of past automation execution runs
router.get('/runs', autoCtrl.getAutomationRuns);

// API-070: Emergency pause/halt all active automation tasks
router.post('/emergency-stop', autoCtrl.emergencyStopAutomation);

module.exports = router;
