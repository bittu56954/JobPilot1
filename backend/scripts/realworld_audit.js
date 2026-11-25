const fs = require('fs');
const path = require('path');
const http = require('http');

function buildMultipartFormData(fields, fileField, filename, fileBuffer, mimeType) {
  const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
  const crlf = '\r\n';
  let body = Buffer.alloc(0);

  function appendString(str) {
    body = Buffer.concat([body, Buffer.from(str, 'utf8')]);
  }

  for (const [key, val] of Object.entries(fields)) {
    appendString(`--${boundary}${crlf}`);
    appendString(`Content-Disposition: form-data; name="${key}"${crlf}${crlf}`);
    appendString(`${val}${crlf}`);
  }

  if (fileBuffer) {
    appendString(`--${boundary}${crlf}`);
    appendString(`Content-Disposition: form-data; name="${fileField}"; filename="${filename}"${crlf}`);
    appendString(`Content-Type: ${mimeType}${crlf}${crlf}`);
    body = Buffer.concat([body, fileBuffer, Buffer.from(crlf, 'utf8')]);
  }

  appendString(`--${boundary}--${crlf}`);

  return {
    boundary,
    body,
    headers: {
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': body.length,
    },
  };
}

function sendRequest(options, dataBuffer = null, customHeaders = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        ...options,
        headers: {
          ...options.headers,
          ...customHeaders,
        },
      },
      (res) => {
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
      }
    );
    req.on('error', reject);
    if (dataBuffer) req.write(dataBuffer);
    req.end();
  });
}

