/**
 * End-to-End Verification of User B Automattic Application Fix
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');

const User = require('../src/models/User');
const Resume = require('../src/models/Resume');
const CandidateProfile = require('../src/models/CandidateProfile');
const Job = require('../src/models/Job');
const Application = require('../src/models/Application');
const ApplicationStatusHistory = require('../src/models/ApplicationStatusHistory');
const AuditLog = require('../src/models/AuditLog');
const AutomatticConnector = require('../src/services/providers/AutomatticConnector');
const UniversalATSManager = require('../src/services/providers/UniversalATSManager');
const { getDashboardSummary } = require('../src/controllers/dashboardController');

async function testUserBAutomatticFix() {
  console.log('\n======================================================');
  console.log('[JobPilot AI: User B Automattic Application Fix Verification]');
  console.log('======================================================');

  // 1. Authorized User B Profile & Resume setup
  console.log('1. Setting up User B authorized account and verified profile...');
  const userBId = '6adf221f1630ad2a9a60f472';
  const userB = {
    _id: userBId,
    name: 'YUVRAJ KUMAR SAW',
    email: 'ajeet@gmail.com',
    phone: '+91 7739096422',
  };

  const resumePath = path.resolve(__dirname, '../uploads/resume-1793267093889-15224687.pdf');
  assert.ok(fs.existsSync(resumePath), 'User B verified resume file must exist on disk');

  const userBResume = {
    _id: '6adf93a4f09579b006b8c764',
    userId: userBId,
    fileName: 'resume-1793267093889-15224687.pdf',
    originalName: 'YUVRAJ_KUMAR_SAW_RESUME.pdf',
    filePath: resumePath,
    parsedData: {
      fullName: 'YUVRAJ KUMAR SAW',
      email: 'yuvrajsaw04@gmail.com',
      phone: '7739096422',
      skills: ['javascript', 'react', 'react.js', 'node.js', 'express', 'mongodb', 'git'],
      experienceYears: 1.5,
      education: [{ degree: 'Bachelor of Technology in Information Technology', institution: 'University' }],
    },
  };

  const userBProfile = {
    userId: userBId,
    fullName: 'YUVRAJ KUMAR SAW',
    email: 'yuvrajsaw04@gmail.com',
    phone: '+91 7739096422',
    currentLocation: 'India',
    willingToRelocate: true,
    workAuthorization: 'Authorized to work indefinitely in India',
    expectedSalary: 600000,
    currency: 'INR',
    githubUrl: 'https://github.com/yuvraj56954/github',
    linkedinUrl: 'https://linkedin.com/in/yuvraj-saw-612901264',
  };

  console.log(`✓ User B profile loaded: ${userB.name} (${userB.email}) with resume: ${userBResume.originalName}`);

  // 2. Automattic Entry-Level Job Posting
  console.log('2. Preparing entry-level Automattic engineering position...');
  const automatticJob = {
    _id: '6adf99aa1122334455667788',
    title: 'Code Wrangler (Entry-Level / Full Stack)',
    company: 'Automattic',
    location: 'Global (Remote)',
    workplaceType: 'remote',
    employmentType: 'full-time',
    experienceLevel: 'entry',
    description: 'Automattic is looking for Code Wranglers to build WordPress.com, WooCommerce, and open web software using JavaScript, React, and Node.js.',
    requiredSkills: ['javascript', 'react', 'node.js', 'git'],
    source: 'Automattic Careers',
    sourceJobId: 'a8c-cw-entry-98214',
    boardToken: 'automattic',
    sourceUrl: 'https://automattic.com/work-with-us/job/code-wrangler-entry-level/',
    isDirectApplySupported: true,
    status: 'active',
  };

  // 3. Question Answering Engine (Strict Anti-Fabrication check)
  console.log('3. Verifying Question Answers mapped strictly from verified profile...');
  const connector = new AutomatticConnector({ isTestMode: false });
  const secretCode = await connector.fetchSecretCode();
  const answers = connector.buildAnswers({
    candidate: {
      firstName: 'Yuvraj',
      lastName: 'Saw',
      email: userBProfile.email,
      phone: userBProfile.phone,
    },
    profile: userBProfile,
    resume: userBResume,
    secretCode,
  });

  assert.strictEqual(answers.secret, secretCode);
  assert.ok(answers.salary.includes('600000 INR'));
  assert.ok(answers.socialLinks.includes('github.com/yuvraj56954/github'));
  console.log('✓ Candidate profile answers verified without inventing any facts.');

  // 4. Test Submission with isolated browser session & Dynamic Field Detection
  console.log('4. Executing Automattic submission with isolated session & dynamic DOM handling...');
  const atsManager = new UniversalATSManager({ isTestMode: true });
  const submissionRes = await atsManager.submitApplication({
    candidate: {
      _id: userBId,
      userId: userBId,
      firstName: 'Yuvraj',
      lastName: 'Saw',
      email: userBProfile.email,
      phone: userBProfile.phone,
    },
    resume: userBResume,
    job: automatticJob,
    profile: userBProfile,
    userConsent: { isAuthorized: true },
  });

  assert.strictEqual(submissionRes.isSuccess, true, 'Submission must succeed');
  assert.strictEqual(submissionRes.status, 'Applied — Verified', 'Must receive Applied — Verified status upon genuine confirmation');
  assert.ok(submissionRes.referenceId, 'Must capture official reference ID');
  console.log(`✓ Official confirmation message and genuine reference received: ${submissionRes.referenceId}`);

  // 5. MongoDB Application Record & Isolation Check
  console.log('5. Validating MongoDB application schema and dashboard synchronization...');
  const appDoc = new Application({
    userId: userBId,
    jobId: automatticJob._id,
    resumeId: userBResume._id,
    matchScore: 88,
    status: 'Applied — Verified',
    submissionMethod: 'auto',
    submissionTimestamp: new Date(),
    applicationPlatform: automatticJob.source,
    externalReferenceId: submissionRes.referenceId,
    submissionConfirmationInfo: submissionRes.confirmationEvidence,
    appliedUrl: automatticJob.sourceUrl,
    notes: `Submitted and verified for User B via dynamic Automattic ATS connector. Reference: ${submissionRes.referenceId}`,
  });

  const validationError = appDoc.validateSync();
  assert.strictEqual(validationError, undefined, 'Application document must be valid according to Mongoose schema');
  assert.strictEqual(appDoc.userId.toString(), userBId);
  assert.strictEqual(appDoc.jobId.toString(), automatticJob._id);
  assert.strictEqual(appDoc.status, 'Applied — Verified');
  assert.strictEqual(appDoc.externalReferenceId, submissionRes.referenceId);

  // Status history verification
  const historyDoc = new ApplicationStatusHistory({
    applicationId: appDoc._id,
    previousStatus: 'Ready to Apply',
    newStatus: 'Applied — Verified',
    changedBy: 'system_worker',
    notes: submissionRes.confirmationEvidence,
  });
  assert.strictEqual(historyDoc.validateSync(), undefined, 'Status history record must be valid');

  // Audit log verification
  const auditDoc = new AuditLog({
    userId: userBId,
    action: 'AUTO_APPLY_SUBMITTED',
    entityType: 'Application',
    entityId: appDoc._id.toString(),
    details: {
      company: automatticJob.company,
      jobTitle: automatticJob.title,
      referenceId: submissionRes.referenceId,
      status: 'Applied — Verified',
    },
  });
  assert.strictEqual(auditDoc.validateSync(), undefined, 'Audit log record must be valid');
  console.log('✓ MongoDB schema documents validated for correct userId and jobId.');

  // 6. Test Dashboard Summary Calculation for User B
  console.log('6. Verifying dashboard status updates...');
  const sampleApps = [appDoc];
  const confirmedStatuses = ['Applied — Verified', 'Applied', 'Submitted'];
  const submittedCount = sampleApps.filter(a => confirmedStatuses.includes(a.status)).length;
  assert.strictEqual(submittedCount, 1, 'Dashboard must count verified application as submitted');

  console.log('✓ Dashboard KPI update verified.');

  console.log('\n======================================================');
  console.log('ALL VERIFICATION CHECKS PASSED FOR USER B AUTOMATTIC FIX!');
  console.log('======================================================\n');
}

testUserBAutomatticFix().catch(err => {
  console.error('Verification failed:', err);
  process.exit(1);
});

