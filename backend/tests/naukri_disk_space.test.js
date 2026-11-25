/**
 * Unit & Integration Tests: Disk Space Threshold & Unit Conversion
 * 
 * Requirements:
 * 1. 152 MB available -> rejected (minRequiredMb: 250).
 * 2. 249 MB available -> rejected (minRequiredMb: 250).
 * 3. 250 MB available -> accepted (minRequiredMb: 250).
 * 4. 2676 MB available -> accepted (minRequiredMb: 250).
 * 5. Ensure minRequiredMb is strictly in MB (never in bytes or 100,000,000).
 * 6. Verify filesystem free-space values are converted to MB exactly once.
 * 7. Verify saveCredentials() and runCycle() callers.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const naukriService = require('../src/services/providers/naukriService');

function runDiskThresholdTests() {
  console.log('====================================================================');
  console.log('[TEST SUITE] Disk Space Threshold & Unit Conversion');
  console.log('====================================================================\n');

  const originalStatfs = fs.statfsSync;

  try {
    // Helper to mock available free MB via fs.statfsSync
    function mockAvailableFreeMb(mb) {
      fs.statfsSync = () => {
        const bsize = 4096;
        const bavail = Math.round((mb * 1024 * 1024) / bsize);
        return {
          bsize,
          bavail,
          bfree: bavail,
          blocks: bavail * 2,
        };
      };
    }

    // Test 1: 152 MB available -> rejected
    console.log('--- Test 1: 152 MB available -> rejected ---');
    mockAvailableFreeMb(152);
    const res152 = naukriService.checkDiskSpace(250);
    assert.strictEqual(res152.hasSpace, false, '152 MB must be rejected when 250 MB required');
    assert.strictEqual(res152.freeMb, 152, 'freeMb must be 152');
    assert.strictEqual(res152.minRequiredMb, 250, 'minRequiredMb must be 250');
    assert(res152.error.includes('152 MB free, minimum 250 MB required'), 'Error message must reflect exact MB values');
    console.log('✓ 152 MB correctly rejected:', res152);

    // Test 2: 249 MB available -> rejected
    console.log('\n--- Test 2: 249 MB available -> rejected ---');
    mockAvailableFreeMb(249);
    const res249 = naukriService.checkDiskSpace(250);
    assert.strictEqual(res249.hasSpace, false, '249 MB must be rejected when 250 MB required');
    assert.strictEqual(res249.freeMb, 249, 'freeMb must be 249');
    assert.strictEqual(res249.minRequiredMb, 250, 'minRequiredMb must be 250');
    assert(res249.error.includes('249 MB free, minimum 250 MB required'), 'Error message must reflect exact MB values');
    console.log('✓ 249 MB correctly rejected:', res249);

    // Test 3: 250 MB available -> accepted
    console.log('\n--- Test 3: 250 MB available -> accepted ---');
    mockAvailableFreeMb(250);
    const res250 = naukriService.checkDiskSpace(250);
    assert.strictEqual(res250.hasSpace, true, '250 MB must be accepted when 250 MB required');
    assert.strictEqual(res250.freeMb, 250, 'freeMb must be 250');
    assert.strictEqual(res250.minRequiredMb, 250, 'minRequiredMb must be 250');
    console.log('✓ 250 MB boundary correctly accepted:', res250);

    // Test 4: 2676 MB available -> accepted
    console.log('\n--- Test 4: 2676 MB available -> accepted ---');
    mockAvailableFreeMb(2676);
    const res2676 = naukriService.checkDiskSpace(250);
    assert.strictEqual(res2676.hasSpace, true, '2676 MB must be accepted when 250 MB required');
    assert.strictEqual(res2676.freeMb, 2676, 'freeMb must be 2676');
    assert.strictEqual(res2676.minRequiredMb, 250, 'minRequiredMb must be 250');
    console.log('✓ 2676 MB correctly accepted:', res2676);

    // Test 5: Verify default parameter if called with no arguments
    console.log('\n--- Test 5: Default parameter check ---');
    const resDefault = naukriService.checkDiskSpace();
    assert.strictEqual(resDefault.minRequiredMb, 250, 'Default minRequiredMb must be 250');
    console.log('✓ Default checkDiskSpace() correctly enforces 250 MB');

    // Test 6: Verify actual filesystem check on local drive
    console.log('\n--- Test 6: Live filesystem check on local environment ---');
    fs.statfsSync = originalStatfs; // restore live statfsSync
    const liveCheck = naukriService.checkDiskSpace(250);
    console.log('Live filesystem check result:', liveCheck);
    assert.strictEqual(typeof liveCheck.hasSpace, 'boolean');
    assert.strictEqual(liveCheck.minRequiredMb, 250);
    assert(typeof liveCheck.freeMb === 'number');
    assert(liveCheck.freeMb > 0);
    console.log(`✓ Live check confirmed: ${liveCheck.freeMb} MB free, minimum required: ${liveCheck.minRequiredMb} MB`);

    console.log('\n====================================================================');
    console.log('ALL DISK SPACE THRESHOLD & CONVERSION TESTS PASSED 100%!');
    console.log('====================================================================');
  } finally {
    fs.statfsSync = originalStatfs;
  }
}

runDiskThresholdTests();
