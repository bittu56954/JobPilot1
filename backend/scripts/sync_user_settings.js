const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const AutomationSettings = require('../src/models/AutomationSettings');

async function updateSettings() {
  await mongoose.connect(process.env.MONGODB_URI);
  await AutomationSettings.findOneAndUpdate(
    { userId: '6aeb8df0126e06485db9566a' },
    {
      $set: {
        naukriEnabled: true,
        isEnabled: true,
        isPaused: false,
        automationStatus: 'Running',
        statusMessage: 'Continuous Auto-Apply active (5-hour window). Applying real profile to matching jobs.',
        naukriSearchKeywords: 'Project Manager',
        preferredJobTitles: ['Project Manager']
      }
    }
  );
  console.log('AutomationSettings updated successfully');
  process.exit(0);
}

updateSettings();
