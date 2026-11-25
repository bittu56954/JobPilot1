const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

async function checkUserStatus() {
  await mongoose.connect(process.env.MONGODB_URI);
  const User = mongoose.model('User', new mongoose.Schema({}, { strict: false }));
  const Auto = mongoose.model('AutomationSettings', new mongoose.Schema({}, { strict: false }));
  const user = await User.findOne({ email: 'bittu@gmail.com' });
  const settings = await Auto.findOne({ userId: user._id });
  console.log('USER_SETTINGS:', {
    email: user.email,
    isEnabled: settings?.isEnabled,
    isPaused: settings?.isPaused,
    dailyScheduleEnabled: settings?.dailyScheduleEnabled,
    naukriEnabled: settings?.naukriEnabled,
    automationStatus: settings?.automationStatus,
    statusMessage: settings?.statusMessage,
    todaySubmittedApplications: settings?.todaySubmittedApplications,
    nextScheduledRun: settings?.nextScheduledRun,
    lastExecutionTime: settings?.lastExecutionTime
  });
  await mongoose.disconnect();
}

checkUserStatus().then(() => process.exit(0)).catch(err => {
  console.error(err);
  process.exit(1);
});
