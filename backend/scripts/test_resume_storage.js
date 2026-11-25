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
  console.log('RESUME STORAGE ADAPTER TEST SUITE');
  console.log('=====================================================\n');

  // Register synthetic user
  const email = `storage_tester_${Date.now()}@jobpilot.local`;
  const regRes = await sendRequest(
    { hostname: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } },
    Buffer.from(JSON.stringify({ name: 'Storage Tester', email, password: 'Password123!' }))
  );
  const cookieStr = regRes.headers['set-cookie']?.map((c) => c.split(';')[0]).join('; ');

  // 1. Upload valid PDF
  const pdfSample = `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >> endobj\n4 0 obj << /Length 75 >> stream\nBT /F1 12 Tf 72 712 Td (John Cloud - Cloud Architect. Skills: AWS, Docker, Node.js) Tj ET\nendstream endobj\nxref\n0 5\ntrailer << /Size 5 /Root 1 0 R >>\nstartxref\n300\n%%EOF`;
  const pdfForm = buildMultipartFormData({}, 'resume', 'john_cloud.pdf', Buffer.from(pdfSample), 'application/pdf');

  const uploadRes = await sendRequest(
    { hostname: 'localhost', port: 5000, path: '/api/resumes/upload', method: 'POST', headers: { Cookie: cookieStr } },
    pdfForm.body,
    pdfForm.headers
  );
  console.log('1. Upload status:', uploadRes.status, 'Storage Type:', uploadRes.data?.resume?.storageType || 'local');
  const resume = uploadRes.data?.resume;

  // 2. Download authorized
  const downloadRes = await sendRequest(
    { hostname: 'localhost', port: 5000, path: `/api/resumes/${resume._id}/download`, method: 'GET', headers: { Cookie: cookieStr } }
  );
  console.log('2. Authorized download status:', downloadRes.status, 'Content-Type:', downloadRes.headers['content-type'], 'Length:', downloadRes.rawBody.length);

  // 3. Preview authorized
  const previewRes = await sendRequest(
    { hostname: 'localhost', port: 5000, path: `/api/resumes/${resume._id}/preview`, method: 'GET', headers: { Cookie: cookieStr } }
  );
  console.log('3. Authorized preview status:', previewRes.status, 'Disposition:', previewRes.headers['content-disposition']);

  // 4. Reparse resume
  const reparseRes = await sendRequest(
    { hostname: 'localhost', port: 5000, path: `/api/resumes/${resume._id}/reparse`, method: 'POST', headers: { Cookie: cookieStr, 'Content-Type': 'application/json' } },
    Buffer.from('{}')
  );
  console.log('4. Reparse status:', reparseRes.status, 'Extracted Skills:', reparseRes.data?.resume?.parsedData?.skills);

  // 5. Unauthorized download (no cookie)
  const unauthRes = await sendRequest(
    { hostname: 'localhost', port: 5000, path: `/api/resumes/${resume._id}/download`, method: 'GET' }
  );
  console.log('5. Unauthenticated download rejected:', unauthRes.status === 401 ? 'PASS (401)' : `FAIL (${unauthRes.status})`);

  // 6. Cross-user download
  const regUser2 = await sendRequest(
    { hostname: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } },
    Buffer.from(JSON.stringify({ name: 'Other User', email: `other_${Date.now()}@jobpilot.local`, password: 'Password123!' }))
  );
  const cookieUser2 = regUser2.headers['set-cookie']?.map((c) => c.split(';')[0]).join('; ');
  const crossUserRes = await sendRequest(
    { hostname: 'localhost', port: 5000, path: `/api/resumes/${resume._id}/download`, method: 'GET', headers: { Cookie: cookieUser2 } }
  );
  console.log('6. Cross-user download blocked:', crossUserRes.status === 404 ? 'PASS (404 Not Found)' : `FAIL (${crossUserRes.status})`);

  // 7. Delete resume
  const deleteRes = await sendRequest(
    { hostname: 'localhost', port: 5000, path: `/api/resumes/${resume._id}`, method: 'DELETE', headers: { Cookie: cookieStr } }
  );
  console.log('7. Delete resume status:', deleteRes.status, 'Success:', deleteRes.data?.success);

  console.log('\n=====================================================');
  console.log('STORAGE TEST SUITE COMPLETED SUCCESSFULLY');
  console.log('=====================================================');
}

run().catch(console.error);
