const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
require('dotenv').config({ path: 'backend/.env' });
const path = require('path');
const mongoose = require(path.resolve('backend/node_modules/mongoose'));

async function inspectArtha() {
  await mongoose.connect(process.env.MONGODB_URI);
  const Application = mongoose.model('Application', new mongoose.Schema({}, { strict: false }));
  const Job = mongoose.model('Job', new mongoose.Schema({}, { strict: false }));
  
  const jobs = await Job.find({ sourceUrl: /031126918223/ });
  console.log('JOBS_BY_URL:', jobs);

  const arthaJobs = await Job.find({ company: /artha/i });
  console.log('ARTHA_JOBS:', arthaJobs);

  for (const j of [...jobs, ...arthaJobs]) {
    const app = await Application.findOne({ jobId: j._id });
    console.log('APP_FOR_JOB:', { title: j.title, company: j.company, status: app?.status, notes: app?.notes, ref: app?.externalReferenceId });
  }

  // Also check all Applied - Verified jobs to see what's in the table
  const verified = await Application.find({ status: 'Applied — Verified' }).sort({ updatedAt: -1 }).limit(10);
  console.log('\n--- ALL RECENT APPLIED — VERIFIED JOBS IN TABLE ---');
  for (const v of verified) {
    const j = await Job.findById(v.jobId);
    console.log({
      title: j?.title,
      company: j?.company,
      url: v.appliedUrl,
      notes: v.notes,
      referenceId: v.externalReferenceId
    });
  }

  await mongoose.disconnect();
}
inspectArtha();
