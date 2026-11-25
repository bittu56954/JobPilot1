const dns = require('dns');
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (_) {}

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config();

const mongoose = require('mongoose');
const connectDB = require('../src/config/db');
const naukriService = require('../src/services/providers/naukriService');
const User = require('../src/models/User');

async function triggerAgent() {
  console.log('[ContinuousRunner] Connecting to MongoDB...');
  await connectDB();
  
  // Find target user from command line argument OR find all users with naukri connected
  const targetEmail = process.argv[2] || process.env.ACTIVE_RUNNER_EMAIL;
  let user = null;
  if (targetEmail) {
    user = await User.findOne({ email: targetEmail });
  }

  if (!user) {
    // Pick the most recently active or logged-in user with an active connection
    const JobPlatformConnection = require('../src/models/JobPlatformConnection');
    const activeConn = await JobPlatformConnection.findOne({ platformKey: 'naukri', authorizationStatus: 'connected' }).sort({ lastUpdated: -1 });
    if (activeConn) {
      user = await User.findById(activeConn.userId);
    }
  }

  if (!user) {
    user = await User.findOne().sort({ updatedAt: -1 });
  }

  if (!user) {
    console.error('[ContinuousRunner] No user found in database!');
    process.exit(1);
  }
  
  console.log(`[ContinuousRunner] Initializing continuous background runner for active user: ${user.name} (${user.email} - ${user._id})`);
  
  try {
    await naukriService.startContinuousRunner(user._id, {
      durationHours: 5,
      maxJobsPerCycle: 10,
    });
    console.log('[ContinuousRunner] 5-hour continuous run completed successfully.');
  } catch (err) {
    console.error('[ContinuousRunner] Runner encountered error:', err.message);
  }
}

triggerAgent();
