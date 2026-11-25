const http = require('http');

function request(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(body);
        } catch (e) {}
        resolve({
          status: res.statusCode,
          headers: res.headers,
          data: json,
          rawBody: body,
        });
      });
    });
    req.on('error', reject);
    if (postData) {
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

async function run() {
  console.log('=== STEP 1: AUTHENTICATION (REGISTER / LOGIN) ===');
  const testEmail = `audit_tester_${Date.now()}@jobpilot.local`;
  const testPassword = 'Password123!';

  // Register
  const regRes = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/auth/register',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    { name: 'Audit Tester', email: testEmail, password: testPassword }
  );
  console.log('Register status:', regRes.status, 'success:', regRes.data?.success);

  // Extract cookie
  const rawCookies = regRes.headers['set-cookie'];
  let cookieHeader = '';
  if (rawCookies) {
    cookieHeader = rawCookies.map((c) => c.split(';')[0]).join('; ');
  }
  console.log('Cookie acquired:', Boolean(cookieHeader));

  const authHeaders = {
    Cookie: cookieHeader,
    'Content-Type': 'application/json',
  };

  console.log('\n=== STEP 2: VERIFY ALL USER PAGES & CONNECTED APIS ===');

  // 1. Auth/Me
  const meRes = await request({ hostname: 'localhost', port: 5000, path: '/api/auth/me', method: 'GET', headers: authHeaders });
  console.log('1. /api/auth/me -> Status:', meRes.status, 'Success:', meRes.data?.success, 'User:', meRes.data?.user?.email);

  // 2. Dashboard APIs
  const sumRes = await request({ hostname: 'localhost', port: 5000, path: '/api/dashboard/summary', method: 'GET', headers: authHeaders });
  console.log('2a. /api/dashboard/summary -> Status:', sumRes.status, 'Success:', sumRes.data?.success, 'Summary:', Boolean(sumRes.data?.summary));

  const actRes = await request({ hostname: 'localhost', port: 5000, path: '/api/dashboard/activity', method: 'GET', headers: authHeaders });
  console.log('2b. /api/dashboard/activity -> Status:', actRes.status, 'Success:', actRes.data?.success, 'Count:', actRes.data?.activity?.length);

  // 3. Jobs Discovery
  const jobsRes = await request({ hostname: 'localhost', port: 5000, path: '/api/jobs', method: 'GET', headers: authHeaders });
  console.log('3. /api/jobs -> Status:', jobsRes.status, 'Success:', jobsRes.data?.success, 'Items:', jobsRes.data?.items?.length);
  const sampleJob = jobsRes.data?.items?.[0];
  if (sampleJob) {
    const jobDetRes = await request({ hostname: 'localhost', port: 5000, path: `/api/jobs/${sampleJob._id}`, method: 'GET', headers: authHeaders });
    console.log('3b. /api/jobs/:id -> Status:', jobDetRes.status, 'Success:', jobDetRes.data?.success, 'Title:', jobDetRes.data?.job?.title);
  }

  // 4. Resumes
  const resumesRes = await request({ hostname: 'localhost', port: 5000, path: '/api/resumes', method: 'GET', headers: authHeaders });
  console.log('4. /api/resumes -> Status:', resumesRes.status, 'Success:', resumesRes.data?.success, 'Count:', resumesRes.data?.resumes?.length);

  // 5. Matches
  const matchesRes = await request({ hostname: 'localhost', port: 5000, path: '/api/matches', method: 'GET', headers: authHeaders });
  console.log('5a. /api/matches -> Status:', matchesRes.status, 'Success:', matchesRes.data?.success, 'Count:', matchesRes.data?.matches?.length);
  const matchRecalc = await request({ hostname: 'localhost', port: 5000, path: '/api/matches/recalculate', method: 'POST', headers: authHeaders }, {});
  console.log('5b. /api/matches/recalculate -> Status:', matchRecalc.status, 'Success:', matchRecalc.data?.success);

  // 6. Applications
  const appsRes = await request({ hostname: 'localhost', port: 5000, path: '/api/applications', method: 'GET', headers: authHeaders });
  console.log('6. /api/applications -> Status:', appsRes.status, 'Success:', appsRes.data?.success, 'Count:', appsRes.data?.applications?.length);

  // 7. Preferences (GET & PUT)
  const prefGetRes = await request({ hostname: 'localhost', port: 5000, path: '/api/preferences', method: 'GET', headers: authHeaders });
  console.log('7a. /api/preferences (GET) -> Status:', prefGetRes.status, 'Success:', prefGetRes.data?.success, 'Pref exists:', Boolean(prefGetRes.data?.preferences));

  const prefPutRes = await request(
    { hostname: 'localhost', port: 5000, path: '/api/preferences', method: 'PUT', headers: authHeaders },
    { preferredJobTitles: ['Full Stack Engineer'], targetSkills: ['React', 'Node.js', 'MongoDB'], workplaceType: 'remote' }
  );
  console.log('7b. /api/preferences (PUT) -> Status:', prefPutRes.status, 'Success:', prefPutRes.data?.success);

  // 8. Auto-Apply Settings & Queue
  const autoSetRes = await request({ hostname: 'localhost', port: 5000, path: '/api/automation/settings', method: 'GET', headers: authHeaders });
  console.log('8a. /api/automation/settings -> Status:', autoSetRes.status, 'Success:', autoSetRes.data?.success, 'Enabled:', autoSetRes.data?.settings?.isEnabled);

  const autoQueueRes = await request({ hostname: 'localhost', port: 5000, path: '/api/automation/queue', method: 'GET', headers: authHeaders });
  console.log('8b. /api/automation/queue -> Status:', autoQueueRes.status, 'Success:', autoQueueRes.data?.success, 'Queue:', autoQueueRes.data?.queue?.length);

  // 9. Analytics Overview
  const analyticsRes = await request({ hostname: 'localhost', port: 5000, path: '/api/analytics/overview', method: 'GET', headers: authHeaders });
  console.log('9. /api/analytics/overview -> Status:', analyticsRes.status, 'Success:', analyticsRes.data?.success, 'Overview:', Boolean(analyticsRes.data?.analytics));

  // 10. Integrations & Coverage
  const integRes = await request({ hostname: 'localhost', port: 5000, path: '/api/integrations', method: 'GET', headers: authHeaders });
  console.log('10a. /api/integrations -> Status:', integRes.status, 'Success:', integRes.data?.success, 'Count:', integRes.data?.integrations?.length);

  const integCovRes = await request({ hostname: 'localhost', port: 5000, path: '/api/integrations/coverage/dashboard', method: 'GET', headers: authHeaders });
  console.log('10b. /api/integrations/coverage/dashboard -> Status:', integCovRes.status, 'Success:', integCovRes.data?.success, 'Verified Orgs:', integCovRes.data?.coverage?.verifiedOrganizations?.length);

  // 11. Billing Plans & Subscription
  const billPlansRes = await request({ hostname: 'localhost', port: 5000, path: '/api/billing/plans', method: 'GET', headers: authHeaders });
  console.log('11a. /api/billing/plans -> Status:', billPlansRes.status, 'Success:', billPlansRes.data?.success, 'Free Mode Notice:', billPlansRes.data?.freeModeNotice);

  const billSubRes = await request({ hostname: 'localhost', port: 5000, path: '/api/billing/subscription', method: 'GET', headers: authHeaders });
  console.log('11b. /api/billing/subscription -> Status:', billSubRes.status, 'Success:', billSubRes.data?.success, 'Limits:', Boolean(billSubRes.data?.limits));

  console.log('\n=== STEP 3: SECURITY & DATA ISOLATION VERIFICATION ===');
  // Second user registration for cross-tenant isolation testing
  const user2Email = `audit_user2_${Date.now()}@jobpilot.local`;
  const regRes2 = await request(
    { hostname: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } },
    { name: 'Audit User Two', email: user2Email, password: testPassword }
  );
  const rawCookies2 = regRes2.headers['set-cookie'];
  const cookieHeader2 = rawCookies2 ? rawCookies2.map((c) => c.split(';')[0]).join('; ') : '';
  const authHeaders2 = { Cookie: cookieHeader2, 'Content-Type': 'application/json' };

  // Verify User 2 cannot see User 1's preferences or modify User 1's items
  const user2Pref = await request({ hostname: 'localhost', port: 5000, path: '/api/preferences', method: 'GET', headers: authHeaders2 });
  console.log('User 2 Preferences (isolated):', user2Pref.data?.preferences?.preferredJobTitles?.length === 0 ? 'ISOLATED (EMPTY)' : user2Pref.data?.preferences?.preferredJobTitles);

  // Attempt to access non-existent/cross-user resume
  const fakeResumeDownload = await request({ hostname: 'localhost', port: 5000, path: '/api/resumes/507f1f77bcf86cd799439011/download', method: 'GET', headers: authHeaders });
  console.log('Resume cross-user / 404 download protection status:', fakeResumeDownload.status);

  // Static /uploads access blocked check
  const staticUploadCheck = await request({ hostname: 'localhost', port: 5000, path: '/uploads/test.pdf', method: 'GET' });
  console.log('Unauthenticated /uploads static block status:', staticUploadCheck.status);
}

run().catch(console.error);
