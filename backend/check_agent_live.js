const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
const connectDB = require('./src/config/db');
require('./src/models/Job');
require('./src/models/Application');
require('./src/models/AutomationSettings');
require('./src/models/JobPlatformConnection');
const mongoose = require('mongoose');

async function check() {
  await connectDB();
  const Application = mongoose.model('Application');
  const AutomationSettings = mongoose.model('AutomationSettings');
  const JobPlatformConnection = mongoose.model('JobPlatformConnection');

  const conns = await JobPlatformConnection.find().lean();
  const settings = await AutomationSettings.find().lean();
  const totalApps = await Application.countDocuments();
  const verifiedApps = await Application.countDocuments({ status: 'Applied — Verified' });
  const recentApps = await Application.find()
    .sort({ createdAt: -1 })
    .limit(5)
    .populate('jobId')
    .lean();

  console.log('=== REAL TIME AGENT STATUS ===');
  console.log('Connections:', conns.map(c => ({ status: c.authorizationStatus, user: c.naukriAccountIdentifier })));
  console.log('Settings:', settings.map(s => ({
    naukriEnabled: s.naukriEnabled,
    status: s.automationStatus,
    statusMsg: s.statusMessage,
    todayDiscovered: s.todayJobsDiscovered,
    todayApplied: s.todaySubmittedApplications,
    lastExec: s.lastExecutionTime
  })));
  console.log({ totalApps, verifiedApps });
  console.log('Recent 5 Apps:');
  recentApps.forEach(a => {
    console.log(`- ${a.jobId?.title} at ${a.jobId?.company} | Status: ${a.status} | Ref: ${a.externalReferenceId || 'None'} | Notes: ${a.notes?.slice(0, 50)}`);
  });
  process.exit(0);
}
check().catch(e => { console.error(e); process.exit(1); });
