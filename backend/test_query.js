const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const mongoose = require('mongoose');
require('dotenv').config();

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const Application = require('./src/models/Application');
  const Job = require('./src/models/Job');
  const Resume = require('./src/models/Resume');
  const User = require('./src/models/User');

  const user = await User.findOne({ email: 'chintu@gmail.com' });
  console.log('User found:', user?._id);

  const appliedQuery = await Application.find({
    userId: user._id,
    status: { $in: ['Applied — Verified', 'Applied'] }
  })
    .populate('jobId')
    .populate('resumeId')
    .sort({ createdAt: -1 });

  console.log('Query result count:', appliedQuery.length);
  if (appliedQuery.length > 0) {
    console.log('First application jobId populated:', appliedQuery[0].jobId);
    console.log('First application status:', appliedQuery[0].status);
    console.log('First application createdAt:', appliedQuery[0].createdAt);
  }

  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
