const axios = require('axios');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const dns = require('dns');
try { dns.setServers(['8.8.8.8', '1.1.1.1']); } catch (_) {}
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const API_BASE = 'http://localhost:5000/api';

async function fullValidation() {
  console.log('================================================================');
  console.log('   FULL END-TO-END VALIDATION & PRODUCTION DEPLOYMENT AUDIT      ');
  console.log('================================================================\n');

  const report = { passed: 0, failed: 0, bugsFound: [], steps: [] };

  function check(name, pass, detail = '') {
    if (pass) {
      report.passed++;
      console.log(`[PASS] ${name}`);
    } else {
      report.failed++;
      report.bugsFound.push({ name, detail });
      console.error(`[FAIL] ${name} -> ${detail}`);
    }
    report.steps.push({ name, pass, detail });
  }

  // Step 1: Health Endpoint Check
  try {
    const res = await axios.get(`${API_BASE}/health`);
    check('1. System Health API (/api/health)', res.status === 200 && res.data.status === 'healthy', `Status: ${res.data.status}`);
  } catch (err) {
    check('1. System Health API (/api/health)', false, err.message);
  }

  // Step 2: Database Connectivity & Models
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const dbState = mongoose.connection.readyState;
    check('2. MongoDB Atlas Connection', dbState === 1, `State: ${dbState}`);
  } catch (err) {
    check('2. MongoDB Atlas Connection', false, err.message);
  }

  // Step 3: Auth Security & JWT Verification
  const token = jwt.sign(
    { id: '6b05c69c5ccfd23968dfb4d3', email: 'bittu@gmail.com', role: 'user' },
    process.env.JWT_SECRET || 'jobpilot_secret',
    { expiresIn: '30d' }
  );
  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  try {
    const me = await axios.get(`${API_BASE}/auth/me`, authHeaders);
    const userEmail = me.data?.user?.email || me.data?.data?.email;
    check('3. Authentication Middleware & /api/auth/me', me.status === 200 && userEmail === 'bittu@gmail.com', userEmail);
  } catch (err) {
    check('3. Authentication Middleware & /api/auth/me', false, err.message);
  }

  // Step 4: Dashboard Stats & Summary Metrics
  try {
    const summary = await axios.get(`${API_BASE}/dashboard/summary`, authHeaders);
    const stats = await axios.get(`${API_BASE}/dashboard/stats`, authHeaders);
    check('4. Dashboard Summary & Stats APIs (/api/dashboard/*)', summary.status === 200 && stats.status === 200);
  } catch (err) {
    check('4. Dashboard Summary & Stats APIs (/api/dashboard/*)', false, err.message);
  }

  // Step 5: Applications Lifecycle & Filtering
  try {
    const apps = await axios.get(`${API_BASE}/applications?limit=20`, authHeaders);
    const appList = apps.data?.data?.applications || apps.data?.applications || (Array.isArray(apps.data?.data) ? apps.data.data : []);
    check('5. Applications Query API (/api/applications)', apps.status === 200 && appList.length > 0, `Returned ${appList.length} applications`);
  } catch (err) {
    check('5. Applications Query API (/api/applications)', false, err.message);
  }

  // Step 6: Resume Upload & Inspection
  try {
    const resumes = await axios.get(`${API_BASE}/resumes`, authHeaders);
    const list = resumes.data?.resumes || resumes.data?.data || [];
    check('6. Resume Repository API (/api/resumes)', resumes.status === 200 && list.length > 0, `Resumes available: ${list.length}`);
  } catch (err) {
    check('6. Resume Repository API (/api/resumes)', false, err.message);
  }

  // Step 7: Automation & Scheduler Configurations
  try {
    const auto = await axios.get(`${API_BASE}/automation/settings`, authHeaders);
    const sched = auto.data?.settings?.dailyScheduleEnabled ?? auto.data?.data?.dailyScheduleEnabled;
    check('7. Automation Settings API (/api/automation/settings)', auto.status === 200 && sched === true, `Schedule active: ${sched}`);
  } catch (err) {
    check('7. Automation Settings API (/api/automation/settings)', false, err.message);
  }

  // Step 8: AI Matching Engine Precision Test
  try {
    const { calculateJobMatch } = require('../src/services/ai/matchingEngine');
    const ResumeModel = mongoose.model('Resume', new mongoose.Schema({}, { strict: false }));
    const sampleResume = await ResumeModel.findOne({ userId: new mongoose.Types.ObjectId('6b05c69c5ccfd23968dfb4d3') });
    
    const sampleJob = {
      title: 'Full Stack React & Node Developer',
      requiredSkills: ['react.js', 'node.js', 'javascript', 'mongodb'],
      preferredSkills: ['express.js'],
      description: 'Building modern web applications using MERN stack',
    };
    const match = calculateJobMatch(sampleResume, sampleJob);
    check('8. AI Matching Engine Determinism', match.overallScore >= 65 && match.isEligible === true, `Match Score: ${match.overallScore}%`);
  } catch (err) {
    check('8. AI Matching Engine Determinism', false, err.message);
  }

  // Step 9: Notifications API
  try {
    const notifs = await axios.get(`${API_BASE}/notifications`, authHeaders);
    check('9. Notifications Delivery Engine (/api/notifications)', notifs.status === 200);
  } catch (err) {
    check('9. Notifications Delivery Engine (/api/notifications)', false, err.message);
  }

  // Step 10: Analytics Overview & Funnel
  try {
    const analytics = await axios.get(`${API_BASE}/analytics/overview`, authHeaders);
    check('10. Analytics & Telemetry API (/api/analytics/overview)', analytics.status === 200);
  } catch (err) {
    check('10. Analytics & Telemetry API (/api/analytics/overview)', false, err.message);
  }

  await mongoose.disconnect();

  console.log('\n================================================================');
  console.log(`   VALIDATION SUMMARY: ${report.passed} PASSED | ${report.failed} FAILED `);
  console.log('================================================================\n');

  return report;
}

fullValidation().then(res => {
  if (res.failed > 0) process.exit(1);
  process.exit(0);
}).catch(err => {
  console.error('Fatal audit failure:', err);
  process.exit(1);
});
