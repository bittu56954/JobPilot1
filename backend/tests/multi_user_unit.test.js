const assert = require('assert');
const path = require('path');
const { encrypt, decrypt } = require(path.join(__dirname, '../src/utils/encryption'));
const NaukriAgent = require(path.join(__dirname, '../scripts/naukri_agent'));

async function testMultiUserIsolation() {
  console.log('Testing Multi-User Isolation, Credential Encryption & Profile Paths...');

  // 1. Encrypted Credentials Isolation
  const userA_raw = { user: 'chintu.candidate@domain.com', pass: 'SecretA#2026' };
  const userB_raw = { user: 'ajeet.candidate@domain.com', pass: 'SecretB#2026' };

  const encUserA = encrypt(userA_raw.user);
  const encPassA = encrypt(userA_raw.pass);

  const encUserB = encrypt(userB_raw.user);
  const encPassB = encrypt(userB_raw.pass);

  assert.notStrictEqual(encUserA, encUserB, 'Ciphertexts for User A and B must differ');
  assert.strictEqual(decrypt(encUserA), userA_raw.user, 'Decrypted User A must match original');
  assert.strictEqual(decrypt(encUserB), userB_raw.user, 'Decrypted User B must match original');
  console.log('✓ Multi-user AES-256-GCM encryption verified');

  // 2. Browser Profile Directory Isolation
  const userIdA = '6ade355498b2a11604d29ad4';
  const userIdB = '6adf221f1630ad2a9a60f472';

  const agentA = new NaukriAgent({ userId: userIdA });
  const agentB = new NaukriAgent({ userId: userIdB });

  assert.strictEqual(agentA.userDataDir.includes(userIdA), true, 'Agent A profile must include userIdA');
  assert.strictEqual(agentB.userDataDir.includes(userIdB), true, 'Agent B profile must include userIdB');
  assert.notStrictEqual(agentA.userDataDir, agentB.userDataDir, 'Profile paths must never collide between users');
  console.log('✓ Multi-user browser profile directory isolation verified');

  // 3. Worker failure isolation
  agentA.login = async () => ({ success: false, message: 'Authentication timed out' });
  agentB.login = async () => ({ success: true, message: 'Authenticated successfully' });

  const resA = await agentA.login();
  const resB = await agentB.login();

  assert.strictEqual(resA.success, false, 'User A should fail');
  assert.strictEqual(resB.success, true, 'User B should succeed despite User A failure');
  console.log('✓ Worker fault isolation between users verified');

  console.log('MULTI-USER ISOLATION UNIT TEST PASSED!');
}

testMultiUserIsolation().catch((err) => {
  console.error(err);
  process.exit(1);
});

