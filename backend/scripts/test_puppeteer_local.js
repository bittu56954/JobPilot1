/**
 * Test 2: Minimal Puppeteer Launch with local HTML
 * 
 * Objectives:
 * 1. Launches installed Google Chrome using Puppeteer with minimal args.
 * 2. Uses a fresh temporary profile directory (preserves Naukri session).
 * 3. Opens the identical local HTML file: chrome_rendering_test.html.
 * 4. Checks whether Puppeteer's DevTools protocol or connection causes the blank screen.
 * 5. Does NOT close the window after 8 or 15 seconds. Keeps open until user presses Ctrl+C or closes the browser.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const puppeteer = require('puppeteer');
const { getWindowInfo } = require('./get_window_info');

const TEMP_USER_DATA_DIR = path.join(os.tmpdir(), `jobpilot_puppeteer_test_${Date.now()}`);
const HTML_FILE_PATH = path.join(__dirname, 'chrome_rendering_test.html');
const HTML_FILE_URL = `file:///${HTML_FILE_PATH.replace(/\\/g, '/')}`;

function getChromeExecutable() {
  const candidates = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe') : null,
  ].filter(Boolean);

  for (const cand of candidates) {
    if (fs.existsSync(cand)) {
      return cand;
    }
  }
  return null;
}

async function runPuppeteerTest() {
  const chromeExe = getChromeExecutable();
  console.log('================================================================');
  console.log('   Test 2: Minimal Puppeteer Test with Local HTML               ');
  console.log('================================================================');
  console.log(`Chrome Executable   : ${chromeExe || '(Default Puppeteer)'}`);
  console.log(`Temporary Profile   : ${TEMP_USER_DATA_DIR}`);
  console.log(`Target Local HTML   : ${HTML_FILE_URL}`);
  console.log('----------------------------------------------------------------');

  if (!fs.existsSync(TEMP_USER_DATA_DIR)) {
    fs.mkdirSync(TEMP_USER_DATA_DIR, { recursive: true });
  }

  const launchArgs = [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--window-size=1200,700',
    '--window-position=40,40',
  ];

  const browser = await puppeteer.launch({
    headless: false,
    executablePath: chromeExe || undefined,
    userDataDir: TEMP_USER_DATA_DIR,
    defaultViewport: null,
    args: launchArgs,
  });

  const browserProc = browser.process ? browser.process() : null;
  const pid = browserProc ? browserProc.pid : 'unknown';
  console.log(`[Puppeteer Test] Browser launched with PID: ${pid}`);

  const pages = await browser.pages();
  const page = pages.length > 0 ? pages[0] : await browser.newPage();

  console.log(`[Puppeteer Test] Navigating to: ${HTML_FILE_URL}`);
  const navResponse = await page.goto(HTML_FILE_URL, { waitUntil: 'load' });

  const url = page.url();
  const title = await page.title();
  const viewport = page.viewport();
  
  const pageMetrics = await page.evaluate(() => {
    const el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
    return {
      windowInnerWidth: window.innerWidth,
      windowInnerHeight: window.innerHeight,
      windowOuterWidth: window.outerWidth,
      windowOuterHeight: window.outerHeight,
      devicePixelRatio: window.devicePixelRatio,
      visibilityState: document.visibilityState,
      elementFromPointCenter: el ? {
        tagName: el.tagName,
        className: el.className,
        id: el.id,
        innerText: (el.innerText || '').slice(0, 100),
      } : null,
      bodyText: document.body ? document.body.innerText.replace(/\s+/g, ' ').trim() : '',
    };
  });

  console.log('\n[Puppeteer Diagnostic Logs]:');
  console.log(`  • Executable Path        : ${chromeExe || '(Default Puppeteer)'}`);
  console.log(`  • Launch Arguments       : ${JSON.stringify(launchArgs)}`);
  console.log(`  • Browser Process ID     : ${pid}`);
  console.log(`  • Page URL               : ${url}`);
  console.log(`  • HTTP Status            : ${navResponse ? navResponse.status() : 'N/A'}`);
  console.log(`  • Page Title             : "${title}"`);
  console.log(`  • Puppeteer Viewport     : ${viewport ? JSON.stringify(viewport) : 'null (defaultViewport: null)'}`);
  console.log(`  • Window Inner Dimensions: ${pageMetrics.windowInnerWidth}x${pageMetrics.windowInnerHeight}`);
  console.log(`  • Window Outer Dimensions: ${pageMetrics.windowOuterWidth}x${pageMetrics.windowOuterHeight}`);
  console.log(`  • Document Visibility    : ${pageMetrics.visibilityState}`);
  console.log(`  • Element From Point     : ${JSON.stringify(pageMetrics.elementFromPointCenter)}`);
  console.log(`  • Body Text Sample       : "${pageMetrics.bodyText.slice(0, 100)}..."`);

  // Inspect window handle and session
  if (pid && pid !== 'unknown') {
    const info = getWindowInfo(pid);
    console.log('\n[Puppeteer Desktop & Session Diagnostics]:');
    console.log(`  • Process Session ID     : ${info.TargetProcessSession}`);
    console.log(`  • Current Shell Session  : ${info.ConsoleSession}`);
    console.log(`  • Belongs to User Desktop: ${info.SameDesktopSession ? 'YES' : 'NO'}`);
    console.log(`  • MainWindowHandle       : ${info.MainWindowHandle}`);
    console.log(`  • MainWindowTitle        : "${info.MainWindowTitle || ''}"`);
    console.log(`  • Primary Screen Bounds  : ${info.DisplayBounds}`);
    console.log(`  • Screen Working Area    : ${info.DisplayWorkingArea}`);
  }

  console.log('\n================================================================');
  console.log('>>> Puppeteer browser window is OPEN.');
  console.log('>>> The window will remain open indefinitely.');
  console.log('>>> Please check your screen now:');
  console.log('    Do you see the blue card with orange border and');
  console.log('    "CHROME RENDERING TEST" text, or is it blank white?');
  console.log('>>> Close the browser window or press Ctrl+C in this terminal when finished.');
  console.log('================================================================\n');

  browser.on('disconnected', () => {
    console.log('\n[Puppeteer Test] Browser was disconnected/closed.');
    try {
      fs.rmSync(TEMP_USER_DATA_DIR, { recursive: true, force: true });
      console.log('[Puppeteer Test] Cleaned up temporary profile.');
    } catch (_) {}
    process.exit(0);
  });

  process.on('SIGINT', async () => {
    console.log('\n[Puppeteer Test] Received SIGINT. Closing browser...');
    try {
      await browser.close();
    } catch (_) {}
    try {
      fs.rmSync(TEMP_USER_DATA_DIR, { recursive: true, force: true });
    } catch (_) {}
    process.exit(0);
  });
}

runPuppeteerTest().catch((err) => {
  console.error('[Puppeteer Test Error]:', err);
  process.exit(1);
});
