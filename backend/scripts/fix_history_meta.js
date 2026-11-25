const dns = require('dns');
try { dns.setServers(['8.8.8.8', '1.1.1.1']); } catch (_) {}
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');
dotenv.config({ path: path.join(__dirname, '../.env') });

async function fixHistory() {
  await mongoose.connect(process.env.MONGODB_URI);
  const ApplicationStatusHistory = require('../src/models/ApplicationStatusHistory');
  await ApplicationStatusHistory.updateMany(
    { newStatus: 'Archived', notes: /Archived legacy exploratory test record/ },
    { $set: { previousStatus: 'Applied' } }
  );
  console.log('Fixed ApplicationStatusHistory previousStatus to Applied');
  await mongoose.disconnect();
}
fixHistory().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });

