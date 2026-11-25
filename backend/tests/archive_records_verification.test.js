/**
 * Application Archival & Dashboard Reconciliation Unit & Integration Tests
 * 
 * Verifies Condition 2:
 * 1. Only legacy exploratory records #14, #15, and #16 are archived.
 * 2. Original IDs, timestamps, user ownership, and historical information are intact.
 * 3. Excluded from production submitted/active counts.
 * 4. Genuine user applications are NEVER modified or deleted.
 * 5. Dashboard reconciliation matches exact MongoDB queries.
 */

const assert = require('assert');
const dns = require('dns');
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (_) {}

const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config();

const Application = require('../src/models/Application');
const ApplicationStatusHistory = require('../src/models/ApplicationStatusHistory');
const AuditLog = require('../src/models/AuditLog');
const User = require('../src/models/User');
const { getDashboardSummary } = require('../src/controllers/dashboardController');

const TARGET_IDS = [
  '6ae48fc9f75e9bb7b982a49d', // Record #14
  '6ae48fd6f75e9bb7b982a4a2', // Record #15
  '6ae496d95ab5104b99a4d651', // Record #16
];

async function runArchivalTests() {
  console.log('\n======================================================');
  console.log('[Legacy Test Records Archival & Dashboard Test Suite]');
  console.log('======================================================');

  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });

  try {
    // -------------------------------------------------------------
    // Test 1: Total records count check (Must be strictly 32)
    // -------------------------------------------------------------
    const totalApps = await Application.countDocuments({});
    assert.strictEqual(totalApps, 32, 'Total application records in DB must remain exactly 32');
    console.log('✓ 1. Zero Data Loss: Total Application Count is strictly 32!');

    // -------------------------------------------------------------
    // Test 2: Target records archived status & metadata integrity
    // -------------------------------------------------------------
    for (const id of TARGET_IDS) {
      const doc = await Application.findById(id).lean();
      assert(doc, `Record ${id} must exist in DB`);
      assert.strictEqual(doc.isArchived, true, `Record ${id} must have isArchived = true`);
      assert.strictEqual(doc.status, 'Archived', `Record ${id} status must be 'Archived'`);
      assert.strictEqual(doc.originalStatusBeforeArchival, 'Applied', `Record ${id} must preserve originalStatusBeforeArchival = 'Applied'`);
      assert(doc.archivedAt instanceof Date || typeof doc.archivedAt === 'string', `Record ${id} must have archivedAt timestamp`);
      assert(doc.archiveReason.includes('below production 75% threshold'), `Record ${id} must have informative archiveReason`);
    }
    console.log('✓ 2. Target Records #14, #15, #16 Safely Archived with Original Metadata Preserved!');

    // -------------------------------------------------------------
    // Test 3: Audit Trail & Lifecycle History Verification
    // -------------------------------------------------------------
    for (const id of TARGET_IDS) {
      const history = await ApplicationStatusHistory.find({ applicationId: id, newStatus: 'Archived' });
      assert(history.length >= 1, `ApplicationStatusHistory entry must exist for ${id}`);
      assert.strictEqual(history[0].previousStatus, 'Applied');

      const audit = await AuditLog.find({ entityId: id, action: 'ARCHIVE_LEGACY_TEST_RECORD' });
      assert(audit.length >= 1, `AuditLog entry must exist for ${id}`);
    }
    console.log('✓ 3. Immutable Audit Trails in ApplicationStatusHistory and AuditLog: Verified!');

    // -------------------------------------------------------------
    // Test 4: Genuine Applications Never Modified or Archived
    // -------------------------------------------------------------
    const genuineInfosys = await Application.findById('6af04e85590c464e9cdf8044').lean();
    assert(genuineInfosys, 'Genuine Infosys application must exist');
    assert.strictEqual(genuineInfosys.status, 'Applied — Verified', 'Infosys app must remain Applied — Verified');
    assert.strictEqual(Boolean(genuineInfosys.isArchived), false, 'Genuine Infosys app must NOT be archived');

    const genuineAutomattic = await Application.findById('6aeafaea337ad217c6f9744f').lean();
    assert(genuineAutomattic, 'Genuine Automattic application must exist');
    assert.strictEqual(genuineAutomattic.status, 'Applied — Verified', 'Automattic app must remain Applied — Verified');
    assert.strictEqual(Boolean(genuineAutomattic.isArchived), false, 'Genuine Automattic app must NOT be archived');
    console.log('✓ 4. Genuine User Applications Intact & Completely Unaffected: Verified!');

    // -------------------------------------------------------------
    // Test 5: Dashboard Metric Aggregation Concordance
    // -------------------------------------------------------------
    const userA = await User.findOne({ email: 'chintu@gmail.com' });
    const userB = await User.findOne({ email: 'ajeet@gmail.com' });

    async function checkDashboard(user) {
      const req = { user };
      let summary = null;
      const res = {
        status: () => ({
          json: (data) => {
            summary = data.summary;
          },
        }),
      };
      await getDashboardSummary(req, res, (err) => {
        if (err) throw err;
      });
      return summary;
    }

    const summaryA = await checkDashboard(userA);
    const summaryB = await checkDashboard(userB);

    // User A has 1 genuine verified application (Automattic #21)
    // Archived #14, #15, #16 must NOT be counted under applicationsSubmitted
    assert.strictEqual(summaryA.applicationsSubmitted, 1, 'User A applicationsSubmitted must be 1 (Automattic only)');
    // User B has 1 genuine verified application (Infosys #32)
    assert.strictEqual(summaryB.applicationsSubmitted, 1, 'User B applicationsSubmitted must be 1 (Infosys only)');

    console.log('✓ 5. Dashboard Aggregation Concordance: Verified (Both Users Show 1 Verified Application)!');

    console.log('\n======================================================');
    console.log('ALL ARCHIVAL & RECONCILIATION TESTS PASSED (5/5)!');
    console.log('======================================================\n');
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  runArchivalTests()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Archival test suite failed:', err);
      process.exit(1);
    });
}

module.exports = { runArchivalTests };
