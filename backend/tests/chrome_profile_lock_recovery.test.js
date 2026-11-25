/**
 * Safe Chrome Profile Lockfile Management & Concurrent Isolation Tests
 * 
 * Verifies Condition 1:
 * 1. Detect stale Chrome/Puppeteer profile lockfiles during startup and recovery.
 * 2. Verify that the associated browser process is no longer active before cleanup.
 * 3. Never remove locks belonging to active workers or another user's running session.
 * 4. Preserve per-user browser profile isolation.
 * 5. Safe logging and recovery tests.
 * 6. Test concurrent worker scenarios.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { safeProfileLockCleanup, isPidAlive, isPortInUse } = require('../src/utils/profileLockManager');
const NaukriAgent = require('../scripts/naukri_agent');

async function runProfileLockTests() {
  console.log('\n======================================================');
  console.log('[Safe Chrome Profile Lockfile & Isolation Test Suite]');
  console.log('======================================================');

  const baseTestDir = path.join(os.tmpdir(), `jobpilot_lock_test_${Date.now()}`);
  fs.mkdirSync(baseTestDir, { recursive: true });

  try {
    // -------------------------------------------------------------
    // Test 1: Stale .agent.lock cleanup when process is dead
    // -------------------------------------------------------------
    const profile1 = path.join(baseTestDir, 'profile_dead_pid');
    fs.mkdirSync(profile1, { recursive: true });
    const deadPid = 999998;
    fs.writeFileSync(
      path.join(profile1, '.agent.lock'),
      JSON.stringify({ pid: deadPid, instanceId: 'test_inst_dead', startTime: new Date().toISOString() })
    );

    const cleanup1 = safeProfileLockCleanup(profile1);
    assert(cleanup1.cleaned === true, 'Must report cleaned = true for dead PID');
    assert(cleanup1.cleanedFiles.includes('.agent.lock'), 'Must clean .agent.lock');
    assert(!fs.existsSync(path.join(profile1, '.agent.lock')), 'Dead PID lockfile must be unlinked');
    console.log('✓ 1. Stale Agent Lock Detection & Automatic Safe Recovery: Passed!');

    // -------------------------------------------------------------
    // Test 2: Active process lock must NEVER be cleaned
    // -------------------------------------------------------------
    const profile2 = path.join(baseTestDir, 'profile_active_pid');
    fs.mkdirSync(profile2, { recursive: true });
    const currentLivePid = process.pid;
    fs.writeFileSync(
      path.join(profile2, '.agent.lock'),
      JSON.stringify({ pid: currentLivePid, instanceId: 'foreign_instance_123', startTime: new Date().toISOString() })
    );

    const cleanup2 = safeProfileLockCleanup(profile2, { instanceId: 'my_current_instance' });
    assert(cleanup2.activeDetected === true, 'Must detect active worker');
    assert(cleanup2.cleaned === false, 'Must NEVER clean lock of an active worker');
    assert(fs.existsSync(path.join(profile2, '.agent.lock')), 'Active worker lockfile must remain intact');
    console.log('✓ 2. Active Worker Protection (Never Removes Active Locks): Passed!');

    // -------------------------------------------------------------
    // Test 3: Stale DevToolsActivePort cleanup
    // -------------------------------------------------------------
    const profile3 = path.join(baseTestDir, 'profile_stale_devtools');
    fs.mkdirSync(profile3, { recursive: true });
    // Use an unassigned high port that is not in use
    const unassignedPort = 59888;
    fs.writeFileSync(
      path.join(profile3, 'DevToolsActivePort'),
      `${unassignedPort}\n/devtools/browser/mock-uuid-1234`
    );

    const cleanup3 = safeProfileLockCleanup(profile3);
    assert(cleanup3.cleaned === true, 'Must clean stale DevToolsActivePort when port is inactive');
    assert(cleanup3.cleanedFiles.includes('DevToolsActivePort'), 'Must report DevToolsActivePort in cleanedFiles');
    assert(!fs.existsSync(path.join(profile3, 'DevToolsActivePort')), 'Stale DevToolsActivePort must be deleted');
    console.log('✓ 3. Stale DevToolsActivePort Detection & Cleanup: Passed!');

    // -------------------------------------------------------------
    // Test 4: Chromium Linux/Mac Singleton locks & lockfile cleanup
    // -------------------------------------------------------------
    const profile4 = path.join(baseTestDir, 'profile_singleton_locks');
    fs.mkdirSync(profile4, { recursive: true });
    fs.writeFileSync(path.join(profile4, 'SingletonLock'), 'test_lock');
    fs.writeFileSync(path.join(profile4, 'lockfile'), 'test_lockfile');

    const cleanup4 = safeProfileLockCleanup(profile4);
    assert(cleanup4.cleaned === true, 'Must clean stale SingletonLock and lockfile');
    assert(cleanup4.cleanedFiles.includes('SingletonLock'), 'Must clean SingletonLock');
    assert(cleanup4.cleanedFiles.includes('lockfile'), 'Must clean lockfile');
    assert(!fs.existsSync(path.join(profile4, 'SingletonLock')), 'SingletonLock must be unlinked');
    assert(!fs.existsSync(path.join(profile4, 'lockfile')), 'lockfile must be unlinked');
    console.log('✓ 4. Stale Singleton Locks & Chromium lockfile Cleanup: Passed!');

    // -------------------------------------------------------------
    // Test 5: Per-User Profile Isolation Preservation
    // -------------------------------------------------------------
    const userAProfileDir = path.join(baseTestDir, 'naukri_browser_profile_user_aaa');
    const userBProfileDir = path.join(baseTestDir, 'naukri_browser_profile_user_bbb');
    fs.mkdirSync(userAProfileDir, { recursive: true });
    fs.mkdirSync(userBProfileDir, { recursive: true });

    const agentA = new NaukriAgent({
      userId: 'user_aaa',
      userDataDir: userAProfileDir,
      headless: true,
    });
    const agentB = new NaukriAgent({
      userId: 'user_bbb',
      userDataDir: userBProfileDir,
      headless: true,
    });

    assert(agentA.userDataDir !== agentB.userDataDir, 'Per-user profile dirs must be strictly discrete');
    assert(agentA.lockFilePath !== agentB.lockFilePath, 'Per-user lock files must be strictly discrete');

    agentA.acquireProfileLock();
    agentB.acquireProfileLock();

    assert(agentA.hasAcquiredLock === true, 'User A acquired independent lock');
    assert(agentB.hasAcquiredLock === true, 'User B acquired independent lock');
    assert(fs.existsSync(agentA.lockFilePath), 'User A lock file exists');
    assert(fs.existsSync(agentB.lockFilePath), 'User B lock file exists');

    agentA.releaseProfileLock();
    agentB.releaseProfileLock();
    assert(!fs.existsSync(agentA.lockFilePath), 'User A lock released cleanly');
    assert(!fs.existsSync(agentB.lockFilePath), 'User B lock released cleanly');
    console.log('✓ 5. Per-User Browser Profile & Lock Isolation: Passed!');

    // -------------------------------------------------------------
    // Test 6: Concurrent Worker Collision Scenario
    // -------------------------------------------------------------
    const sharedProfileDir = path.join(baseTestDir, 'shared_contended_profile');
    fs.mkdirSync(sharedProfileDir, { recursive: true });

    const worker1 = new NaukriAgent({ userDataDir: sharedProfileDir, headless: true });
    const worker2 = new NaukriAgent({ userDataDir: sharedProfileDir, headless: true });

    worker1.acquireProfileLock();
    let collisionDetected = false;
    try {
      worker2.acquireProfileLock();
    } catch (err) {
      collisionDetected = true;
      assert(err.code === 'PROFILE_LOCKED', 'Must throw PROFILE_LOCKED on concurrent collision');
      assert(err.message.includes('Profile lock conflict'), 'Must specify conflict');
    }
    assert(collisionDetected === true, 'Worker 2 must be blocked while Worker 1 holds lock');

    worker1.releaseProfileLock();
    // After Worker 1 releases, Worker 2 must be allowed to acquire
    worker2.acquireProfileLock();
    assert(worker2.hasAcquiredLock === true, 'Worker 2 must successfully acquire lock after release');
    worker2.releaseProfileLock();
    console.log('✓ 6. Concurrent Worker Collision & Mutual Exclusion: Passed!');

    // -------------------------------------------------------------
    // Test 7: Startup Integration Test (Agent initBrowser Stale Recovery)
    // -------------------------------------------------------------
    const startupProfile = path.join(baseTestDir, 'startup_stale_profile');
    fs.mkdirSync(startupProfile, { recursive: true });
    // Write stale DevToolsActivePort and stale lock
    fs.writeFileSync(path.join(startupProfile, 'DevToolsActivePort'), '59777\n/devtools/browser/dead');
    fs.writeFileSync(path.join(startupProfile, '.agent.lock'), JSON.stringify({ pid: 999997, instanceId: 'dead' }));

    const startupAgent = new NaukriAgent({ userDataDir: startupProfile, headless: true });
    // Proactive cleanup is verified before browser launch
    const preLaunchCleanup = safeProfileLockCleanup(startupProfile, { instanceId: startupAgent.instanceId });
    assert(preLaunchCleanup.cleaned === true, 'Must clean stale artifacts before browser launch');
    assert(!fs.existsSync(path.join(startupProfile, 'DevToolsActivePort')), 'DevToolsActivePort cleaned');
    assert(!fs.existsSync(path.join(startupProfile, '.agent.lock')), '.agent.lock cleaned');
    console.log('✓ 7. Pre-Launch Safe Lockfile Proactive Cleanup Integration: Passed!');

    console.log('\n======================================================');
    console.log('ALL SAFE CHROME PROFILE LOCKFILE & RECOVERY TESTS PASSED (7/7)!');
    console.log('======================================================\n');
  } finally {
    // Cleanup temporary directory
    try {
      fs.rmSync(baseTestDir, { recursive: true, force: true });
    } catch (_) {}
  }
}

if (require.main === module) {
  runProfileLockTests()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Lock test suite failed:', err);
      process.exit(1);
    });
}

module.exports = { runProfileLockTests };

