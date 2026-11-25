/**
 * Test 1: Direct Chrome Launch (No Puppeteer)
 * 
 * Objectives:
 * 1. Launches installed Google Chrome directly using child_process.spawn.
 * 2. Uses a fresh temporary profile directory (preserves existing Naukri session & profile).
 * 3. Opens local HTML file: chrome_rendering_test.html.
 * 4. Inspects window visibility, screen coordinates, process session ID, and desktop session.
 * 5. Does NOT close the window after 8 or 15 seconds. Keeps running until the user manually closes it or hits Ctrl+C.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const { getWindowInfo } = require('./get_window_info');

const TEMP_USER_DATA_DIR = path.join(os.tmpdir(), `jobpilot_direct_chrome_${Date.now()}`);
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

const chromeExe = getChromeExecutable();
if (!chromeExe) {
  console.error('[Error] Google Chrome executable could not be found.');
  process.exit(1);
}

if (!fs.existsSync(TEMP_USER_DATA_DIR)) {
  fs.mkdirSync(TEMP_USER_DATA_DIR, { recursive: true });
}

console.log('================================================================');
console.log('   Test 1: Direct Google Chrome Launch (No Puppeteer)          ');
console.log('================================================================');
console.log(`Chrome Executable   : ${chromeExe}`);
console.log(`Temporary Profile   : ${TEMP_USER_DATA_DIR}`);
console.log(`Target Local HTML   : ${HTML_FILE_URL}`);
console.log('Launch Arguments    : --user-data-dir, --no-first-run, --no-default-browser-check');
console.log('----------------------------------------------------------------');

// Launch Chrome directly with minimal arguments (no GPU overrides)
const chromeArgs = [
  `--user-data-dir=${TEMP_USER_DATA_DIR}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--window-size=1200,700',
  '--window-position=40,40',
  HTML_FILE_URL,
];

const chromeProc = spawn(chromeExe, chromeArgs, {
  detached: false,
  stdio: 'ignore',
});

const pid = chromeProc.pid;
console.log(`[Direct Chrome] Launched Chrome with Process ID (PID): ${pid}`);

// Check Windows session and coordinates after 2.5s
setTimeout(() => {
  const info = getWindowInfo(pid);
  console.log('\n[Direct Chrome Desktop & Session Diagnostics]:');
  console.log(`  • Process Session ID     : ${info.TargetProcessSession}`);
  console.log(`  • Current Shell Session  : ${info.ConsoleSession}`);
  console.log(`  • Belongs to User Desktop: ${info.SameDesktopSession ? 'YES' : 'NO'}`);
  console.log(`  • Main Window Handle     : ${info.MainWindowHandle}`);
  console.log(`  • Main Window Title      : "${info.MainWindowTitle || ''}"`);
  console.log(`  • Primary Screen Bounds  : ${info.DisplayBounds}`);
  console.log(`  • Screen Working Area    : ${info.DisplayWorkingArea}`);

  console.log('\n================================================================');
  console.log('>>> Chrome window is OPEN.');
  console.log('>>> The window will remain open indefinitely.');
  console.log('>>> Please check your screen now:');
  console.log('    Do you see the blue card with orange border and');
  console.log('    "CHROME RENDERING TEST" text, or is it blank white?');
  console.log('>>> Close the browser window or press Ctrl+C in this terminal when finished.');
  console.log('================================================================\n');
}, 2500);

// Keep Node process running until Chrome exits or user closes it
chromeProc.on('exit', (code, signal) => {
  console.log(`\n[Direct Chrome] Chrome window was closed (exit code: ${code}, signal: ${signal}).`);
  try {
    fs.rmSync(TEMP_USER_DATA_DIR, { recursive: true, force: true });
    console.log('[Direct Chrome] Cleaned up temporary profile.');
  } catch (_) {}
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('\n[Direct Chrome] Received SIGINT. Terminating Chrome...');
  try {
    chromeProc.kill();
  } catch (_) {}
  try {
    fs.rmSync(TEMP_USER_DATA_DIR, { recursive: true, force: true });
  } catch (_) {}
  process.exit(0);
});
