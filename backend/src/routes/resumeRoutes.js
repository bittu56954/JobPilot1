const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const { protect } = require('../middleware/auth');
const resumeCtrl = require('../controllers/resumeController');

router.use(protect);

// API-021: Upload and parse new resume (both /upload and / supported)
router.post('/upload', upload.single('resume'), resumeCtrl.uploadResume);
router.post('/', upload.single('resume'), resumeCtrl.uploadResume);

// API-022: List user resumes
router.get('/', resumeCtrl.getResumes);

// API-023: Get resume by ID
router.get('/:id', resumeCtrl.getResumeById);

// API-024: Update resume parsed data (both /:id/parsed-data and /:id supported)
router.patch('/:id/parsed-data', resumeCtrl.updateResumeParsedData);
router.patch('/:id', resumeCtrl.updateResumeParsedData);

// API-025: Set default resume
router.post('/:id/set-default', resumeCtrl.setDefaultResume);

// API-026: Delete resume
router.delete('/:id', resumeCtrl.deleteResume);

// API-027: Re-parse existing resume
router.post('/:id/reparse', resumeCtrl.reparseResume);

// API-028: Get structured profile (ResumeProfile)
router.get('/:id/profile', resumeCtrl.getResumeProfile);

// API-029: Update structured profile
router.put('/:id/profile', resumeCtrl.updateResumeProfile);

// API-030: Download raw resume file
router.get('/:id/download', resumeCtrl.downloadResumeFile);

// API-030B: Preview raw resume file inline
router.get('/:id/preview', resumeCtrl.previewResumeFile);

module.exports = router;
