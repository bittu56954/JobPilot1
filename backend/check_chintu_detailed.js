const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const mongoose = require('mongoose');
require('dotenv').config();

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const App = mongoose.model('App', new mongoose.Schema({ jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job' } }, { strict: false }), 'applications');
  const Job = mongoose.model('Job', new mongoose.Schema({}, { strict: false }), 'jobs');

  const apps = await App.find({
    userId: new mongoose.Types.ObjectId('6ade355498b2a11604d29ad4'),
    createdAt: { $gte: new Date('2026-11-21T12:00:00Z') }
  }).sort({ createdAt: 1 }).populate('jobId');

  console.log(`Total apps for chintu from 12:00 UTC: ${apps.length}`);
  for (const a of apps) {
    console.log(`${a.createdAt.toISOString()} | Status: ${a.status} | Score: ${a.matchScore}% | Job: ${a.jobId?.title} at ${a.jobId?.company} | Notes: ${a.notes?.slice(0, 40)}`);
  }

  process.exit(0);
}

run().catch(e => { console.error(e); process.exit(1); });
