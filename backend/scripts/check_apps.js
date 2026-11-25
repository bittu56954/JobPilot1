const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const mongoose = require('mongoose');
require('dotenv').config();
const Application = require('../src/models/Application');
require('../src/models/Job');

async function checkApps() {
  await mongoose.connect(process.env.MONGODB_URI);
  const all = await Application.find({}).sort({ updatedAt: -1 }).populate('jobId');
  console.log('Total Application docs in DB:', all.length);
  const byStatus = {};
  all.forEach(a => {
    byStatus[a.status] = (byStatus[a.status] || 0) + 1;
  });
  console.log('Application Counts by Status:', byStatus);
  console.log('\nTop 10 Most Recent Applications:');
  all.slice(0, 10).forEach(a => {
    console.log(a.jobId?.company, '|', a.jobId?.title, '| Status:', a.status, '| Match:', a.matchScore, '| Notes:', a.notes, '| Time:', a.updatedAt);
  });
  process.exit(0);
}

checkApps();
