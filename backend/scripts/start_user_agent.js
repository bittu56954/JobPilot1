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
  
  // Find current active user
  const user = await User.findOne({ email: 'bittu@gmail.com' }) || await User.findOne().sort({ createdAt: -1 });
  if (!user) {
    console.error('[ContinuousRunner] No user found in database!');
    process.exit(1);
  }
  
  console.log(`[ContinuousRunner] Initializing 5-hour continuous silent background runner for: ${user.email} (${user._id})`);
  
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
