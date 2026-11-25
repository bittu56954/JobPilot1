const http = require('http');

async function testEndpoint(path, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: 'localhost',
        port: 5000,
        path,
        method: 'GET',
        headers: {
          'User-Agent': 'Mozilla/5.0 TestBrowser',
          ...headers,
        },
      },
      (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            cacheControl: res.headers['cache-control'],
            etag: res.headers['etag'],
            bodyLength: body.length,
            bodyPreview: body.slice(0, 100),
          });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

async function run() {
  console.log('--- 1. /api/health Unconditional ---');
  console.log(await testEndpoint('/api/health'));

  console.log('--- 2. /api/health with If-None-Match ---');
  console.log(await testEndpoint('/api/health', { 'If-None-Match': '"mock-etag"' }));

  console.log('--- 3. /api/health with If-Modified-Since ---');
  console.log(await testEndpoint('/api/health', { 'If-Modified-Since': new Date().toUTCString() }));

  console.log('--- 4. /api/billing/plans Unconditional ---');
  console.log(await testEndpoint('/api/billing/plans'));

  console.log('--- 5. /api/billing/plans with If-None-Match ---');
  console.log(await testEndpoint('/api/billing/plans', { 'If-None-Match': '"mock-etag"' }));

  console.log('--- 6. /api/preferences Unconditional (Unauthenticated: expect 401, not 304 or 404) ---');
  console.log(await testEndpoint('/api/preferences'));
}

run().catch(console.error);
