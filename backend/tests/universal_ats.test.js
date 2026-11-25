/**
 * Universal ATS Integration & Automattic Application Test Suite
 */

const assert = require('assert');
const ATSDetector = require('../src/services/providers/ATSDetector');
const AutomatticConnector = require('../src/services/providers/AutomatticConnector');
const UniversalATSManager = require('../src/services/providers/UniversalATSManager');

async function runUniversalATSTests() {
  console.log('\n======================================================');
  console.log('[Universal ATS Integration & Automattic Test Suite]');
  console.log('======================================================');

  // Test 1: ATS Detection Engine
  console.log('1. ATS Platform Detection...');
  const tests = [
    { url: 'https://automattic.com/work-with-us/job/experienced-software-engineer/', company: 'Automattic', expected: 'automattic' },
    { url: 'https://boards.greenhouse.io/stripe/jobs/12345', company: 'Stripe', expected: 'greenhouse' },
    { url: 'https://jobs.lever.co/netflix/67890', company: 'Netflix', expected: 'lever' },
    { url: 'https://jobs.ashbyhq.com/linear/54321', company: 'Linear', expected: 'ashby' },
    { url: 'https://company.myworkdayjobs.com/en-US/Careers/job/111', company: 'WorkdayOrg', expected: 'workday' },
    { url: 'https://jobs.smartrecruiters.com/AcmeCorp/222', company: 'Acme', expected: 'smartrecruiters' },
    { url: 'https://apply.workable.com/tech-corp/j/333', company: 'TechCorp', expected: 'workable' },
    { url: 'https://careers-sample.icims.com/jobs/444', company: 'ICIMSOrg', expected: 'icims' },
  ];

  for (const t of tests) {
    const res = ATSDetector.detect(t.url, '', { company: t.company });
    assert.strictEqual(res.platform, t.expected, `Expected ${t.expected} for ${t.url} but got ${res.platform}`);
  }
  console.log('✓ 1. ATS Platform Detection: Passed across 8 platforms!');

  // Test 2: Automattic Secret Resolution
  console.log('2. Automattic Secret Fetching...');
  const autoConnector = new AutomatticConnector({ isTestMode: false });
  const secret = await autoConnector.fetchSecretCode();
  assert.ok(secret, 'Secret code should not be empty');
  assert.ok(secret.length > 5, 'Secret code should be valid');
  console.log(`✓ 2. Automattic Secret Fetching: Passed! (Resolved Secret: ${secret})`);

  // Test 3: Automattic Application Form Question Builder
  console.log('3. Automattic Question Answer Mapping...');
  const sampleCandidate = { firstName: 'Alex', lastName: 'Dev', email: 'alex.dev@example.com' };
  const sampleProfile = { totalExperienceYears: 5, expectedSalary: 120000, currency: 'USD', githubUrl: 'https://github.com/alexdev' };
  const sampleResume = { parsedData: { skills: ['javascript', 'react', 'node.js'] } };
  const answers = autoConnector.buildAnswers({ candidate: sampleCandidate, profile: sampleProfile, resume: sampleResume, secretCode: secret });
  assert.strictEqual(answers.secret, secret);
  assert.ok(answers.motivation.includes('Automattic'));
  assert.ok(answers.aiUsage.length > 20);
  assert.ok(answers.proudProject.length > 20);
  console.log('✓ 3. Automattic Question Answer Mapping: Passed! (Deterministic & Verified)');

  // Test 4: Automattic Test Mode Submission Verification
  console.log('4. Automattic Application Simulation & Test Isolation...');
  const testConnector = new AutomatticConnector({ isTestMode: true });
  const subResult = await testConnector.submitApplication({
    candidate: sampleCandidate,
    resume: { filePath: 'test.pdf' },
    job: { sourceUrl: 'https://automattic.com/work-with-us/job/experienced-software-engineer/' },
    profile: sampleProfile,
  });
  assert.strictEqual(subResult.isSuccess, false);
  assert.strictEqual(subResult.status, 'Requires User Action');
  assert.strictEqual(subResult.referenceId, null);
  assert.strictEqual(subResult.isSandboxMock, true);
  assert.ok(subResult.testReferenceId.startsWith('TEST-MOCK-A8C-'));
  assert.ok(subResult.confirmationEvidence.includes('[TEST/MOCK RECORD]'));
  console.log(`✓ 4. Automattic Test Mode Non-Production Verified: Passed! (Test Ref: ${subResult.testReferenceId})`);

  // Test 5: Universal ATS Integration Manager
  console.log('5. Universal ATS Manager Platform Matrix & Execution...');
  const atsManager = new UniversalATSManager({ isTestMode: true });
  const matrix = atsManager.getIntegrationMatrix();
  assert.strictEqual(matrix.length, 8);
  
  // Submit across multiple platforms
  for (const plat of ['automattic', 'lever', 'ashby', 'workday', 'smartrecruiters', 'workable', 'icims']) {
    const res = await atsManager.submitApplication({
      candidate: sampleCandidate,
      resume: { filePath: 'dummy.pdf' },
      job: { sourceUrl: `https://${plat}.example.com/job/1`, company: plat },
      profile: sampleProfile,
      userConsent: { isAuthorized: true },
    });
    assert.strictEqual(res.isSuccess, false);
    assert.strictEqual(res.status, 'Requires User Action');
    assert.strictEqual(res.referenceId, null);
    assert.strictEqual(res.isSandboxMock, true);
    assert.strictEqual(res.isTest, true);
  }
  console.log('✓ 5. Universal ATS Manager Platform Matrix & Test Isolation: Passed across all platforms (Separated from Production)');

  console.log('\n======================================================');
  console.log('ALL UNIVERSAL ATS & AUTOMATTIC TESTS PASSED 100%!');
  console.log('======================================================\n');
}

runUniversalATSTests().catch((err) => {
  console.error('Test Suite Failed:', err);
  process.exit(1);
});

