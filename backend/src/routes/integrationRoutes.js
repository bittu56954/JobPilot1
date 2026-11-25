const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const intCtrl = require('../controllers/integrationController');

router.use(protect);

// API-091: List user ATS & job board integrations
router.get('/', intCtrl.getIntegrations);

// API-092: Connect and verify provider credentials
router.post('/connect', intCtrl.connectIntegration);

// API-093: Disconnect provider integration
router.delete('/:providerKey', intCtrl.disconnectIntegration);

// API-094: Trigger on-demand sync for specific provider
router.post('/:providerKey/sync', intCtrl.syncProvider);

// API-095: Get integration connection health status
router.get('/:providerKey/health', intCtrl.getProviderHealth);

// API-096: Get user audit logs
router.get('/audit/logs', intCtrl.getAuditLogs);

// API-097: Export all user account data (GDPR / Portability)
router.get('/export/account-data', intCtrl.exportUserAccountData);

// API-098: Get system service health check
router.get('/system/health', intCtrl.getSystemHealth);

// API-099: Clear user application audit logs
router.delete('/audit/logs', intCtrl.clearAuditLogs);

// API-101: Get real-time Integration Coverage dashboard metrics
router.get('/coverage/dashboard', intCtrl.getIntegrationCoverage);

// API-102: Employer Onboarding (Store organization-authorized ATS API keys securely)
router.post('/employers/onboard', intCtrl.onboardEmployer);

// API-103: List authorized employer organizations
router.get('/employers', intCtrl.getAuthorizedEmployers);

// API-100: Deactivate user account / wipe personal data
router.post('/account/deactivate', intCtrl.deactivateAccount);

// Job Platform Connections (LinkedIn & Naukri profile URL management)
router.get('/platforms', intCtrl.getPlatformConnections);
router.post('/platforms/connect', intCtrl.savePlatformConnection);
router.delete('/platforms/:platformKey', intCtrl.disconnectPlatformConnection);

// LinkedIn OAuth 2.0 Flow
router.get('/platforms/linkedin/oauth/initiate', intCtrl.initiateLinkedInOAuth);
router.post('/platforms/linkedin/oauth/callback', intCtrl.handleLinkedInCallback);

module.exports = router;

