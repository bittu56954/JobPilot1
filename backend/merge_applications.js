const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const mongoose = require('mongoose');
require('dotenv').config();

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const App = mongoose.model('App', new mongoose.Schema({ jobId: mongoose.Schema.Types.ObjectId, userId: mongoose.Schema.Types.ObjectId }, { strict: false }), 'applications');
  
  const ankitId = new mongoose.Types.ObjectId('6b01901a98daac6c4a213eda');
  const chintuId = new mongoose.Types.ObjectId('6ade355498b2a11604d29ad4');

  // Find all applications of chintu
  const chintuApps = await App.find({ userId: chintuId });
  console.log(`Processing ${chintuApps.length} applications from previous account...`);

  let moved = 0;
  let updatedExisting = 0;

  for (const app of chintuApps) {
    const existing = await App.findOne({ userId: ankitId, jobId: app.jobId });
    if (existing) {
      // If chintu's app is Applied — Verified and ankit's is Skipped, update ankit's
      if (app.status === 'Applied — Verified' && existing.status !== 'Applied — Verified') {
        existing.status = app.status;
        existing.submissionTimestamp = app.submissionTimestamp;
        existing.appliedUrl = app.appliedUrl;
        existing.notes = app.notes;
        existing.matchScore = app.matchScore;
        await existing.save();
        updatedExisting++;
      }
      await App.deleteOne({ _id: app._id });
    } else {
      app.userId = ankitId;
      await app.save();
      moved++;
    }
  }

  console.log(`Merge complete! Moved: ${moved}, Updated: ${updatedExisting}`);

  const totalAnkit = await App.countDocuments({ userId: ankitId });
  const appliedAnkit = await App.countDocuments({ userId: ankitId, status: 'Applied — Verified' });
  console.log(`Current logged-in account (ankit@gmail.com): Total: ${totalAnkit}, Applied: ${appliedAnkit}`);

  process.exit(0);
}

run().catch(e => { console.error(e); process.exit(1); });
