const { spawn } = require('child_process');
const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

async function testEdgeLogin() {
  const profileDir = path.join(__dirname, 'scratch/edge_naukri_profile');
  if (!fs.existsSync(profileDir)) {
    fs.mkdirSync(profileDir, { recursive: true });
  }

  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const args = [
    '--remote-debugging-port=9222',
    '--no-first-run',
    '--no-default-browser-check',
    `--user-data-dir=${profileDir}`,
    'https://www.naukri.com/nlogin/login'
  ];

  console.log('[Test] Spawning Edge visibly on desktop...');
  const edgeProc = spawn(edgePath, args, { detached: true, stdio: 'ignore' });
  edgeProc.unref();

  console.log('[Test] Connecting Puppeteer to live Edge session via CDP...');
  let browser = null;
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 600));
    try {
      browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: null });
      if (browser) break;
    } catch (_) {}
  }

  if (!browser) {
    console.error('[Test] Could not connect to browser via CDP.');
    process.exit(1);
  }

  console.log('[Test] ✓ Connected to Edge browser successfully!');
  const pages = await browser.pages();
  const page = pages.length > 0 ? pages[0] : await browser.newPage();

  console.log('[Test] Waiting for Naukri login form...');
  try {
    await page.waitForSelector('input#usernameField', { timeout: 20000 });
    console.log('[Test] Typing email: krbittu803111@gmail.com');
    await page.click('input#usernameField', { clickCount: 3 });
    await page.type('input#usernameField', 'krbittu803111@gmail.com', { delay: 40 });

    console.log('[Test] Typing password...');
    await page.click('input#passwordField', { clickCount: 3 });
    await page.type('input#passwordField', 'Bittu@123', { delay: 40 });

    console.log('[Test] Clicking login submit button...');
    await page.click('button.loginButton, button[type="submit"]');

    await new Promise(r => setTimeout(r, 4000));
    console.log('[Test] Resulting Page URL:', page.url());
  } catch (err) {
    console.warn('[Test] Interaction notice:', err.message);
  }

  console.log('[Test] SUCCESS: Browser tab is left OPEN for user on screen!');
  process.exit(0);
}

testEdgeLogin().catch(console.error);

