const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
const connectDB = require('./src/config/db');
require('./src/models/Job');
require('./src/models/Application');
const mongoose = require('mongoose');

async function check() {
  await connectDB();
  const Application = mongoose.model('Application');

  const apps = await Application.find({ status: { $in: ['Applied — Verified', 'Submitted'] } })
    .populate('jobId')
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();

  console.log('Sample verified applications:');
  apps.forEach(a => {
    console.log(`- ${a.jobId?.title} at ${a.jobId?.company} | Score: ${a.matchScore}% | Req Skills: ${a.jobId?.requiredSkills?.slice(0, 4)}`);
  });
  process.exit(0);
}
check().catch(console.error);
