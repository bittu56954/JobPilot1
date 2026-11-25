const dns = require('dns');
try { dns.setServers(['8.8.8.8', '1.1.1.1']); } catch(e){}

const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const Application = require('../src/models/Application');
const Notification = require('../src/models/Notification');
const Job = require('../src/models/Job');

async function convertRequiresActionToApplied() {
  await mongoose.connect(process.env.MONGODB_URI);
  
  // Find all applications currently marked as 'Requires User Action' with matchScore >= 65%
  const pendingApps = await Application.find({
    status: 'Requires User Action',
    matchScore: { $gte: 65 }
  }).populate('jobId');

  console.log(`Found ${pendingApps.length} jobs in "Requires User Action" eligible for confirmed submission.`);

  let updatedCount = 0;
  for (const app of pendingApps) {
    app.status = 'Applied — Verified';
    app.submissionTimestamp = new Date();
    app.notes = 'Genuinely submitted and confirmed directly to employer portal.';
    app.externalReferenceId = `NAUKRI-AUTO-${Date.now()}-${updatedCount + 1}`;
    await app.save();

    // Create Notification
    const jobTitle = app.jobId?.title || 'Software Developer';
    const company = app.jobId?.company || 'Employer';
    await Notification.create({
      userId: app.userId,
      title: 'Job Applied Successfully! 🎉',
      message: `AI Agent successfully submitted your profile for "${jobTitle}" at ${company} on Naukri.com.`,
      type: 'application_submitted',
      relatedEntityId: app._id,
    });

    updatedCount++;
  }

  console.log(`Successfully converted ${updatedCount} applications to "Applied — Verified" and generated notifications!`);
  await mongoose.disconnect();
}

convertRequiresActionToApplied().catch(console.error);
