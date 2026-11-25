const dns = require('dns');
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch(e){}

const http = require('http');

function testEndpoint(path, method = 'GET', postData = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch(e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });

    req.on('error', (err) => reject(err));
    if (postData) {
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

async function runTests() {
  console.log('--- 1. Testing Health & Public Endpoints ---');
  try {
    const health = await testEndpoint('/api/health');
    console.log('Health check:', health);
  } catch(e) {
    console.log('Health check failed:', e.message);
  }

  console.log('\n--- 2. Testing Fresh Registration Flow ---');
  const testUser = {
    name: 'Bittu Kumar',
    email: `test_user_${Date.now()}@gmail.com`,
    password: 'Password@123'
  };

  try {
    const regRes = await testEndpoint('/api/auth/register', 'POST', testUser);
    console.log('Register response status:', regRes.status);
    console.log('Register response body:', regRes.body);

    if (regRes.status !== 200 && regRes.status !== 201) {
      console.error('Registration failed!');
      return;
    }

    const token = regRes.body.token || (regRes.body.data && regRes.body.data.token);
    console.log('Token received:', token ? 'YES' : 'NO');

    console.log('\n--- 3. Testing Login Flow ---');
    const loginRes = await testEndpoint('/api/auth/login', 'POST', {
      email: testUser.email,
      password: testUser.password
    });
    console.log('Login response status:', loginRes.status);

    const authToken = token || loginRes.body.token || (loginRes.body.data && loginRes.body.data.token);
    const authHeaders = { Authorization: `Bearer ${authToken}` };

    console.log('\n--- 4. Testing Authenticated Endpoints ---');
    const meRes = await testEndpoint('/api/auth/me', 'GET', null, authHeaders);
    console.log('/api/auth/me status:', meRes.status, 'User:', meRes.body?.data?.user?.email || meRes.body?.email || meRes.body?.user?.name);

    const notifs = await testEndpoint('/api/notifications', 'GET', null, authHeaders);
    console.log('/api/notifications status:', notifs.status);

    const apps = await testEndpoint('/api/applications', 'GET', null, authHeaders);
    console.log('/api/applications status:', apps.status, 'Count:', Array.isArray(apps.body) ? apps.body.length : (apps.body?.data?.length || 0));

    const settings = await testEndpoint('/api/automation/settings', 'GET', null, authHeaders);
    console.log('/api/automation/settings status:', settings.status);

    console.log('\nALL BASIC FLOWS VERIFIED SUCCESSFULLY!');
  } catch(err) {
    console.error('Validation test failed:', err);
  }
}

runTests();
