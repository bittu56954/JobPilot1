const dns = require('dns');
try { dns.setServers(['8.8.8.8', '1.1.1.1']); } catch(e){}

const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const AutomationSettings = require('../src/models/AutomationSettings');

async function fix() {
  await mongoose.connect(process.env.MONGODB_URI);
  const updateResult = await AutomationSettings.updateMany(
    {},
    { $set: { minMatchScore: 65, naukriEnabled: true } }
  );
  console.log('Updated AutomationSettings to 65%:', updateResult);
  await mongoose.disconnect();
}

fix().catch(console.error);
