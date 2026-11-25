const express = require('express');
const router = express.Router();

const authRoutes = require('./authRoutes');               // API-001 - API-010
const preferenceRoutes = require('./preferenceRoutes');   // API-011 - API-020
const resumeRoutes = require('./resumeRoutes');           // API-021 - API-030
const jobRoutes = require('./jobRoutes');                 // API-031 - API-040
const matchingRoutes = require('./matchingRoutes');       // API-041 - API-050
const applicationRoutes = require('./applicationRoutes'); // API-051 - API-060
const automationRoutes = require('./automationRoutes');   // API-061 - API-070
const dashboardRoutes = require('./dashboardRoutes');     // API-071 - API-080
const notificationRoutes = require('./notificationRoutes'); // API-081 - API-090
const integrationRoutes = require('./integrationRoutes'); // API-091 - API-100
const analyticsRoutes = require('./analyticsRoutes');
const billingRoutes = require('./billingRoutes');         // API-104 - API-108
const naukriRoutes = require('./naukriRoutes');

// Mount API modules under centralized router
router.use('/auth', authRoutes);
router.use('/preferences', preferenceRoutes);
router.use('/resumes', resumeRoutes);
router.use('/jobs', jobRoutes);
router.use('/matches', matchingRoutes);
router.use('/applications', applicationRoutes);
router.use('/automation', automationRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/notifications', notificationRoutes);
router.use('/integrations', integrationRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/billing', billingRoutes);
router.use('/naukri', naukriRoutes);

module.exports = router;
