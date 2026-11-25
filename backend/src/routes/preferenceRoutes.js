const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const prefCtrl = require('../controllers/preferenceController');

router.use(protect);

// API-011: Get user profile details
router.get('/profile', prefCtrl.getUserProfile);

// API-012: Update user profile details
router.put('/profile', prefCtrl.updateUserProfile);

// API-013: Get job preferences (both / and /job-preferences supported)
router.get('/', prefCtrl.getPreferences);
router.get('/job-preferences', prefCtrl.getPreferences);

// API-014: Update job preferences (both / and /job-preferences supported)
router.put('/', prefCtrl.updatePreferences);
router.put('/job-preferences', prefCtrl.updatePreferences);

// API-015: Reset preferences to system defaults
router.post('/job-preferences/reset', prefCtrl.resetPreferences);

// API-016: Get target skills list
router.get('/target-skills', prefCtrl.getTargetSkills);

// API-017: Add target skill
router.post('/target-skills', prefCtrl.addTargetSkill);

// API-018: Remove target skill
router.delete('/target-skills/:skill', prefCtrl.removeTargetSkill);

// API-019: Get excluded companies list
router.get('/excluded-companies', prefCtrl.getExcludedCompanies);

// API-020: Toggle excluded company
router.post('/excluded-companies/toggle', prefCtrl.toggleExcludedCompany);

module.exports = router;
