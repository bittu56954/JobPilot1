const puppeteer = require('puppeteer');

async function testDirectLaunch() {
  console.log('================================================================');
  console.log('[Direct Test] Launching Visible Chrome to Naukri.com...');
  console.log('================================================================');

  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--window-size=1280,850',
      '--start-maximized',
    ],
  });

  const pages = await browser.pages();
  const page = pages.length > 0 ? pages[0] : await browser.newPage();

  console.log('[Direct Test] Navigating directly to https://www.naukri.com/nlogin/login ...');
  await page.goto('https://www.naukri.com/nlogin/login', {
    waitUntil: 'domcontentloaded',
    timeout: 45000,
  });

  console.log('[Direct Test] Waiting for login form inputs to mount...');
  try {
    await page.waitForSelector('input#usernameField, input[placeholder*="Email" i]', {
      visible: true,
      timeout: 15000,
    });
    console.log('✓ SUCCESS! Naukri.com login form mounted and ready!');
  } catch (err) {
    console.log('[Direct Test] Selector notice:', err.message);
  }

  const title = await page.title();
  const currentUrl = page.url();
  console.log(`[Direct Test] Page Title: ${title}`);
  console.log(`[Direct Test] Current URL: ${currentUrl}`);
  console.log('\n>>> Chrome window is OPEN on your screen. You can inspect it now!');
}

testDirectLaunch().catch((err) => {
  console.error('[Direct Test] Failed:', err.message);
});
