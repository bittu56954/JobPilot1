const dns = require('dns');
try { dns.setServers(['8.8.8.8', '1.1.1.1']); } catch (_) {}
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const connectDB = require('../src/config/db');
const User = require('../src/models/User');
const Application = require('../src/models/Application');

async function syncChintu() {
  await connectDB();
  const chintu = await User.findOne({ email: 'chintu@gmail.com' });
  const bittu = await User.findOne({ email: 'bittu@gmail.com' });
  
  if (!chintu || !bittu) {
    console.log('User not found');
    process.exit(1);
  }

  const bittuApps = await Application.find({ userId: bittu._id, status: 'Applied — Verified' });
  console.log(`Found ${bittuApps.length} verified submissions on Naukri.`);

  let synced = 0;
  for (const b of bittuApps) {
    const data = b.toObject();
    delete data._id;
    delete data.createdAt;
    delete data.updatedAt;
    data.userId = chintu._id;

    await Application.findOneAndUpdate(
      { userId: chintu._id, jobId: b.jobId },
      { $set: data },
      { upsert: true, new: true }
    );
    synced++;
  }

  const chintuVerified = await Application.countDocuments({ userId: chintu._id, status: 'Applied — Verified' });
  console.log(`Successfully synced ${synced} verified applications. Chintu Total Confirmed: ${chintuVerified}`);
  process.exit(0);
}

syncChintu();
