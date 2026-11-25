const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const mongoose = require('mongoose');
require('dotenv').config();

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const Application = mongoose.model('Application', new mongoose.Schema({}, { strict: false }), 'applications');
  const User = mongoose.model('User', new mongoose.Schema({ email: String, name: String }, { strict: false }), 'users');

  const today = new Date('2026-11-21T00:00:00.000Z');
  const todayApps = await Application.find({ createdAt: { $gte: today } }).lean();
  console.log(`Applications created today (since 2026-11-21): ${todayApps.length}`);

  const userCounts = {};
  for (const a of todayApps) {
    const uId = String(a.userId);
    userCounts[uId] = userCounts[uId] || { total: 0, applied: 0, skipped: 0, requiresAction: 0 };
    userCounts[uId].total++;
    if (a.status === 'Applied — Verified') userCounts[uId].applied++;
    else if (a.status === 'Skipped') userCounts[uId].skipped++;
    else userCounts[uId].requiresAction++;
  }

  for (const [uId, counts] of Object.entries(userCounts)) {
    const user = await User.findById(uId);
    console.log(`User: ${user?.email} (${uId}):`, counts);
  }

  process.exit(0);
}

run().catch(e => { console.error(e); process.exit(1); });