async function run() {
  console.log('=====================================================');
  console.log('REAL-WORLD USER EXPERIENCE & DATA FLOW AUDIT');
  console.log('=====================================================\n');

  // WORKFLOW 1: AUTHENTICATION
  console.log('--- 1. AUTHENTICATION WORKFLOW ---');
  const userTimestamp = Date.now();
  const testUser = {
    name: 'Real Candidate',
    email: `real_candidate_${userTimestamp}@jobpilot.local`,
    password: 'Password123!',
  };

  const regRes = await sendRequest(
    { hostname: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } },
    Buffer.from(JSON.stringify(testUser))
  );
  console.log('User registered:', regRes.status, 'Success:', regRes.data?.success);

  const rawCookies = regRes.headers['set-cookie'];
  const cookieStr = rawCookies ? rawCookies.map((c) => c.split(';')[0]).join('; ') : '';

  // Protected route check without cookie
  const unauthCheck = await sendRequest({ hostname: 'localhost', port: 5000, path: '/api/auth/me', method: 'GET' });
  console.log('Unauthenticated /api/auth/me rejected:', unauthCheck.status === 401 ? 'PASS (401)' : `FAIL (${unauthCheck.status})`);

  // Protected route check with cookie
  const authCheck = await sendRequest({ hostname: 'localhost', port: 5000, path: '/api/auth/me', method: 'GET', headers: { Cookie: cookieStr } });
  console.log('Authenticated /api/auth/me accessed:', authCheck.status === 200 ? 'PASS (200)' : `FAIL (${authCheck.status})`);

  // Logout check
  const logoutRes = await sendRequest({ hostname: 'localhost', port: 5000, path: '/api/auth/logout', method: 'POST', headers: { Cookie: cookieStr } });
  console.log('Logout executed:', logoutRes.status, 'Success:', logoutRes.data?.success);

  // Login back
  const loginRes = await sendRequest(
    { hostname: 'localhost', port: 5000, path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json' } },
    Buffer.from(JSON.stringify({ email: testUser.email, password: testUser.password }))
  );
  console.log('Login back:', loginRes.status, 'Success:', loginRes.data?.success);
  const loggedInCookie = loginRes.headers['set-cookie'] ? loginRes.headers['set-cookie'].map((c) => c.split(';')[0]).join('; ') : cookieStr;

  // WORKFLOW 2: RESUME MANAGEMENT (DOCX, PDF, INVALID, OVERSIZED, ISOLATION)
  console.log('\n--- 2. RESUME MANAGEMENT WORKFLOW ---');
  const tempDir = path.join(__dirname, '../scratch');
  if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

  // 2a. Invalid file type test (.txt or .exe)
  const invalidFile = Buffer.from('This is a text file not a PDF or DOCX.');
  const invalidForm = buildMultipartFormData({}, 'resume', 'fake.txt', invalidFile, 'text/plain');
  const invalidUploadRes = await sendRequest(
    { hostname: 'localhost', port: 5000, path: '/api/resumes/upload', method: 'POST', headers: { Cookie: loggedInCookie } },
    invalidForm.body,
    invalidForm.headers
  );
  console.log('Invalid file type upload rejection:', invalidUploadRes.status, 'Message:', invalidUploadRes.data?.message || invalidUploadRes.rawBody);

  // 2b. Oversized file test (> 5MB)
  const oversizedFile = Buffer.alloc(6 * 1024 * 1024, 0); // 6MB
  const overForm = buildMultipartFormData({}, 'resume', 'oversized.pdf', oversizedFile, 'application/pdf');
  const overRes = await sendRequest(
    { hostname: 'localhost', port: 5000, path: '/api/resumes/upload', method: 'POST', headers: { Cookie: loggedInCookie } },
    overForm.body,
    overForm.headers
  );
  console.log('Oversized (>5MB) file rejection:', overRes.status, 'Message:', overRes.data?.message || overRes.rawBody);

  // 2c. Valid PDF resume upload
  // Simple PDF file structure with candidate text
  const pdfContent = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length 280 >> stream
BT
/F1 12 Tf
72 712 Td
(Jane Doe - Senior Full Stack Engineer) Tj
0 -20 Td
(Email: jane.doe@example.com Phone: 555-019-2831) Tj
0 -20 Td
(Skills: JavaScript, TypeScript, React, Node.js, Express, MongoDB, Docker, Git, REST API) Tj
0 -20 Td
(Experience: 6 years of experience building high-scale distributed applications) Tj
0 -20 Td
(Education: Bachelor of Science in Computer Science) Tj
ET
endstream
endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000224 00000 n 
0000000557 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
634
%%EOF`;

  const pdfBuffer = Buffer.from(pdfContent, 'utf8');
  const pdfForm = buildMultipartFormData({}, 'resume', 'jane_doe_resume.pdf', pdfBuffer, 'application/pdf');
  const pdfUploadRes = await sendRequest(
    { hostname: 'localhost', port: 5000, path: '/api/resumes/upload', method: 'POST', headers: { Cookie: loggedInCookie } },
    pdfForm.body,
    pdfForm.headers
  );
  console.log('Valid PDF Upload status:', pdfUploadRes.status, 'Success:', pdfUploadRes.data?.success);
  const uploadedResume = pdfUploadRes.data?.resume;
  console.log('Extracted Candidate Name:', uploadedResume?.parsedData?.fullName);
  console.log('Extracted Skills:', uploadedResume?.parsedData?.skills);
  console.log('Extracted Experience Years:', uploadedResume?.parsedData?.experienceYears);
  console.log('Extracted Education:', uploadedResume?.parsedData?.education?.length > 0 ? 'Verified' : 'None');

  // WORKFLOW 3: REAL JOB DISCOVERY
  console.log('\n--- 3. REAL JOB DISCOVERY WORKFLOW ---');
  const jobsRes = await sendRequest({ hostname: 'localhost', port: 5000, path: '/api/jobs', method: 'GET', headers: { Cookie: loggedInCookie } });
  console.log('Discovered jobs count:', jobsRes.data?.items?.length);
  const items = jobsRes.data?.items || [];
  let allHaveValidUrls = true;
  let allHaveSources = true;
  items.forEach((j, i) => {
    if (!j.sourceUrl || !j.sourceUrl.startsWith('http')) allHaveValidUrls = false;
    if (!j.source) allHaveSources = false;
    console.log(`  Job [${i + 1}]: "${j.title}" at ${j.company} | Source: ${j.source} | URL: ${j.sourceUrl}`);
  });
  console.log('Every job has verified source:', allHaveSources ? 'PASS' : 'FAIL');
  console.log('Every job has official URL:', allHaveValidUrls ? 'PASS' : 'FAIL');

  // WORKFLOW 4: RESUME-JOB MATCHING & 80% THRESHOLD
  console.log('\n--- 4. RESUME-JOB MATCHING (80% THRESHOLD) ---');
  const recalcRes = await sendRequest(
    { hostname: 'localhost', port: 5000, path: '/api/matches/recalculate', method: 'POST', headers: { Cookie: loggedInCookie, 'Content-Type': 'application/json' } },
    Buffer.from('{}')
  );
  console.log('Match recalculation triggered:', recalcRes.status, 'Message:', recalcRes.data?.message);

  const matchesRes = await sendRequest({ hostname: 'localhost', port: 5000, path: '/api/matches', method: 'GET', headers: { Cookie: loggedInCookie } });
  const matches = matchesRes.data?.matches || [];
  console.log('Total matches generated:', matches.length);
  let shortlistCount = 0;
  let belowThresholdCount = 0;
  matches.forEach((m) => {
    const jobTitle = m.jobId?.title || m.jobTitle;
    const score = m.overallScore;
    const isShortlisted = m.isEligible || score >= 80;
    if (isShortlisted) shortlistCount++;
    else belowThresholdCount++;
    console.log(`  Match: "${jobTitle}" -> Score: ${score}% | Shortlisted: ${isShortlisted}`);
  });
  console.log(`Matches summary: Shortlisted (>=80%): ${shortlistCount}, Excluded (<80%): ${belowThresholdCount}`);

  // WORKFLOW 5: APPLICATION TRACKING & PERSISTENCE
  console.log('\n--- 5. APPLICATION TRACKING WORKFLOW ---');
  if (items.length > 0) {
    const targetJob = items[0];
    const trackRes = await sendRequest(
      { hostname: 'localhost', port: 5000, path: '/api/applications', method: 'POST', headers: { Cookie: loggedInCookie, 'Content-Type': 'application/json' } },
      Buffer.from(JSON.stringify({ jobId: targetJob._id, status: 'Awaiting Approval', notes: 'Manually bookmarked for review' }))
    );
    console.log('Application tracked:', trackRes.status, 'Success:', trackRes.data?.success);
    const createdAppId = trackRes.data?.application?._id;

    // Update status
    if (createdAppId) {
      const updateStatusRes = await sendRequest(
        { hostname: 'localhost', port: 5000, path: `/api/applications/${createdAppId}/status`, method: 'PATCH', headers: { Cookie: loggedInCookie, 'Content-Type': 'application/json' } },
        Buffer.from(JSON.stringify({ status: 'Applied', notes: 'Sandbox connector submission verified' }))
      );
      console.log('Application status updated to Applied:', updateStatusRes.status, 'Success:', updateStatusRes.data?.success);
    }
  }

  // WORKFLOW 6: DASHBOARD METRICS AND EMPTY STATES
  console.log('\n--- 6. DASHBOARD AND ANALYTICS METRICS ---');
  const dashRes = await sendRequest({ hostname: 'localhost', port: 5000, path: '/api/dashboard/summary', method: 'GET', headers: { Cookie: loggedInCookie } });
  console.log('User Dashboard Metrics:', dashRes.data?.summary);

  // Check user isolation with a fresh empty user
  const emptyUserRes = await sendRequest(
    { hostname: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } },
    Buffer.from(JSON.stringify({ name: 'Empty User', email: `empty_${userTimestamp}@jobpilot.local`, password: 'Password123!' }))
  );
  const emptyCookies = emptyUserRes.headers['set-cookie'] ? emptyUserRes.headers['set-cookie'].map((c) => c.split(';')[0]).join('; ') : '';
  const emptyDashRes = await sendRequest({ hostname: 'localhost', port: 5000, path: '/api/dashboard/summary', method: 'GET', headers: { Cookie: emptyCookies } });
  console.log('Empty User Dashboard Metrics (Must be zero):', emptyDashRes.data?.summary);

  // Cross-user resume download test
  if (uploadedResume) {
    const stealAttempt = await sendRequest(
      { hostname: 'localhost', port: 5000, path: `/api/resumes/${uploadedResume._id}/download`, method: 'GET', headers: { Cookie: emptyCookies } }
    );
    console.log('Cross-user resume download attempt by second user:', stealAttempt.status === 404 ? 'PASS (404 Not Found)' : `FAIL (${stealAttempt.status})`);
  }

  console.log('\n=====================================================');
  console.log('AUDIT COMPLETED');
  console.log('=====================================================');
}

run().catch(console.error);
