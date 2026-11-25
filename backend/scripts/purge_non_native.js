const dns = require('dns');
try { dns.setServers(['8.8.8.8', '1.1.1.1']); } catch(e){}

const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const Application = require('../src/models/Application');

async function purgeNonNative() {
  await mongoose.connect(process.env.MONGODB_URI);
  // Delete all applications that were external redirects or skipped or requires action
  const res = await Application.deleteMany({
    status: { $in: ['Requires User Action', 'Skipped', 'Submission Failed'] }
  });
  console.log('Purged non-native / skipped applications:', res);
  await mongoose.disconnect();
}

purgeNonNative().catch(console.error);
