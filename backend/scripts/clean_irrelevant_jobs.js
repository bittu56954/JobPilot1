const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectDB = require('../src/config/db');

async function cleanJobs() {
  await connectDB();
  const Job = require('../src/models/Job');
  const Application = require('../src/models/Application');

  const activeApps = await Application.find({}).distinct('jobId');

  const irrelevantQuery = {
    _id: { $nin: activeApps },
    $or: [
      { title: { $regex: /dentist|accountant|diversity|sales|recruiter|financial analyst|account executive|investigator/i } }
    ]
  };

  const res = await Job.deleteMany(irrelevantQuery);
  console.log('✓ Removed irrelevant non-developer positions:', res.deletedCount);
  const remaining = await Job.countDocuments();
  console.log('✓ Remaining real verified tech jobs in DB:', remaining);
  process.exit(0);
}

cleanJobs().catch((err) => {
  console.error(err);
  process.exit(1);
});

