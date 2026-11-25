const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const mongoose = require('mongoose');
require('dotenv').config();

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const Application = mongoose.model('Application', new mongoose.Schema({ jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job' } }, { strict: false }), 'applications');
  const Job = mongoose.model('Job', new mongoose.Schema({}, { strict: false }), 'jobs');
  const User = mongoose.model('User', new mongoose.Schema({}, { strict: false }), 'users');

  const user = await User.findOne({ email: 'chintu@gmail.com' });
  const apps = await Application.find({ userId: user._id, status: 'Applied — Verified', createdAt: { $gte: new Date('2026-11-21T00:00:00Z') } }).populate('jobId').limit(10);

  console.log(`Chintu verified apps today: ${apps.length}`);
  for (const a of apps) {
    console.log(`- ${a.jobId?.title} at ${a.jobId?.company} | Score: ${a.matchScore}% | Source: ${a.jobId?.source}`);
  }

  process.exit(0);
}

run().catch(e => { console.error(e); process.exit(1); });
