const dns = require('dns');
try { dns.setServers(['8.8.8.8', '1.1.1.1']); } catch(e){}

const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const Application = require('../src/models/Application');

async function fixStatus() {
  await mongoose.connect(process.env.MONGODB_URI);
  const result = await Application.updateMany(
    { notes: /company career site|employer career portal/i },
    { $set: { status: 'Requires User Action', notes: 'External company site. Direct employer link preserved for candidate.' } }
  );
  console.log('Fixed application statuses:', result);
  await mongoose.disconnect();
}

fixStatus().catch(console.error);
