const mongoose = require('mongoose');
require('dotenv').config({ path: 'backend/.env' });

async function verifyExternal() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/jobpilot_ai');
  const Application = mongoose.model('Application', new mongoose.Schema({}, { strict: false }));
  const Job = mongoose.model('Job', new mongoose.Schema({}, { strict: false }));

  const appliedApps = await Application.find({ status: 'Applied — Verified' }).sort({ updatedAt: -1 }).limit(10);
  console.log(`=== RECENT APPLIED — VERIFIED JOBS (${appliedApps.length}) ===`);
  for (const app of appliedApps) {
    const job = await Job.findById(app.jobId);
    console.log({
      title: job ? job.title : 'N/A',
      company: job ? job.company : 'N/A',
      appliedUrl: app.appliedUrl,
      notes: app.notes,
      referenceId: app.externalReferenceId,
      appliedAt: app.submissionTimestamp || app.updatedAt
    });
  }

  const actionApps = await Application.find({ status: 'Requires User Action' }).sort({ updatedAt: -1 }).limit(5);
  console.log(`\n=== RECENT REQUIRES USER ACTION JOBS (${actionApps.length}) ===`);
  for (const app of actionApps) {
    const job = await Job.findById(app.jobId);
    console.log({
      title: job ? job.title : 'N/A',
      company: job ? job.company : 'N/A',
      notes: app.notes,
      appliedUrl: app.appliedUrl
    });
  }

  await mongoose.disconnect();
}
verifyExternal().catch(console.error);
