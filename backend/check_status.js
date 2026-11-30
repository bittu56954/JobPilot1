const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
const connectDB = require('./src/config/db');
const mongoose = require('mongoose');

async function check() {
  await connectDB();
  const User = mongoose.model('User', new mongoose.Schema({}, { strict: false }));
  const JobPlatformConnection = mongoose.model('JobPlatformConnection', new mongoose.Schema({}, { strict: false }));
  const Application = mongoose.model('Application', new mongoose.Schema({}, { strict: false }));
  const AutomationSettings = mongoose.model('AutomationSettings', new mongoose.Schema({}, { strict: false }));

  const users = await User.find({}, 'name email').lean();
  const conns = await JobPlatformConnection.find({}, 'platformKey authorizationStatus statusNotice naukriAccountIdentifier').lean();
  const settings = await AutomationSettings.find({}, 'naukriEnabled automationStatus todayJobsDiscovered todaySubmittedApplications').lean();
  const appCount = await Application.countDocuments();
  const recentApps = await Application.find({}, 'status notes applicationPlatform externalReferenceId createdAt').sort({ createdAt: -1 }).limit(10).lean();

  console.log(JSON.stringify({ users, conns, settings, appCount, recentApps }, null, 2));
  process.exit(0);
}
check().catch((err) => {
  console.error('Check failed:', err);
  process.exit(1);
});
