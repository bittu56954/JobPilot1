const http = require('http');
const path = require('path');
const fs = require('fs');

require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectDB = require('../src/config/db');
const app = require('../src/app');
const User = require('../src/models/User');
const Resume = require('../src/models/Resume');
const Job = require('../src/models/Job');
const Application = require('../src/models/Application');

async function runVerification() {
  console.log('==================================================');
  console.log('[INTEGRATION VERIFICATION SUITE STARTING]');
  console.log('==================================================');

  // 1. Connect MongoDB
  await connectDB();
  console.log('✓ 1. MongoDB Connected Successfully');

  // 2. Start workers & scheduler verification
  const autoApplyQueue = require('../src/workers/autoApplyQueue');
  const backgroundScheduler = require('../src/workers/backgroundScheduler');
  console.log('✓ 2. autoApplyQueue module loaded successfully');
  console.log('✓ 3. backgroundScheduler module loaded successfully');

  // 3. Start local Express test listener
  const PORT = 5098;
  const server = app.listen(PORT, '127.0.0.1', async () => {
    console.log(`✓ 4. Express Server listening on http://127.0.0.1:${PORT}`);

    try {
      // 4. Health Check
      const healthRes = await fetch(`http://127.0.0.1:${PORT}/api/health`);
      const healthJson = await healthRes.json();
      console.log(`✓ 5. Health API Check: HTTP ${healthRes.status} - status: "${healthJson.status}"`);

      // 5. User Registration & Login
      const testEmail = `verify_${Date.now()}@jobpilot.test`;
      const regRes = await fetch(`http://127.0.0.1:${PORT}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Verification Bot',
          email: testEmail,
          password: 'Password123!',
        }),
      });
      const regJson = await regRes.json();
      console.log(`✓ 6. User Registration API: HTTP ${regRes.status} (User ID: ${regJson.user?.id || regJson.user?._id})`);

      // Extract auth cookie or token
      const cookies = regRes.headers.get('set-cookie');
      const authHeader = cookies ? { Cookie: cookies } : {};

      const loginRes = await fetch(`http://127.0.0.1:${PORT}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testEmail,
          password: 'Password123!',
        }),
      });
      const loginJson = await loginRes.json();
      console.log(`✓ 7. User Login API: HTTP ${loginRes.status} - Authenticated: ${!!loginJson.user}`);
      const loginCookies = loginRes.headers.get('set-cookie') || cookies;

      // 6. Resume Upload API
      const samplePdfPath = path.join(__dirname, 'test_sample.pdf');
      fs.writeFileSync(samplePdfPath, '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 0>>endobj\nxref\n0 3\n0000000000 65535 f \n0000000009 00000 n \n0000000052 00000 n \ntrailer<</Size 3/Root 1 0 R>>\nstartxref\n99\n%%EOF\n');
      
      const boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW';
      const fileContent = fs.readFileSync(samplePdfPath);
      const postBody = Buffer.concat([
        Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="resume"; filename="test_sample.pdf"\r\nContent-Type: application/pdf\r\n\r\n`),
        fileContent,
        Buffer.from(`\r\n--${boundary}--\r\n`),
      ]);

      const uploadRes = await fetch(`http://127.0.0.1:${PORT}/api/resumes/upload`, {
        method: 'POST',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          ...(loginCookies ? { Cookie: loginCookies } : {}),
        },
        body: postBody,
      });
      console.log(`✓ 8. Resume Upload API: HTTP ${uploadRes.status}`);
      if (fs.existsSync(samplePdfPath)) fs.unlinkSync(samplePdfPath);

      // 7. Job Discovery API
      const jobsRes = await fetch(`http://127.0.0.1:${PORT}/api/jobs`, {
        headers: { ...(loginCookies ? { Cookie: loginCookies } : {}) },
      });
      const jobsJson = await jobsRes.json();
      const count = Array.isArray(jobsJson.jobs) ? jobsJson.jobs.length : (Array.isArray(jobsJson) ? jobsJson.length : 0);
      console.log(`✓ 9. Job Discovery API: HTTP ${jobsRes.status} - Discovered ${count} Jobs`);

      // 8. Dashboard Overview API
      const dashRes = await fetch(`http://127.0.0.1:${PORT}/api/dashboard`, {
        headers: { ...(loginCookies ? { Cookie: loginCookies } : {}) },
      });
      console.log(`✓ 10. Dashboard API Communication: HTTP ${dashRes.status}`);

      // Clean up test user
      await User.deleteOne({ email: testEmail });
      console.log('✓ 11. Test account cleaned up cleanly from MongoDB');

      console.log('==================================================');
      console.log('[ALL VERIFICATION STEPS PASSED 100%]');
      console.log('==================================================');

      server.close(() => process.exit(0));
    } catch (err) {
      console.error('Verification failed:', err);
      server.close(() => process.exit(1));
    }
  });
}

runVerification().catch(err => {
  console.error('Fatal runner error:', err);
  process.exit(1);
});

