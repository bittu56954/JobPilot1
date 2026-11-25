const dns = require('dns');
try { dns.setServers(['8.8.8.8', '1.1.1.1']); } catch (_) {}
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');
dotenv.config({ path: path.join(__dirname, '../.env') });

async function fix() {
  await mongoose.connect(process.env.MONGODB_URI);
  const Application = mongoose.model('Application', new mongoose.Schema({}, { strict: false }));
  await Application.updateMany(
    { _id: { $in: ['6ae48fc9f75e9bb7b982a49d', '6ae48fd6f75e9bb7b982a4a2', '6ae496d95ab5104b99a4d651'] } },
    { $set: { originalStatusBeforeArchival: 'Applied' } }
  );
  console.log('Successfully set originalStatusBeforeArchival to Applied');
  await mongoose.disconnect();
}
fix().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });

