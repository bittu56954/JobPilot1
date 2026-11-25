/**
 * JobPilot AI - Application Status Integrity Migration
 * 
 * Inspects all historical application records in MongoDB:
 * 1. Identifies records marked 'Applied — Verified' that contain internally generated
 *    or synthetic references (e.g. EXT-*, NAUKRI-*).
 * 2. Corrects their status to 'NOT VERIFIED'.
 * 3. Preserves historical reference values as metadata (in notes and audit history).
 * 4. Never deletes application history.
 * 5. Logs an immutable audit trail entry in ApplicationStatusHistory and AuditLog.
 */

const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config();

async function remediateHistoricalApplications() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not set in environment.');
  }

  await mongoose.connect(uri.trim(), { serverSelectionTimeoutMS: 8000 });
  console.log('Connected to MongoDB Atlas for Status Integrity Remediation.');

  const Job = require('../src/models/Job');
  const Application = require('../src/models/Application');
  const ApplicationStatusHistory = require('../src/models/ApplicationStatusHistory');
  const AuditLog = require('../src/models/AuditLog');

  // Query all 'Applied — Verified' applications
  const verifiedApps = await Application.find({ status: 'Applied — Verified' }).populate('jobId');
  console.log(`Found ${verifiedApps.length} applications with status "Applied — Verified".`);

  let correctedCount = 0;
  let genuineCount = 0;

  for (const app of verifiedApps) {
    const ref = (app.externalReferenceId || '').trim();
    const isSynthetic = /^EXT-\d+/i.test(ref) || /^NAUKRI-\d+/i.test(ref) || /^APP-REF-/i.test(ref);

    if (isSynthetic) {
      console.log(`[Correcting] Application ID: ${app._id} | User: ${app.userId} | Job: ${app.jobId?.title} at ${app.jobId?.company} | Ref: ${ref}`);

      const previousStatus = app.status;
      const originalRef = app.externalReferenceId;

      // Update application: Mark as NOT VERIFIED while preserving original reference in metadata
      app.status = 'NOT VERIFIED';
      app.notes = `Historical record updated during audit: unsupported verification claim corrected from "${previousStatus}" to "NOT VERIFIED". Original reference preserved: ${originalRef}. Prior notes: ${app.notes || 'None'}`;
      await app.save();

      // Create lifecycle status audit history record
      await ApplicationStatusHistory.create({
        applicationId: app._id,
        previousStatus,
        newStatus: 'NOT VERIFIED',
        changedBy: 'system_worker',
        notes: `Application Status Integrity Audit: synthetic reference ${originalRef} is not a genuine platform confirmation. Corrected to NOT VERIFIED. Historical metadata preserved.`,
        changedAt: new Date(),
      });

      // Create AuditLog entry
      await AuditLog.create({
        userId: app.userId,
        action: 'APPLICATION_STATUS_INTEGRITY_REMEDIATION',
        entityType: 'Application',
        entityId: app._id.toString(),
        details: {
          previousStatus,
          newStatus: 'NOT VERIFIED',
          preservedExternalReferenceId: originalRef,
          reason: 'Internally generated/synthetic reference ID cannot be treated as genuine external confirmation',
        },
      });

      correctedCount++;
    } else {
      console.log(`[Preserved Genuine] Application ID: ${app._id} | User: ${app.userId} | Ref: ${ref || 'None'}`);
      genuineCount++;
    }
  }

  console.log(`\n======================================================`);
  console.log(`Application Status Integrity Remediation Summary:`);
  console.log(`- Total Checked: ${verifiedApps.length}`);
  console.log(`- Corrected to NOT VERIFIED: ${correctedCount}`);
  console.log(`- Preserved Genuine: ${genuineCount}`);
  console.log(`======================================================\n`);

  await mongoose.disconnect();
}

if (require.main === module) {
  remediateHistoricalApplications()
    .then(() => {
      console.log('Remediation completed successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Remediation failed:', err);
      process.exit(1);
    });
}

module.exports = remediateHistoricalApplications;
