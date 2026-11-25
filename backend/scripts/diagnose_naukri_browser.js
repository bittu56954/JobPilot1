/**
 * Standalone Naukri Browser Diagnostic Script
 * 
 * Objective:
 * 1. Launch installed Google Chrome using Puppeteer with headless: false.
 * 2. Use a dedicated, fresh temporary diagnostic profile (separate from existing naukri_browser_profile).
 * 3. Use minimal launch arguments (no --disable-gpu, --disable-software-rasterizer, or CDP window hacks).
 * 4. Display a high-contrast local test page: "VISIBLE CHROME RENDERING TEST".
 * 5. Allow visual verification of Chrome window rendering.
 * 6. Print PID, executable path, browser version, page title, URL, readyState, body text, and errors.
 * 7. Navigate to https://www.naukri.com/nlogin/login and collect HTTP status, console errors, page errors, and failed requests.
 * 8. Accurately inspect the Windows main window handle and all child/descendant Chrome processes.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const puppeteer = require('puppeteer');

// 1. Fresh, isolated temporary profile directory
const DIAGNOSTIC_PROFILE_DIR = path.join(os.tmpdir(), `jobpilot_chrome_diag_${Date.now()}`);

function sanitizeUrl(rawUrl = '') {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
  } catch {
    return rawUrl.split('?')[0].split('#')[0];
  }
}

function getProcessWindowDetails(targetPid) {
  if (!targetPid || isNaN(targetPid)) return { handle: 0, responding: false, title: '' };
  try {
    const psScript = `
      $proc = Get-Process -Id ${targetPid} -ErrorAction SilentlyContinue
      if ($proc) {
        $children = Get-CimInstance Win32_Process -Filter "ParentProcessId = ${targetPid}" | Select-Object -ExpandProperty ProcessId
        $allPids = @(${targetPid}) + @($children)
        $pList = Get-Process -Id $allPids -ErrorAction SilentlyContinue
        $foundHandle = 0
        $foundTitle = ""
        $isResp = $proc.Responding
        foreach ($p in $pList) {
          if ($p.MainWindowHandle -ne 0) {
            $foundHandle = $p.MainWindowHandle
            $foundTitle = $p.MainWindowTitle
            break
          }
        }
        Write-Output ("Handle:" + $foundHandle + ", Responding:" + $isResp + ", Title:" + $foundTitle + ", MainProcHandle:" + $proc.MainWindowHandle)
      } else {
        Write-Output "NotFound"
      }
    `;
    const output = execFileSync('powershell.exe', ['-NoProfile', '-Command', psScript], {
      encoding: 'utf8',
      timeout: 6000
    }).trim();
    return { raw: output };
  } catch (err) {
    return { error: err.message };
  }
}

async function runDiagnostic() {
  console.log('================================================================');
  console.log('      JobPilot AI - Naukri Browser Rendering Diagnostic        ');
  console.log('================================================================\n');

  console.log(`[Diagnostic] Temporary Profile Directory: ${DIAGNOSTIC_PROFILE_DIR}`);
  if (!fs.existsSync(DIAGNOSTIC_PROFILE_DIR)) {
    fs.mkdirSync(DIAGNOSTIC_PROFILE_DIR, { recursive: true });
  }

  // Detect installed Chrome executable
  let executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || '';
  if (!executablePath) {
    const candidates = [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe') : null,
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    ].filter(Boolean);

    for (const cand of candidates) {
      if (fs.existsSync(cand)) {
        executablePath = cand;
        break;
      }
    }
  }

  console.log(`[Diagnostic] Target Executable: ${executablePath || '(Puppeteer default)'}`);

  // Minimal launch arguments strictly per specification:
  // No --disable-gpu, no --disable-software-rasterizer, no CDP window manipulation.
  const launchArgs = [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--window-size=1280,800',
  ];

  console.log(`[Diagnostic] Launch options: headless=false, args=${JSON.stringify(launchArgs)}`);

  let browser;
  try {
    browser = await puppeteer.launch({
      headless: false,
      executablePath: executablePath || undefined,
      userDataDir: DIAGNOSTIC_PROFILE_DIR,
      defaultViewport: null,
      args: launchArgs,
    });
  } catch (launchErr) {
    console.error(`[Diagnostic] Failed to launch browser: ${launchErr.message}`);
    process.exit(1);
  }

  const browserProc = browser.process ? browser.process() : null;
  const browserPid = browserProc ? browserProc.pid : 'unknown';
  const browserVersion = await browser.version();

  console.log(`\n[Diagnostic] Browser Process ID: ${browserPid}`);
  console.log(`[Diagnostic] Executable Path: ${executablePath}`);
  console.log(`[Diagnostic] Browser Version: ${browserVersion}`);

  const pages = await browser.pages();
  const page = pages.length > 0 ? pages[0] : await browser.newPage();

  // Track page console errors, uncaught errors, and network failures
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text().slice(0, 200));
    }
  });

  page.on('pageerror', (err) => {
    pageErrors.push((err.message || String(err)).slice(0, 200));
  });

  page.on('requestfailed', (req) => {
    failedRequests.push({
      url: sanitizeUrl(req.url()),
      failure: req.failure() ? req.failure().errorText : 'failed',
      resourceType: req.resourceType(),
    });
  });

  // STEP 1: Render Local Test Page (High Contrast)
  console.log('\n----------------------------------------------------------------');
  console.log('STEP 1: Rendering Local Test Page (Contrasting Background & Text)');
  console.log('----------------------------------------------------------------');

  const testHtml = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>VISIBLE CHROME RENDERING TEST</title>
      <style>
        body {
          margin: 0;
          padding: 40px;
          background-color: #0f172a;
          color: #38bdf8;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 100vh;
          box-sizing: border-box;
        }
        .container {
          background-color: #1e293b;
          border: 3px solid #38bdf8;
          border-radius: 12px;
          padding: 40px;
          text-align: center;
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);
          max-width: 800px;
        }
        h1 {
          font-size: 32px;
          margin-bottom: 16px;
          color: #f8fafc;
          letter-spacing: 1px;
        }
        p {
          font-size: 18px;
          color: #94a3b8;
          line-height: 1.6;
        }
        .badge {
          display: inline-block;
          background: #0284c7;
          color: #ffffff;
          padding: 8px 16px;
          border-radius: 9999px;
          font-weight: bold;
          margin-top: 20px;
          font-size: 16px;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <h1>VISIBLE CHROME RENDERING TEST</h1>
        <p>If you can read this text and see the dark slate container with cyan accents, Google Chrome GPU and compositor rendering is functioning normally in this desktop window session.</p>
        <div class="badge">STATUS: RENDERED OK</div>
      </div>
    </body>
    </html>
  `;

  await page.setContent(testHtml, { waitUntil: 'load' });

  // Gather Step 1 Diagnostics
  const step1Title = await page.title();
  const step1Url = page.url();
  const step1Eval = await page.evaluate(() => ({
    readyState: document.readyState,
    bodyText: document.body ? (document.body.innerText || '').trim().replace(/\s+/g, ' ') : '',
  }));
  const winDiag1 = getProcessWindowDetails(browserPid);

  console.log(`  • URL: ${step1Url}`);
  console.log(`  • Page Title: ${step1Title}`);
  console.log(`  • Ready State: ${step1Eval.readyState}`);
  console.log(`  • Body Text Preview: "${step1Eval.bodyText.slice(0, 120)}..."`);
  console.log(`  • Windows Window Diagnostic: ${winDiag1.raw || winDiag1.error || 'N/A'}`);
  console.log(`  • Console Errors: ${consoleErrors.length}`);
  console.log(`  • Page Errors: ${pageErrors.length}`);

  console.log('\n>>> Please inspect the opened Chrome browser window now.');
  console.log('>>> Pausing for 8 seconds before proceeding to Naukri login test...');
  await new Promise((r) => setTimeout(r, 8000));

  // STEP 2: Navigate to Naukri Login Page
  console.log('\n----------------------------------------------------------------');
  console.log('STEP 2: Navigating to https://www.naukri.com/nlogin/login');
  console.log('----------------------------------------------------------------');

  // Reset counters for step 2
  consoleErrors.length = 0;
  pageErrors.length = 0;
  failedRequests.length = 0;

  let naukriResponse = null;
  let navigationError = null;

  try {
    naukriResponse = await page.goto('https://www.naukri.com/nlogin/login', {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });
  } catch (navErr) {
    navigationError = navErr.message;
    console.error(`[Diagnostic] Navigation error: ${navErr.message}`);
  }

  // Short pause to let page settle
  await new Promise((r) => setTimeout(r, 4000));

  const step2Title = await page.title().catch(() => '(Failed to get title)');
  const step2Url = sanitizeUrl(page.url());
  const step2Status = naukriResponse ? (typeof naukriResponse.status === 'function' ? naukriResponse.status() : naukriResponse.status) : 'No response';
  
  let step2Eval = { readyState: 'unknown', bodyText: '' };
  try {
    step2Eval = await page.evaluate(() => ({
      readyState: document.readyState,
      bodyText: document.body ? (document.body.innerText || '').trim().replace(/\s+/g, ' ') : '',
      childCount: document.body ? document.body.children.length : 0,
    }));
  } catch (evErr) {
    step2Eval.error = evErr.message;
  }

  const winDiag2 = getProcessWindowDetails(browserPid);

  console.log(`  • Target URL: ${step2Url}`);
  console.log(`  • HTTP Status: ${step2Status}`);
  console.log(`  • Page Title: ${step2Title}`);
  console.log(`  • Ready State: ${step2Eval.readyState}`);
  console.log(`  • Body Children Count: ${step2Eval.childCount !== undefined ? step2Eval.childCount : 'N/A'}`);
  console.log(`  • Body Text Length: ${step2Eval.bodyText ? step2Eval.bodyText.length : 0} chars`);
  console.log(`  • Body Text Preview: "${(step2Eval.bodyText || '').slice(0, 140)}..."`);
  console.log(`  • Windows Window Diagnostic: ${winDiag2.raw || winDiag2.error || 'N/A'}`);
  console.log(`  • Console Errors (${consoleErrors.length}): ${consoleErrors.length > 0 ? JSON.stringify(consoleErrors.slice(0, 3)) : 'None'}`);
  console.log(`  • Page Errors (${pageErrors.length}): ${pageErrors.length > 0 ? JSON.stringify(pageErrors.slice(0, 3)) : 'None'}`);
  console.log(`  • Failed Requests (${failedRequests.length}): ${failedRequests.length > 0 ? JSON.stringify(failedRequests.slice(0, 5)) : 'None'}`);

  console.log('\n================================================================');
  console.log('DIAGNOSTIC COMPLETE. The browser window will stay open for 15 seconds.');
  console.log('Inspect what is visually visible on your screen right now:');
  console.log('1. Did you see the dark blue "VISIBLE CHROME RENDERING TEST" screen?');
  console.log('2. Does the Naukri login page display visually, or is it blank white?');
  console.log('================================================================\n');

  await new Promise((r) => setTimeout(r, 15000));

  try {
    await browser.close();
    console.log('[Diagnostic] Browser closed successfully.');
  } catch (_) {}

  // Cleanup temporary diagnostic profile
  try {
    fs.rmSync(DIAGNOSTIC_PROFILE_DIR, { recursive: true, force: true });
    console.log(`[Diagnostic] Cleaned up temporary diagnostic profile: ${DIAGNOSTIC_PROFILE_DIR}`);
  } catch (_) {
    // Non-fatal if locked momentarily by Windows
  }
}

runDiagnostic().catch((err) => {
  console.error('[Diagnostic Fatal Error]:', err);
  process.exit(1);
});
