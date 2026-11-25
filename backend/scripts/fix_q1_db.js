const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

async function fixQ1() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  const Job = mongoose.model('Job', new mongoose.Schema({}, { strict: false }));
  const Application = mongoose.model('Application', new mongoose.Schema({}, { strict: false }));

  const q1Jobs = await Job.find({ company: { $regex: /Q1 Technologies/i } });
  console.log(`Found ${q1Jobs.length} Q1 job(s)`);

  for (const job of q1Jobs) {
    const updated = await Application.updateMany(
      { jobId: job._id },
      {
        $set: {
          status: 'Requires User Action',
          notes: 'Job requires 10-15 years experience (Candidate has 1 year). Button remained Apply on Naukri.',
          updatedAt: new Date()
        }
      }
    );
    console.log(`Updated applications for job ${job._id}:`, updated);
  }

  await mongoose.disconnect();
  console.log('Done');
}

fixQ1().then(() => process.exit(0)).catch((err) => {
  console.error(err);
  process.exit(1);
});
