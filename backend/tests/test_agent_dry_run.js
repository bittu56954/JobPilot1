const NaukriAgent = require('../scripts/naukri_agent');

async function testQuick() {
  console.log('Testing NaukriAgent construct...');
  const agent = new NaukriAgent({ userId: 'dry_run_test', headless: true });
  console.log('Agent created successfully! userDataDir:', agent.userDataDir);
  console.log('Testing methods presence:');
  console.log('login exists:', typeof agent.login);
  console.log('isLoggedIn exists:', typeof agent.isLoggedIn);
  console.log('searchJobs exists:', typeof agent.searchJobs);
  console.log('applyToJob exists:', typeof agent.applyToJob);
}

testQuick().catch(e => console.error('Error:', e.message));
