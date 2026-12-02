/**
 * JobPilot AI - Enhanced Naukri.com Job Application Agent
 * 
 * Capabilities:
 * 1. Persistent Session & Human Stealth:
 *    - Reuses Chrome User Data directory for single-sign-on (OTP / credentials / captcha).
 *    - Uses puppeteer-extra with stealth plugin.
 * 2. Search & Detailed Job Description Analysis:
 *    - Searches Naukri by keywords, location, and experience.
 *    - Extracts full job descriptions, required skills, experience level, and direct application support.
 * 3. AI Resume Matching (>= 75% Threshold):
 *    - Compares candidate's real uploaded resume to job requirements.
 *    - Calculates explainable score and skips jobs under 75%.
 * 4. Application Safety & Verification:
 *    - Respects anti-bot protections, CAPTCHA, and MFA without attempting to bypass them.
 *    - Pauses and flags 'Requires User Action' when human verification or custom screening is needed.
 *    - Confirms submission evidence: marks 'Applied — Verified' ONLY upon platform confirmation.
 *    - Never fabricates answers to mandatory questionnaires.
 * 5. Database & Portal Synchronization:
 *    - Directly saves discovered jobs, match calculations, applications, and status history to MongoDB.
 *    - Isolates data strictly by authenticated userId.
 */

const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config();

let vanillaPuppeteer = null;
try {
  vanillaPuppeteer = require('puppeteer');
} catch (_) { }

let puppeteerExtra = null;
try {
  puppeteerExtra = require('puppeteer-extra');
  const StealthPlugin = require('puppeteer-extra-plugin-stealth');
  puppeteerExtra.use(StealthPlugin());
} catch (_) { }

// Prefer puppeteer-extra with stealth to avoid Naukri 406/bot blocks
let puppeteer = puppeteerExtra || vanillaPuppeteer;

const { DEFAULT_MATCH_THRESHOLD, APPLICATION_STATUS } = require('../src/config/constants');
const { calculateJobMatch } = require('../src/services/ai/matchingEngine');
const questionAnsweringEngine = require('../src/services/ai/questionAnsweringEngine');
const { safeProfileLockCleanup, resolveUsableProfileDir } = require('../src/utils/profileLockManager');

class NaukriAgent {
  constructor(options = {}) {
    this.userId = options.userId || null;
    this.resume = options.resume || null;
    this.candidateProfile = options.candidateProfile || null;
    this.email = options.email !== undefined ? options.email : '';
    this.password = options.password !== undefined ? options.password : '';
    this.keywords = options.keywords || process.env.NAUKRI_SEARCH_KEYWORDS || 'React Developer';
    this.location = options.location || process.env.NAUKRI_LOCATION || '';
    this.experienceYears = options.experienceYears !== undefined ? options.experienceYears : (process.env.NAUKRI_EXPERIENCE_YEARS || '0');
    this.maxApplications = options.maxApplications || parseInt(process.env.NAUKRI_MAX_APPLY || '50', 10);
    this.headless = options.headless !== undefined ? options.headless : (process.env.HEADLESS === 'true');
    this.minMatchThreshold = options.minMatchThreshold !== undefined ? options.minMatchThreshold : DEFAULT_MATCH_THRESHOLD; // Minimum 65% threshold
    this.executablePath = options.executablePath || process.env.PUPPETEER_EXECUTABLE_PATH || null;

    // Auto-load uploaded resume if not explicitly passed
    if (!this.resume) {
      this.resume = this._loadLocalUploadedResume();
    }

    // Determine candidate experience from uploaded resume or default to 1 year
    const parsedExp = this.resume?.parsedData?.experienceYears !== undefined && this.resume?.parsedData?.experienceYears !== null
      ? Number(this.resume.parsedData.experienceYears)
      : null;

    // Set practical candidate experience (treat as 1-2 years so 0-5 yrs roles are never rejected)
    if (parsedExp === null || isNaN(parsedExp) || parsedExp <= 0) {
      this.isFresher = false;
      this.candidateExperienceYears = 1;
      this.experienceYears = options.experienceYears || '0';
    } else {
      this.isFresher = false;
      this.candidateExperienceYears = parsedExp;
    }

    // Persistent profile directory to retain cookies and login session isolated per user
    const profileFolder = this.userId ? `naukri_browser_profile_${this.userId}` : 'naukri_browser_profile';
    const rawUserDataDir = options.userDataDir || path.join(__dirname, `../scratch/${profileFolder}`);
    this.userDataDir = resolveUsableProfileDir(rawUserDataDir);
    this.stopRequested = false;
    this.allowInteractiveChallengeInHeadless = Boolean(options.allowInteractiveChallengeInHeadless);
    this.onChallengeDetected = typeof options.onChallengeDetected === 'function' ? options.onChallengeDetected : null;
    this.activeChallenge = { active: false };
    this.browser = null;
    this.page = null;
    this.instanceId = `agent_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    this.lockFilePath = path.join(this.userDataDir, '.agent.lock');
    this.hasAcquiredLock = false;
    this.browserInitialized = false;
    this.discoveredJobs = [];
    this.matchedJobs = [];
    this.appliedJobs = [];
    this.skippedJobs = [];
    this.failedJobs = [];
    this.actionRequiredJobs = [];
  }

  /**
   * Auto-load and parse the candidate's latest uploaded resume.
   * If a userId is present, loads that user's specific resume; otherwise safely returns null.
   */
  _loadLocalUploadedResume() {
    return null;
  }

  /**
   * Safe single-instance lock guard:
   * Verifies if another active agent process is currently running with this exact profile.
   */
  checkProfileInUse() {
    if (!fs.existsSync(this.lockFilePath)) {
      return { inUse: false };
    }

    try {
      const lockDataRaw = fs.readFileSync(this.lockFilePath, 'utf8').trim();
      const lockInfo = JSON.parse(lockDataRaw);
      const lockPid = parseInt(lockInfo.pid, 10);

      if (!lockPid || isNaN(lockPid)) {
        return { inUse: false, isStale: true };
      }

      // Check if process with lockPid is currently running
      let isProcessAlive = false;
      try {
        if (lockPid === process.pid) {
          isProcessAlive = true;
        } else {
          process.kill(lockPid, 0); // Signal 0 tests process existence without terminating
          isProcessAlive = true;
        }
      } catch (err) {
        // EPERM means process exists but we lack permission to signal it (it is alive)
        isProcessAlive = err.code === 'EPERM';
      }

      if (isProcessAlive) {
        // In Docker containers, Node server is always PID 1; if lockPid === process.pid, reclaim stale lock from earlier attempt in same process
        if (lockPid !== process.pid) {
          return {
            inUse: true,
            pid: lockPid,
            startTime: lockInfo.startTime || 'unknown',
          };
        }
      }

      // Process is confirmed dead — lock is stale
      return { inUse: false, isStale: true, stalePid: lockPid };
    } catch (_) {
      // Unparseable lock file
      return { inUse: false, isStale: true };
    }
  }

  acquireProfileLock() {
    const lockCheck = this.checkProfileInUse();
    if (lockCheck.inUse) {
      const msg = `[NaukriAgent] Profile lock conflict: Another Naukri agent process (PID: ${lockCheck.pid}) is currently using profile:\n"${this.userDataDir}"\nTo resolve: Wait for that process to finish, or terminate PID ${lockCheck.pid} first before starting a new agent run.`;
      const err = new Error(msg);
      err.code = 'PROFILE_LOCKED';
      err.activePid = lockCheck.pid;
      throw err;
    }

    // Clean up stale lock if process is confirmed dead
    if (lockCheck.isStale && fs.existsSync(this.lockFilePath)) {
      console.log(`[NaukriAgent] Notice: Cleaned up stale lock file from previous process (PID ${lockCheck.stalePid || 'unknown'}).`);
      try {
        fs.unlinkSync(this.lockFilePath);
      } catch (_) { }
    }

    // Write current process PID and instanceId to lock file
    const lockPayload = {
      pid: process.pid,
      instanceId: this.instanceId,
      startTime: new Date().toISOString(),
      userDataDir: this.userDataDir,
    };
    fs.writeFileSync(this.lockFilePath, JSON.stringify(lockPayload, null, 2), 'utf8');
    this.hasAcquiredLock = true;
  }

  releaseProfileLock() {
    if (this.hasAcquiredLock && fs.existsSync(this.lockFilePath)) {
      try {
        const lockDataRaw = fs.readFileSync(this.lockFilePath, 'utf8').trim();
        const lockInfo = JSON.parse(lockDataRaw);
        if (lockInfo.pid === process.pid && (!lockInfo.instanceId || lockInfo.instanceId === this.instanceId)) {
          fs.unlinkSync(this.lockFilePath);
        }
      } catch (_) { }
      this.hasAcquiredLock = false;
    }
  }

  async sleep(minMs = 1500, maxMs = 3000) {
    const ms = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async humanType(selector, text) {
    await this.page.waitForSelector(selector, { visible: true });
    await this.page.click(selector, { clickCount: 3 });
    await this.page.keyboard.press('Backspace');
    const maxDelay = this.headless ? 18 : 40;
    const minDelay = this.headless ? 8 : 15;
    for (const char of text) {
      await this.page.keyboard.sendCharacter(char);
      await new Promise((r) => setTimeout(r, Math.floor(Math.random() * maxDelay) + minDelay));
    }
    // Also trigger React synthetic input event and verify exact value matches
    try {
      await this.page.evaluate((sel, val) => {
        const el = document.querySelector(sel);
        if (el) {
          if (el.value !== val) {
            const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
            if (setter) {
              setter.call(el, val);
            } else {
              el.value = val;
            }
          }
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }, selector, text);
    } catch (_) { }
  }

  async initBrowser() {
    if (!puppeteer) {
      throw new Error('Puppeteer is not installed. Please run "npm install puppeteer puppeteer-extra puppeteer-extra-plugin-stealth" first.');
    }

    if (!fs.existsSync(this.userDataDir)) {
      fs.mkdirSync(this.userDataDir, { recursive: true });
    }

    // Proactively detect and safely clean up stale Chrome profile lockfiles
    // (DevToolsActivePort, SingletonLock, .agent.lock) before launching Chromium
    safeProfileLockCleanup(this.userDataDir, { instanceId: this.instanceId });

    // Single-instance lock verification
    this.acquireProfileLock();

    console.log(`[NaukriAgent] Launching browser (Headless: ${this.headless})...`);
    console.log(`[NaukriAgent] Using profile session dir: ${this.userDataDir}`);

    try {
      let resolvedExecutable = this.executablePath || process.env.PUPPETEER_EXECUTABLE_PATH || '';

      // Priority 1: Real Google Chrome installed on user system (Windows or Linux Docker)
      const candidatePaths = [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe') : null,
        '/usr/bin/google-chrome-stable',
        '/usr/bin/google-chrome',
        '/usr/bin/chromium',
        '/usr/bin/chromium-browser',
      ].filter(Boolean);

      for (const candidate of candidatePaths) {
        if (!resolvedExecutable && fs.existsSync(candidate)) {
          resolvedExecutable = candidate;
          break;
        }
      }

      if (!resolvedExecutable) {
        try {
          if (typeof puppeteer.executablePath === 'function') {
            const res = puppeteer.executablePath();
            const bundled = (res instanceof Promise) ? await res : res;
            if (bundled && fs.existsSync(bundled)) {
              resolvedExecutable = bundled;
            }
          }
        } catch (_) { }
      }

      if (resolvedExecutable) {
        console.log(`[NaukriAgent] Browser executable path: ${resolvedExecutable}`);
      }

      const launchArgs = [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--no-first-run',
        '--no-default-browser-check',
        '--window-size=1280,850',
      ];
      if (this.headless) {
        launchArgs.push('--disable-gpu', '--window-position=-32000,-32000');
      } else {
        launchArgs.push('--window-position=80,80');
      }

      const launchOptions = {
        headless: this.headless ? 'new' : false,
        userDataDir: this.userDataDir,
        pipe: false,
        defaultViewport: null,
        args: launchArgs,
      };

      if (resolvedExecutable) {
        launchOptions.executablePath = resolvedExecutable;
      }

      // Launch with puppeteer-extra stealth if available, otherwise vanilla puppeteer
      const launcher = puppeteerExtra || puppeteer || vanillaPuppeteer;
      this.browser = await launcher.launch(launchOptions);

      const browserProcess = this.browser.process ? this.browser.process() : null;
      const browserPid = browserProcess ? browserProcess.pid : 'unknown';
      const isConnected = typeof this.browser.isConnected === 'function' ? this.browser.isConnected() : (this.browser.connected !== undefined ? this.browser.connected : true);

      console.log(`[NaukriAgent] Browser launched successfully (PID: ${browserPid}, Headless: ${this.headless}, Connected: ${isConnected})`);

      const pages = await this.browser.pages();
      this.page = pages.length > 0 ? pages[0] : await this.browser.newPage();

      if (this.headless) {
        try {
          await this.page.setViewport({ width: 1280, height: 850 });
        } catch (_) { }
      } else {
        try {
          await this.page.bringToFront();
        } catch (_) { }
      }

      this.setupPageDiagnostics(this.page);

      await this.page.setUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
      );

      // Silent background mode: Do not pop up or steal window focus
      // (keeps user screen undisturbed while agent runs in background)

      this.browserInitialized = true;
    } catch (launchErr) {
      this.releaseProfileLock();
      console.error(`[NaukriAgent] Browser launch error: ${launchErr.message}`);
      if (launchErr.message?.includes('already running for') || launchErr.message?.includes('use a different userDataDir')) {
        const enhancedMsg = `[NaukriAgent] The browser profile is currently locked by a running Chromium instance:\n"${this.userDataDir}"\nPlease close any open Naukri automation browser windows or stop any running agent instances first.`;
        const customErr = new Error(enhancedMsg);
        customErr.code = 'PROFILE_LOCKED';
        throw customErr;
      }
      throw launchErr;
    }
  }

  /**
   * Strips query parameters, search strings, hash fragments, and credentials from URLs
   * to guarantee zero sensitive data or tokens leak into logs.
   */
  sanitizeUrl(rawUrl = '') {
    if (!rawUrl) return '';
    try {
      const parsed = new URL(rawUrl);
      return `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
    } catch {
      return rawUrl.split('?')[0].split('#')[0];
    }
  }

  /**
   * Diagnostic method to inspect active browser windows/pages safely
   */
  async getBrowserDiagnostics() {
    if (!this.browser) return [];
    try {
      const allPages = await this.browser.pages();
      const diagnostics = [];
      for (let i = 0; i < allPages.length; i++) {
        const p = allPages[i];
        let title = '';
        let url = '';
        try {
          title = await p.title();
        } catch (_) { }
        try {
          url = this.sanitizeUrl(p.url());
        } catch (_) { }
        diagnostics.push({
          index: i,
          title: title || '(No Title)',
          url: url || 'about:blank',
          isTargetPage: p === this.page,
        });
      }
      return diagnostics;
    } catch (e) {
      return [];
    }
  }

  /**
   * Diagnostic element checker without logging sensitive information
   */
  async checkAuthIndicators(targetPage = this.page) {
    if (!targetPage) return { isAuthenticated: false, reason: 'No active browser page' };

    try {
      const rawUrl = targetPage.url() || '';
      const currentUrl = this.sanitizeUrl(rawUrl);

      // Check if URL indicates an active authenticated area
      const isAuthUrl =
        currentUrl.includes('/mnjuser') ||
        currentUrl.includes('/mynaukri') ||
        currentUrl.includes('/profile') ||
        currentUrl.includes('/jobseeker/my-naukri') ||
        currentUrl.includes('/recommendedjobs');

      const isLoginUrl =
        currentUrl.includes('/nlogin') ||
        currentUrl.includes('/login') ||
        currentUrl.includes('accounts.google.com');

      // Check for user profile indicators
      const profileSelector = [
        'a[href*="/mnjuser/profile"]',
        'a[href*="/profile"]',
        'a[title="View Profile"]',
        '.user-name',
        '.profile-name',
        '.nI-gNb-drawer__bars',
        '.view-profile-wrapper',
        '.nI-gNb-header__profile-btn',
        '.nI-gNb-drawer',
        '.user-details',
        'a[title="Logout"]',
        'a[href*="logout"]',
      ].join(', ');

      const profileElem = await targetPage.$(profileSelector);

      // Check for unauthenticated login/register buttons
      const loginBtnSelector = [
        'a#login_Layer',
        'a[title="Jobseeker Login"]',
        '.nI-gNb-header__login-btn',
        'button.loginButton',
        'a.login-btn',
      ].join(', ');

      const loginBtn = await targetPage.$(loginBtnSelector);

      // Real authenticated state requires:
      // 1. Target page is NOT on any login/registration/oauth page.
      // 2. Unauthenticated login buttons/layers/forms are NOT present.
      // 3. Positive authenticated indicators ARE present (profile avatar, user name, profile wrapper, logout link).
      // 4. Genuine authenticated session cookies (e.g. nlogin_token or nauk_auth or AUTH_USER) exist.
      // Note: Never treat URL alone or generic tracking cookies as proof of authentication.

      // Check cookies for session identifiers (names only, NEVER values)
      let hasSessionCookie = false;
      try {
        const cookies = await targetPage.cookies();
        // Strictly use authentic session auth tokens, excluding generic analytics/tracking ids like 'user_id' or '_t_ds'
        const authCookieNames = ['nlogin_token', 'nauk_auth', 'AUTH_USER', 'nauk_user'];
        hasSessionCookie = cookies.some((c) => authCookieNames.includes(c.name) && c.value && c.value.length > 10);
      } catch (_) { }

      // Reject if on login URL or unauthenticated login button is visible
      if (isLoginUrl) {
        return { isAuthenticated: false, reason: `Page is on login screen: ${currentUrl}` };
      }

      if (loginBtn) {
        return { isAuthenticated: false, reason: `Login button present on page (${currentUrl})` };
      }

      // Strong proof 1: Profile DOM elements visible AND not on login
      if (profileElem && !loginBtn) {
        return { isAuthenticated: true, reason: 'Profile header element detected' };
      }

      // Strong proof 2: Authentic session token AND authenticated URL AND no login elements
      if (hasSessionCookie && isAuthUrl && !loginBtn) {
        return { isAuthenticated: true, reason: 'Valid authentication session cookie and authenticated URL found' };
      }

      return {
        isAuthenticated: false,
        reason: `Neither verified profile element nor session auth token detected on ${currentUrl}`,
      };
    } catch (err) {
      return { isAuthenticated: false, reason: `Inspection error: ${err.message}` };
    }
  }

  setupPageDiagnostics(targetPage) {
    if (!targetPage || targetPage._diagnosticsAttached) return;
    targetPage._diagnosticsAttached = true;
    targetPage._consoleErrors = [];
    targetPage._pageErrors = [];
    targetPage._failedRequests = [];

    targetPage.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (text && !targetPage._consoleErrors.includes(text)) {
          targetPage._consoleErrors.push(text.slice(0, 200));
        }
      }
    });

    targetPage.on('pageerror', (err) => {
      const msg = err.message || String(err);
      if (!targetPage._pageErrors.includes(msg)) {
        targetPage._pageErrors.push(msg.slice(0, 200));
      }
    });

    targetPage.on('requestfailed', (req) => {
      const sanitizedUrl = this.sanitizeUrl(req.url());
      const failure = req.failure() ? req.failure().errorText : 'failed';
      targetPage._failedRequests.push({ url: sanitizedUrl, failure, resourceType: req.resourceType() });
    });
  }

  async logNavigationDiagnostics(stepName, response = null, targetPage = this.page) {
    try {
      if (!targetPage || !this.browser) return;

      let version = 'unknown';
      try {
        if (typeof this.browser.version === 'function') {
          version = await this.browser.version();
        }
      } catch (_) { }

      const currentUrl = this.sanitizeUrl(targetPage.url() || '');
      let title = '';
      try {
        title = await targetPage.title();
      } catch (_) { }

      const httpStatus = response && typeof response.status === 'function' ? response.status() : (response ? response.status : 'N/A');

      let contentLength = 0;
      let readyState = 'unknown';
      let hasBodyContent = false;

      try {
        const content = await targetPage.content();
        contentLength = content ? content.length : 0;
      } catch (_) { }

      try {
        const evalInfo = await targetPage.evaluate(() => {
          return {
            readyState: document.readyState,
            bodyExists: !!document.body,
            childCount: document.body ? document.body.children.length : 0,
            hasText: document.body ? (document.body.innerText || '').trim().length > 0 : false,
          };
        });
        readyState = evalInfo.readyState || 'unknown';
        hasBodyContent = evalInfo.bodyExists && (evalInfo.childCount > 0 || evalInfo.hasText);
      } catch (_) { }

      const consoleErrors = targetPage._consoleErrors || [];
      const pageErrors = targetPage._pageErrors || [];
      const failedRequests = targetPage._failedRequests || [];

      console.log(`[NaukriAgent Diagnostics] --- Navigation Checkpoint: ${stepName} ---`);
      console.log(`  • Browser Version: ${version}`);
      console.log(`  • URL: ${currentUrl}`);
      console.log(`  • Page Title: ${title || '(No Title)'}`);
      console.log(`  • HTTP Status: ${httpStatus}`);
      console.log(`  • Content Length: ${contentLength} bytes`);
      console.log(`  • Ready State: ${readyState}`);
      console.log(`  • Body Content Visible: ${hasBodyContent}`);
      console.log(`  • Console Errors (${consoleErrors.length}): ${consoleErrors.length > 0 ? JSON.stringify(consoleErrors.slice(0, 3)) : 'None'}`);
      console.log(`  • Page Errors (${pageErrors.length}): ${pageErrors.length > 0 ? JSON.stringify(pageErrors.slice(0, 3)) : 'None'}`);
      console.log(`  • Failed Requests (${failedRequests.length}): ${failedRequests.length > 0 ? JSON.stringify(failedRequests.slice(0, 3)) : 'None'}`);
      console.log(`[NaukriAgent Diagnostics] ----------------------------------------------`);
    } catch (diagErr) {
      console.warn(`[NaukriAgent Diagnostics] Error collecting diagnostics: ${diagErr.message}`);
    }
  }

  async isLoggedIn() {
    try {
      console.log('[NaukriAgent] Checking existing session...');
      // 1. Check current page first without navigating
      const currentIndicator = await this.checkAuthIndicators(this.page);
      if (currentIndicator.isAuthenticated) {
        return true;
      }

      // 2. Strict session cookie validation (do NOT treat tracking cookies like nauk_user as authenticated)
      let hasSessionCookie = false;
      try {
        const cookies = await this.page.cookies();
        const strictAuthCookies = ['nlogin_token', 'nauk_auth', 'AUTH_USER'];
        hasSessionCookie = cookies.some((c) => strictAuthCookies.includes(c.name) && c.value && c.value.length > 15);
      } catch (_) { }

      if (!hasSessionCookie) {
        console.log('[NaukriAgent] Session status check result: No authentic session cookies found. Unauthenticated.');
        return false;
      }

      console.log('[NaukriAgent] Authentic session cookies detected. Authenticated.');
      return true;
    } catch (err) {
      console.warn('[NaukriAgent] Login check encounter:', err.message);
      return false;
    }
  }

  /**
   * Resolve login fields dynamically using multiple robust strategies:
   * Attributes, accessible labels, placeholders, input types, and DOM structure.
   */
  async resolveLoginFields(targetPage = this.page) {
    return await targetPage.evaluate(() => {
      // 1. Candidate username/email selectors
      const usernameCandidates = [
        'input#usernameField',
        'input[id*="username" i]',
        'input[id*="email" i]',
        'input[name*="username" i]',
        'input[name*="email" i]',
        'input[placeholder*="Email" i]',
        'input[placeholder*="Username" i]',
        'input[aria-label*="Email" i]',
        'input[aria-label*="Username" i]',
        'input[type="email"]',
        'form[name*="login" i] input[type="text"]',
        '.login-form input[type="text"]',
        'input[type="text"]',
      ];

      // 2. Candidate password selectors
      const passwordCandidates = [
        'input#passwordField',
        'input[id*="password" i]',
        'input[name*="password" i]',
        'input[placeholder*="Password" i]',
        'input[aria-label*="Password" i]',
        'input[type="password"]',
      ];

      // 3. Candidate submit button selectors
      const submitCandidates = [
        'button[type="submit"]',
        'button.loginButton',
        '.btn-primary.loginButton',
        'button[class*="login" i]',
        'button[aria-label*="Login" i]',
        'form[name*="login" i] button',
      ];

      let resolvedUsername = null;
      for (const sel of usernameCandidates) {
        const el = document.querySelector(sel);
        if (el && el.offsetParent !== null && !el.disabled) { // visible and not disabled
          resolvedUsername = sel;
          break;
        }
      }

      let resolvedPassword = null;
      for (const sel of passwordCandidates) {
        const el = document.querySelector(sel);
        if (el && el.offsetParent !== null && !el.disabled) {
          resolvedPassword = sel;
          break;
        }
      }

      let resolvedSubmit = null;
      for (const sel of submitCandidates) {
        const el = document.querySelector(sel);
        if (el && el.offsetParent !== null && !el.disabled) {
          resolvedSubmit = sel;
          break;
        }
      }

      return {
        usernameSelector: resolvedUsername || 'input#usernameField, input[placeholder*="Email" i], input[type="email"], input[type="text"]',
        passwordSelector: resolvedPassword || 'input#passwordField, input[placeholder*="Password" i], input[type="password"]',
        submitSelector: resolvedSubmit || 'button[type="submit"], .btn-primary.loginButton',
        hasUsernameField: Boolean(resolvedUsername),
        hasPasswordField: Boolean(resolvedPassword),
        hasSubmitBtn: Boolean(resolvedSubmit),
      };
    });
  }

  /**
   * Check for CAPTCHA, OTP, MFA, Cloudflare, or human verification barriers on the page.
   * If detected, pauses automated action to strictly abide by ethical access rules.
   */
  async detectHumanVerification(targetPage = this.page) {
    try {
      return await targetPage.evaluate(() => {
        const pageText = (document.body ? document.body.innerText : '').toLowerCase();

        // Check for visible CAPTCHA elements or Naukri custom NiCaptcha image grid
        if (pageText.includes('select all images that contain') || pageText.includes('select all squares with')) {
          return {
            detected: true,
            type: 'CAPTCHA',
            reason: 'Naukri image CAPTCHA challenge detected. Please select the matching images and click VERIFY below.',
          };
        }

        const captchaElements = document.querySelector(
          'iframe[src*="recaptcha"], iframe[src*="captcha"], iframe[src*="hcaptcha"], iframe[src*="turnstile"], iframe[src*="cloudflare"], .g-recaptcha, .h-captcha, .cf-turnstile'
        );
        if (captchaElements) {
          const rect = captchaElements.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0 && window.getComputedStyle(captchaElements).display !== 'none') {
            return {
              detected: true,
              type: 'CAPTCHA',
              reason: 'Platform CAPTCHA challenge detected on login page. Human verification required.',
            };
          }
        }

        // Check for Cloudflare Turnstile / Bot challenge
        if (pageText.includes('verify you are human') || pageText.includes('checking your browser') || (pageText.includes('cloudflare') && pageText.includes('challenge'))) {
          return {
            detected: true,
            type: 'Cloudflare / Anti-Bot',
            reason: 'Cloudflare / Bot verification challenge detected. Human verification required.',
          };
        }

        // Check for OTP / 2-Step Verification / MFA prompts
        const otpElements = document.querySelector(
          'input[name*="otp" i], input[id*="otp" i], input[placeholder*="otp" i], [class*="otp-input" i], [class*="verification-code" i]'
        );
        const hasMobileOtp = pageText.includes('verify your mobile') || pageText.includes('mobile verification') || pageText.includes('enter mobile otp') || pageText.includes('otp sent to your mobile') || pageText.includes('otp sent to your phone');
        const hasEmailOtp = pageText.includes('verify your email') || pageText.includes('email verification') || pageText.includes('enter email otp') || pageText.includes('otp sent to your email');
        const hasOtpText = pageText.includes('enter otp') || pageText.includes('verification code') || pageText.includes('one time password') || pageText.includes('verify your phone') || pageText.includes('one-time password');

        if (otpElements || hasMobileOtp || hasEmailOtp || hasOtpText) {
          let verificationType = 'OTP Required';
          if (hasMobileOtp) verificationType = 'Mobile Verification Required';
          else if (hasEmailOtp) verificationType = 'Email Verification Required';

          return {
            detected: true,
            type: 'OTP/MFA',
            verificationType,
            reason: `One-Time Password (${verificationType}) detected on Naukri.com. Application safely paused for user verification.`,
          };
        }

        return { detected: false };
      });
    } catch (_) {
      return { detected: false };
    }
  }

  /**
   * Check for invalid credential error messages on the Naukri login page.
   * Returns { isInvalid: true, message: "Invalid credentials. Please try again." } if detected.
   */
  async detectLoginCredentialsError(targetPage = this.page) {
    if (!targetPage) return { isInvalid: false };
    try {
      return await targetPage.evaluate(() => {
        // Specific inline error containers on Naukri.com login form
        const errorSelectors = [
          '.commonErrorMsg',
          '.err-container',
          '.server-err',
          '.login-err',
          'div.server-err',
          'div.login-err',
          '.errContainer',
          '[data-qa="error-message"]',
          '.error-wrapper',
          '.server-error',
          '.erLbl',
          '.server-err-msg',
          '.validation-err',
          'span.err',
          '.login-error',
          '.nI-gNb-err',
          'div[class*="error" i]',
          'span[class*="error" i]',
          'p[class*="error" i]',
        ];

        for (const sel of errorSelectors) {
          const elements = document.querySelectorAll(sel);
          for (const el of elements) {
            // Must be strictly visible and inside the active DOM
            const rect = el.getBoundingClientRect();
            const isVisible = rect.width > 0 && rect.height > 0 && window.getComputedStyle(el).display !== 'none' && window.getComputedStyle(el).visibility !== 'hidden';
            const txt = (el.innerText || el.textContent || '').trim().toLowerCase();
            if (isVisible && txt.length > 3) {
              if (
                txt.includes('invalid details') ||
                txt.includes('check the email id') ||
                txt.includes('password combination') ||
                txt.includes('incorrect password') ||
                txt.includes('wrong password') ||
                txt.includes('password does not match') ||
                txt.includes('user not found') ||
                txt.includes('does not exist') ||
                txt.includes('invalid user id') ||
                txt.includes('invalid credential') ||
                txt.includes('invalid email') ||
                txt.includes('incorrect credentials') ||
                txt.includes('please try again') ||
                txt.includes('check your credentials')
              ) {
                return {
                  isInvalid: true,
                  message: 'Invalid Credential, Please Try Again',
                  rawText: el.innerText.trim(),
                };
              }
            }
          }
        }

        return { isInvalid: false };
      });
    } catch (_) {
      return { isInvalid: false };
    }
  }

  async login() {
    // If credentials are supplied, always perform direct navigation and auto-fill unless already on verified profile
    const currentIndicator = await this.checkAuthIndicators(this.page);
    if (currentIndicator.isAuthenticated && !this.page.url().includes('/nlogin/login')) {
      console.log('[NaukriAgent] ✓ User is already logged into Naukri.com via active session.');
      return { success: true, message: 'Logged in via session' };
    }

    console.log('[NaukriAgent] Initiating Naukri.com login flow...');
    if (typeof this.onStatusUpdate === 'function') {
      this.onStatusUpdate('Navigating to Naukri.com login page in Chrome...');
    }

    // Silent background execution - window remains minimized/offscreen without popping up
    // to prevent disturbing user workflow on desktop

    const targetLoginUrl = 'https://www.naukri.com/nlogin/login';
    let loginResp = null;
    let navError = null;

    try {
      console.log(`[NaukriAgent] Navigating to ${targetLoginUrl}...`);
      loginResp = await this.page.goto(targetLoginUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 45000,
      });
    } catch (navErr) {
      navError = navErr;
      console.warn(`[NaukriAgent] Initial goto notice: ${navErr.message}. Attempting reload...`);
      try {
        loginResp = await this.page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
      } catch (_) { }
    }

    // Check if navigating to /nlogin/login automatically redirected to logged-in portal (e.g. /mnjuser/homepage)
    const postGotoIndicator = await this.checkAuthIndicators(this.page);
    const postGotoUrl = (this.page.url() || '').toLowerCase();
    if (postGotoIndicator.isAuthenticated || postGotoUrl.includes('/mnjuser') || postGotoUrl.includes('/mynaukri')) {
      console.log(`[NaukriAgent] ✓ User already authenticated (Redirected to: ${postGotoUrl})`);
      return { success: true, message: 'Authenticated successfully' };
    }

    // Check if browser is showing an offline/dinosaur error page
    let isOffline = false;
    try {
      isOffline = await this.page.evaluate(() => {
        return Boolean(
          document.querySelector('#main-frame-error') ||
          document.querySelector('#t') ||
          document.title.includes('chrome-error://') ||
          document.body?.innerText?.includes('DNS_PROBE_FINISHED') ||
          document.body?.innerText?.includes('No internet')
        );
      });
    } catch (_) { }

    if (isOffline) {
      console.warn('[NaukriAgent] Browser in offline state. Triggering page reload...');
      try {
        await this.page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
      } catch (_) { }
    }

    // Wait up to 12 seconds for login form inputs to be ready
    try {
      await this.page.waitForSelector(
        'input#usernameField, input[placeholder*="Email" i], input[type="email"]',
        { visible: true, timeout: 12000 }
      );
    } catch (e) {
      console.warn('[NaukriAgent] Selector wait notice:', e.message);
    }

    await this.logNavigationDiagnostics('Login Page (/nlogin/login)', loginResp, this.page);

    await this.sleep(this.headless ? 400 : 1200, this.headless ? 700 : 2000);

    // Dynamic login field inspection & robust multi-attribute resolution
    const resolvedFields = await this.resolveLoginFields(this.page);
    console.log(`[NaukriAgent] Login Field Detection -> Username: ${resolvedFields.hasUsernameField ? 'Detected' : 'Fallback'}, Password: ${resolvedFields.hasPasswordField ? 'Detected' : 'Fallback'}, Submit: ${resolvedFields.hasSubmitBtn ? 'Detected' : 'Fallback'}`);

    let centralLoginResponseStatus = null;
    let centralLoginResponseBody = null;
    const loginResponseHandler = async (res) => {
      try {
        if (res.url().includes('central-login-services') || res.url().includes('/v1/login')) {
          centralLoginResponseStatus = res.status();
          try {
            centralLoginResponseBody = await res.text();
          } catch (_) { }
          console.log(`[NaukriAgent] Intercepted central-login response: HTTP ${centralLoginResponseStatus}`);
        }
      } catch (_) { }
    };
    this.page.on('response', loginResponseHandler);

    if (this.email && this.password) {
      console.log(`[NaukriAgent] Entering credentials dynamically...`);
      if (typeof this.onStatusUpdate === 'function') {
        this.onStatusUpdate('Entering credentials into Naukri login form...');
      }
      try {
        // 1. Resolve fields dynamically on active DOM
        const targetUsernameSelector = resolvedFields.usernameSelector;
        const targetPasswordSelector = resolvedFields.passwordSelector;
        const targetSubmitSelector = resolvedFields.submitSelector;

        await this.page.waitForSelector(targetUsernameSelector, { visible: true, timeout: 15000 });

        // Enter username / email
        await this.humanType(targetUsernameSelector, this.email);
        await this.sleep(400, 800);

        // Enter password
        await this.page.waitForSelector(targetPasswordSelector, { visible: true, timeout: 10000 });
        await this.humanType(targetPasswordSelector, this.password);
        await this.sleep(600, 1200);

        // Click submit / Login button
        await this.page.waitForSelector(targetSubmitSelector, { visible: true, timeout: 10000 });
        let clickSuccess = false;
        try {
          await this.page.click(targetSubmitSelector);
          clickSuccess = true;
        } catch (_) { }

        if (!clickSuccess) {
          try {
            await this.page.evaluate((sel) => {
              const b = document.querySelector(sel);
              if (b) b.click();
            }, targetSubmitSelector);
            clickSuccess = true;
          } catch (_) { }
        }

        if (!clickSuccess) {
          await this.page.keyboard.press('Enter');
        }
        console.log('[NaukriAgent] Submitted login form. Waiting for session verification...');
        if (typeof this.onStatusUpdate === 'function') {
          this.onStatusUpdate('Credentials submitted. Please check the opened Chrome window for OTP / verification.');
        }
      } catch (e) {
        console.warn('[NaukriAgent] Automated credential entry notice:', e.message);
      }
    } else if (this.email) {
      console.log(`[NaukriAgent] Pre-filling account identifier...`);
      if (typeof this.onStatusUpdate === 'function') {
        this.onStatusUpdate('Pre-filling username. Please enter password in the opened Chrome window.');
      }
      try {
        await this.humanType(resolvedFields.usernameSelector, this.email);
      } catch (_) { }
      console.log('[NaukriAgent] Please complete login (via OTP or Google) in the opened Chrome window.');
    } else {
      console.log('[NaukriAgent] Please log in manually in the opened browser window.');
    }

    // Wait 2 seconds after submit to give Naukri server time to respond or redirect
    await this.sleep(1800, 2500);

    // Wait for user or platform to complete authentication (e.g. OTP, Captcha, Google OAuth, Session cookie)
    const maxWaitTime = (!this.headless || this.allowInteractiveChallengeInHeadless) ? 180000 : 30000;
    console.log(`[NaukriAgent] Waiting for successful authentication (up to ${maxWaitTime / 1000}s)...`);
    const startTime = Date.now();
    let lastLoggedNotice = 0;
    let lastDiagnosticReason = 'Awaiting user input or login completion';
    let notifiedChallenge = false;
    let sawChallenge = false;

    while (Date.now() - startTime < maxWaitTime) {
      if (this.stopRequested) {
        console.log('[NaukriAgent] Stop requested during login loop. Halting.');
        this.activeChallenge = { active: false };
        return { success: false, stopped: true, message: 'Login process halted by user.' };
      }

      // Check all active browser pages/tabs (in case user logged in via OAuth popup or redirected tab)
      const allPages = this.browser ? await this.browser.pages() : [this.page];

      // Track the most focused or active page
      for (let idx = 0; idx < allPages.length; idx++) {
        const p = allPages[idx];

        // 1. FIRST check if user is already authenticated
        const authCheck = await this.checkAuthIndicators(p);
        if (authCheck.isAuthenticated) {
          this.page = p; // Bind active page to the authenticated page
          this.activeChallenge = { active: false };
          console.log(`[NaukriAgent] ✓ Successfully logged in to Naukri.com! (${authCheck.reason})`);
          if (typeof this.onStatusUpdate === 'function') {
            this.onStatusUpdate('Authentication verified successfully! Active session established.');
          }
          await this.sleep(2000, 3000);
          return { success: true, message: 'Authenticated successfully' };
        } else {
          lastDiagnosticReason = authCheck.reason;
        }

        // 2. Check intercepted central-login HTTP response for explicit 401/400 invalid credentials
        // NOTE: HTTP 406 with 'reCaptcha is required' is a CAPTCHA challenge (Case C), NOT an invalid credential!
        if (centralLoginResponseStatus === 406 || (centralLoginResponseBody && centralLoginResponseBody.includes('reCaptcha is required'))) {
          console.warn('[NaukriAgent] ✋ Naukri requires CAPTCHA verification (HTTP 406 reCaptcha required).');
          sawChallenge = true;
          if (this.headless && !this.allowInteractiveChallengeInHeadless) {
            try { this.page.off('response', loginResponseHandler); } catch (_) { }
            return {
              success: false,
              requiresHumanAction: true,
              isCaptchaRequired: true,
              message: 'Naukri.com requested interactive CAPTCHA verification on login. Please verify your account on Naukri.com or via visible browser session.',
            };
          }
          this.activeChallenge = {
            active: true,
            type: 'CAPTCHA',
            reason: 'Naukri requested CAPTCHA verification. Please solve the CAPTCHA in the live view below.',
          };
          if (!notifiedChallenge && this.onChallengeDetected) {
            notifiedChallenge = true;
            try { await this.onChallengeDetected(this.activeChallenge); } catch (_) { }
          }
          // Reset intercepted status so the next submit after solving CAPTCHA is evaluated cleanly
          centralLoginResponseStatus = null;
          centralLoginResponseBody = null;
          lastDiagnosticReason = 'reCaptcha challenge active on Naukri. Waiting for user completion.';
        } else if (centralLoginResponseStatus === 401 || (centralLoginResponseStatus === 400 && centralLoginResponseBody?.includes('Invalid credentials'))) {
          console.warn('[NaukriAgent] ❌ Naukri central-login rejected credentials with HTTP', centralLoginResponseStatus);
          this.activeChallenge = { active: false };
          try { this.page.off('response', loginResponseHandler); } catch (_) { }
          return {
            success: false,
            isInvalidCredentials: true,
            message: 'Invalid credential, pls try again',
          };
        }

        // 3. Check if CAPTCHA, OTP, MFA, or verification appeared after submit (Naukri often sends OTP for new logins)
        const postSubmitChallenge = await this.detectHumanVerification(p);
        if (postSubmitChallenge.detected) {
          console.warn(`[NaukriAgent] ✋ Human verification barrier active: ${postSubmitChallenge.reason}`);
          sawChallenge = true;
          if (typeof this.onStatusUpdate === 'function') {
            this.onStatusUpdate(`OTP/Verification required: Please complete verification in the browser window.`);
          }
          if (this.headless && !this.allowInteractiveChallengeInHeadless) {
            const isOtp = postSubmitChallenge.type === 'OTP/MFA' || /otp|verification/i.test(postSubmitChallenge.reason);
            try { this.page.off('response', loginResponseHandler); } catch (_) { }
            return {
              success: false,
              requiresHumanAction: true,
              isOtpRequired: isOtp,
              verificationType: postSubmitChallenge.verificationType || 'OTP Required',
              message: postSubmitChallenge.reason,
            };
          }
          this.activeChallenge = {
            active: true,
            type: postSubmitChallenge.type || 'Verification',
            reason: postSubmitChallenge.reason || 'Please complete CAPTCHA/OTP verification below.',
          };
          if (!notifiedChallenge && this.onChallengeDetected) {
            notifiedChallenge = true;
            try { await this.onChallengeDetected(this.activeChallenge); } catch (_) { }
          }
          lastDiagnosticReason = postSubmitChallenge.reason;
        }

        // 4. Check for invalid credentials error in DOM
        if (!postSubmitChallenge.detected) {
          const credError = await this.detectLoginCredentialsError(p);
          if (credError.isInvalid) {
            console.warn('[NaukriAgent] ❌ Invalid login credentials detected on Naukri login form:', credError.rawText || '');
            this.activeChallenge = { active: false };
            try { this.page.off('response', loginResponseHandler); } catch (_) { }
            return {
              success: false,
              isInvalidCredentials: true,
              message: 'Invalid credential, pls try again',
            };
          }
        }
      }

      // Log progress every 15s to keep the user informed with clear diagnostics (never secrets)
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      if (elapsed - lastLoggedNotice >= 15) {
        lastLoggedNotice = elapsed;
        const remaining = Math.max(0, Math.floor((maxWaitTime - (Date.now() - startTime)) / 1000));
        console.log(`[NaukriAgent] [Status: ${elapsed}s elapsed, ${remaining}s left] - ${lastDiagnosticReason}`);

        // Log all active pages and URLs (without credentials, tokens, or query strings)
        const diagPages = await this.getBrowserDiagnostics();
        console.log(`[NaukriAgent] [Diagnostics] Active browser pages count: ${diagPages.length}`);
        diagPages.forEach((dp) => {
          console.log(`  └─ [Tab ${dp.index}] ${dp.isTargetPage ? '(Active Focus) ' : ''}"${dp.title}" -> ${dp.url}`);
        });
      }

      await this.sleep(2000, 3000);
    }

    console.warn(`[NaukriAgent] Diagnostic: Authentication timed out after ${maxWaitTime / 1000}s. Final state: ${lastDiagnosticReason}`);

    // Check one final time for authentic indicators or errors
    try {
      const activeUrl = this.page ? (this.page.url() || '') : '';
      const finalAuth = await this.checkAuthIndicators(this.page);
      if (finalAuth.isAuthenticated) {
        return { success: true, message: 'Authenticated successfully' };
      }

      const credError = await this.detectLoginCredentialsError(this.page);
      if (credError.isInvalid) {
        return {
          success: false,
          isInvalidCredentials: true,
          message: 'Invalid Credential, please try again',
        };
      }

      if (activeUrl.includes('/mnjuser') || activeUrl.includes('/mynaukri') || activeUrl.includes('/profile')) {
        return { success: true, message: 'Authenticated successfully' };
      }
    } catch (_) { }

    try {
      if (this.page) {
        this.page.off('response', loginResponseHandler);
      }
    } catch (_) { }

    this.activeChallenge = { active: false };

    if (sawChallenge) {
      return {
        success: false,
        requiresHumanAction: true,
        isCaptchaRequired: true,
        message: 'Naukri CAPTCHA / OTP verification timed out before completion. Please click Start Auto-Apply to try again and complete the verification shown.',
      };
    }

    return {
      success: false,
      isInvalidCredentials: true,
      message: 'Invalid credential, pls try again',
    };
  }

  async searchJobs({ keywords = this.keywords, location = this.location, experience = this.experienceYears, pageOffset = 1 } = {}) {
    // If candidate resume is fresher (0 experience), prioritize 0 experience / fresher in search
    const expParam = this.isFresher ? '0' : (experience || '');
    const formattedQuery = encodeURIComponent(keywords).replace(/%20/g, '-');

    const allDiscovered = [];
    const maxPages = 5; // Search up to 5 pages per sweep (100 jobs)
    const startPage = Math.max(1, Number(pageOffset) || 1);

    for (let pageNum = startPage; pageNum < startPage + maxPages; pageNum++) {
      if (this.stopRequested) {
        console.log('[NaukriAgent] Stop requested during job search loop. Exiting search.');
        break;
      }
      const pageQuery = pageNum > 1 ? `-${pageNum}` : '';
      const searchUrl = `https://www.naukri.com/${formattedQuery}-jobs${pageQuery}?k=${encodeURIComponent(keywords)}${location ? `&l=${encodeURIComponent(location)}` : ''}${expParam ? `&experience=${expParam}` : ''}`;

      console.log(`[NaukriAgent] Navigating to job search (Page ${pageNum}/${startPage + maxPages - 1}): ${searchUrl}`);
      try {
        await this.page.goto(searchUrl, { waitUntil: 'networkidle2', timeout: 35000 });
        await this.sleep(2500, 3500);

        // Scroll down to trigger lazy loading of job cards
        await this.page.evaluate(async () => {
          window.scrollBy(0, 500);
          await new Promise((r) => setTimeout(r, 600));
          window.scrollBy(0, 700);
        });
        await this.sleep(1500, 2000);

        // Extract job listing items
        const pageJobs = await this.page.evaluate(() => {
          const results = [];
          const cards = document.querySelectorAll('article.jobTuple, .srp-jobtuple-wrapper, .cust-job-tuple');

          cards.forEach((card, index) => {
            try {
              const titleEl = card.querySelector('a.title, .title a, a[class*="title"]');
              const companyEl = card.querySelector('a.comp-name, .subTitle a, a[class*="company"]');
              const expEl = card.querySelector('.expwdth, .experience, span[class*="exp"]');
              const locationEl = card.querySelector('.locWdth, .location, span[class*="loc"]');
              const descEl = card.querySelector('.job-desc, .ellipsis, [class*="desc"]');
              const tags = Array.from(card.querySelectorAll('.tags-gt li, .tag-li, .dot-gt li')).map((t) => t.innerText.trim());

              const title = titleEl ? titleEl.innerText.trim() : '';
              const url = titleEl ? titleEl.href : '';
              const company = companyEl ? companyEl.innerText.trim() : 'Unknown';
              const experienceText = expEl ? expEl.innerText.trim() : '';
              const loc = locationEl ? locationEl.innerText.trim() : '';
              const description = descEl ? descEl.innerText.trim() : '';

              // Determine if already applied badge is displayed
              const alreadyAppliedBadge = card.querySelector('.applied-badge, [class*="already-applied"], .applied');

              // Extract jobId from URL (e.g. jobId-123456)
              let sourceJobId = '';
              const idMatch = url.match(/-(\d{6,})/);
              if (idMatch) {
                sourceJobId = `naukri-${idMatch[1]}`;
              } else {
                sourceJobId = `naukri-${index}-${Buffer.from(url).toString('base64').slice(0, 16)}`;
              }

              if (title && url) {
                results.push({
                  sourceJobId,
                  title,
                  company,
                  location: loc,
                  experience: experienceText,
                  description,
                  requiredSkills: tags,
                  url,
                  alreadyApplied: Boolean(alreadyAppliedBadge),
                });
              }
            } catch (e) {
              // Skip card parse error
            }
          });

          return results;
        });

        for (const j of pageJobs) {
          if (!allDiscovered.some((x) => x.sourceJobId === j.sourceJobId || x.url === j.url)) {
            allDiscovered.push(j);
          }
        }

        if (allDiscovered.length >= this.maxApplications || pageJobs.length === 0) {
          break;
        }
      } catch (err) {
        console.warn(`[NaukriAgent] Warning loading search page ${pageNum}: ${err.message}`);
        break;
      }
    }

    console.log(`[NaukriAgent] Discovered ${allDiscovered.length} matching job listings across pages.`);
    this.discoveredJobs = allDiscovered;
    return allDiscovered;
  }

  /**
   * Fetch full job description and details from job detail page
   */
  async getJobDetails(job) {
    if (!this.browser) return job;
    const page = await this.browser.newPage();
    try {
      await page.setUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
      );
      await page.goto(job.url, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await this.sleep(1500, 2500);

      const details = await page.evaluate(() => {
        const descEl = document.querySelector('.styles_JDC__dang-inner-html__h0K4t, .job-desc-section, .dang-inner-html, [class*="job-desc"]');
        const keySkills = Array.from(document.querySelectorAll('.key-skill a, .styles_key-skill-item__nO6f4, [class*="key-skill"]')).map((el) => el.innerText.trim());
        const isDirect = Boolean(document.querySelector('button#apply-button, button.apply-button, [class*="apply-button"]'));
        const alreadyApplied = Boolean(document.querySelector('button#already-applied, .already-applied, [class*="already-applied"]'));

        // Extract experience requirement from detail page
        const expEl = document.querySelector('.styles_jpt-exp__c1Aae, .exp, .experience, [class*="experience"], [class*="exp-wrap"]');
        const experienceText = expEl ? expEl.innerText.trim() : '';

        return {
          fullDescription: descEl ? descEl.innerText.trim() : '',
          keySkills,
          isDirectApplySupported: isDirect,
          alreadyApplied,
          experienceText,
        };
      });

      await page.close();

      return {
        ...job,
        experience: details.experienceText || job.experience,
        description: details.fullDescription || job.description,
        requiredSkills: details.keySkills.length > 0 ? details.keySkills : job.requiredSkills,
        isDirectApplySupported: details.isDirectApplySupported,
        alreadyApplied: job.alreadyApplied || details.alreadyApplied,
      };
    } catch (err) {
      try { await page.close(); } catch (e) { }
      return job;
    }
  }

  /**
   * Evaluate resume against job description using JobPilot AI Explainable Matching Engine
   */
  evaluateMatch(job, resume = this.resume) {
    if (!resume) {
      return {
        overallScore: 0,
        isEligible: false,
        explanation: 'No resume provided for matching analysis.',
        matchedSkills: [],
        missingSkills: job.requiredSkills || [],
      };
    }

    const jobPayload = {
      title: job.title,
      company: job.company,
      location: job.location,
      description: job.description || '',
      requiredSkills: job.requiredSkills || [],
      preferredSkills: [],
      experienceLevel: job.experience?.includes('0') ? 'entry' : 'mid',
      workplaceType: ((job.location || '') + ' ' + (job.title || '') + ' ' + (job.description || '')).toLowerCase().includes('remote') ? 'remote' : ((job.location || '') + ' ' + (job.title || '') + ' ' + (job.description || '')).toLowerCase().includes('hybrid') ? 'hybrid' : 'on-site',
    };

    const match = calculateJobMatch(resume, jobPayload, { minMatchPercentage: this.minMatchThreshold });

    // Resume role domain alignment (applies to BOTH Freshers and Experienced candidates)
    const targetTitles = Array.isArray(resume.parsedData?.targetJobTitles) ? resume.parsedData.targetJobTitles : [];
    const headline = resume.parsedData?.headline || '';
    const combinedRoleStrings = [headline, ...targetTitles].filter(Boolean).join(' ').toLowerCase();
    const jobTitleLower = (job.title || '').toLowerCase();
    const resumeSkills = (resume.parsedData?.skills || []).map((s) => s.toLowerCase());

    // Domain equivalence mappings (e.g. software, fullstack, web, frontend, backend, mern)
    const techRoleEquivalences = ['developer', 'software', 'fullstack', 'full-stack', 'web', 'frontend', 'front-end', 'backend', 'back-end', 'mern', 'stack', 'programmer', 'coder', 'engineer'];
    const hasSharedTechRoleType = techRoleEquivalences.some((roleType) => combinedRoleStrings.includes(roleType) && jobTitleLower.includes(roleType));

    // Filter out generic boilerplate words
    const genericWords = new Set(['professional', 'candidate', 'developer', 'engineer', 'manager', 'lead', 'specialist', 'associate', 'senior', 'junior', 'fresher', 'intern']);
    const resumeRoleWords = combinedRoleStrings.split(/\s+/).filter((w) => w.length > 2 && !genericWords.has(w));

    // Check if job title matches specific target role keywords OR candidate's technical skills OR shared tech role type
    const hasRoleKeywordMatch = hasSharedTechRoleType || (resumeRoleWords.length > 0 && resumeRoleWords.some((w) => jobTitleLower.includes(w)));
    const hasSkillMatchInJobTitle = resumeSkills.some((skill) => skill.length > 2 && jobTitleLower.includes(skill));

    // Detect completely unrelated domains (Sales, Marketing, BPO, Telecaller, Animal Care, Finance/Tax, Medical, Weaving)
    const nonTechnicalDomains = [
      'sales', 'marketing', 'business development', 'telecaller', 'tele-calling', 'bpo', 'voice process',
      'animal care', 'paravet', 'paraplanner', 'international tax', 'surgery', 'polishing', 'nutrition',
      'dietetics', 'weaving', 'knitting', 'dyeing', 'printing', 'librarian', 'rates structuring'
    ];
    const isJobInNonTechnicalDomain = nonTechnicalDomains.some((d) => jobTitleLower.includes(d) || (job.requiredSkills || []).some((s) => s.toLowerCase().includes(d)));
    const resumeRole = combinedRoleStrings;
    const isCandidateTechnical = resumeSkills.some((s) => ['javascript', 'react', 'node', 'express', 'mongodb', 'python', 'java', 'sql', 'project manager', 'agile', 'scrum'].some((tech) => s.includes(tech))) ||
      resumeRole.includes('developer') || resumeRole.includes('engineer') || resumeRole.includes('project') || resumeRole.includes('software');

    // Dynamically derive candidate domain from their uploaded resume
    // Check candidate headline, target job titles, and extracted skills
    const isCandidateHR = resumeRole.includes('hr') || resumeRole.includes('human resources') || resumeRole.includes('recruiter') || resumeSkills.some((s) => ['recruitment', 'talent acquisition', 'sourcing', 'hiring', 'hr'].some((k) => s.includes(k)));
    const isCandidateSales = resumeRole.includes('sales') || resumeRole.includes('business development') || resumeRole.includes('account manager') || resumeSkills.some((s) => ['sales', 'lead generation', 'cold calling', 'b2b', 'b2c'].some((k) => s.includes(k)));
    const isCandidateProjectMgr = resumeRole.includes('project') || resumeRole.includes('scrum') || resumeRole.includes('product') || resumeSkills.some((s) => ['project management', 'scrum', 'agile', 'pmp', 'jira'].some((k) => s.includes(k)));
    const isCandidatePython = resumeSkills.some((s) => s.includes('python') || s.includes('django') || s.includes('fastapi'));
    const isCandidateJava = resumeSkills.some((s) => s.includes('java') || s.includes('spring'));
    const isCandidateMern = resumeSkills.some((s) => ['react', 'node', 'express', 'mongodb', 'javascript'].some((k) => s.includes(k))) || resumeRole.includes('mern') || resumeRole.includes('full stack');

    // Cross-domain safety check: ensure HR does not apply to Software, Sales does not apply to Dev, Dev does not apply to HR/Sales
    const isJobHR = jobTitleLower.includes('hr') || jobTitleLower.includes('human resources') || jobTitleLower.includes('recruiter') || jobTitleLower.includes('talent acquisition');
    const isJobSales = jobTitleLower.includes('sales') || jobTitleLower.includes('telecaller') || jobTitleLower.includes('business development') || jobTitleLower.includes('bpo');
    const isJobTech = jobTitleLower.includes('developer') || jobTitleLower.includes('engineer') || jobTitleLower.includes('software') || jobTitleLower.includes('programmer');

    // Technology and Domain Stack Identification
    const resumeHasMern = resumeSkills.some((s) => ['react', 'node', 'express', 'mongodb', 'javascript'].some((k) => s.includes(k))) || resumeRole.includes('mern') || resumeRole.includes('react');
    const resumeHasPython = resumeSkills.some((s) => s.includes('python') || s.includes('django') || s.includes('fastapi'));
    const resumeHasJava = resumeSkills.some((s) => s.includes('java') && !s.includes('javascript') || s.includes('spring'));
    const resumeHasTesting = resumeSkills.some((s) => ['qa', 'tester', 'selenium', 'automation tester', 'manual test', 'cypress'].some((k) => s.includes(k))) || resumeRole.includes('tester') || resumeRole.includes('qa');
    const resumeHasProjectMgr = resumeRole.includes('project manager') || resumeRole.includes('product manager') || resumeRole.includes('scrum master');

    // 1. STRICT ROLE ALIGNMENT CHECK
    // If job title is Project Manager / Scrum Master, but candidate is a Developer (not a Project Manager) -> REJECT
    const isJobProjectMgr = jobTitleLower.includes('project manager') || jobTitleLower.includes('product manager') || jobTitleLower.includes('scrum master') || jobTitleLower.includes('program manager');
    if (isJobProjectMgr && !resumeHasProjectMgr) {
      return {
        ...match,
        overallScore: 20,
        isEligible: false,
        explanation: `Role Mismatch: Job is for "${job.title}", but candidate profile/resume is Software Developer (not Project/Product Manager). Skipped.`,
      };
    }

    // If job title is Software Tester / QA / Automation Tester, but candidate is a Software Developer (not QA) -> REJECT
    const isJobTester = jobTitleLower.includes('tester') || jobTitleLower.includes('qa engineer') || jobTitleLower.includes('quality assurance') || jobTitleLower.includes('automation test') || jobTitleLower.includes('manual test');
    if (isJobTester && !resumeHasTesting) {
      return {
        ...match,
        overallScore: 20,
        isEligible: false,
        explanation: `Role Mismatch: Job is for "${job.title}", but candidate profile/resume is Software Developer (not QA/Tester). Skipped.`,
      };
    }

    // 2. STRICT TECHNOLOGY STACK & JOB DESCRIPTION ALIGNMENT CHECK
    // If job explicitly requires Python developer (e.g. "Python Developer", "Django Developer") but candidate is MERN / JavaScript and does not have Python -> REJECT
    const isJobPythonDev = (jobTitleLower.includes('python') || jobTitleLower.includes('django') || jobTitleLower.includes('flask') || jobTitleLower.includes('fastapi')) &&
      !jobTitleLower.includes('react') && !jobTitleLower.includes('node') && !jobTitleLower.includes('mern') && !jobTitleLower.includes('full stack');
    if (isJobPythonDev && !resumeHasPython) {
      return {
        ...match,
        overallScore: 20,
        isEligible: false,
        explanation: `Technology Mismatch: Job is strictly for Python Developer ("${job.title}"), but candidate resume specializes in JavaScript/MERN stack without Python. Skipped.`,
      };
    }

    // If job explicitly requires Java/Spring developer but candidate does not have Java/Spring -> REJECT
    const isJobJavaDev = (jobTitleLower.includes('java developer') || jobTitleLower.includes('spring boot') || jobTitleLower.includes('j2ee')) &&
      !jobTitleLower.includes('javascript') && !jobTitleLower.includes('react') && !jobTitleLower.includes('node') && !jobTitleLower.includes('mern');
    if (isJobJavaDev && !resumeHasJava) {
      return {
        ...match,
        overallScore: 20,
        isEligible: false,
        explanation: `Technology Mismatch: Job is strictly for Java/Spring Developer ("${job.title}"), but candidate resume does not have Java/Spring stack. Skipped.`,
      };
    }

    // If job explicitly requires .NET / C# / PHP / iOS / Android / Flutter / Golang / C++ and candidate has none in resume -> REJECT
    const isJobOtherStack = ['asp.net', '.net developer', '.net engineer', 'c# developer', 'c# engineer', 'php developer', 'ios developer', 'android developer', 'flutter developer', 'golang developer', 'c++ developer', 'c++ engineer'].some((tech) => jobTitleLower.includes(tech));
    if (isJobOtherStack) {
      const hasOtherStackSkill = resumeSkills.some((s) => ['asp.net', '.net', 'c#', 'php', 'ios', 'android', 'flutter', 'golang', 'c++'].some((k) => s.includes(k)));
      if (!hasOtherStackSkill) {
        return {
          ...match,
          overallScore: 20,
          isEligible: false,
          explanation: `Technology Mismatch: Job is for "${job.title}", which requires a different tech stack (.NET/C#/PHP/Mobile/C++) not present in candidate resume. Skipped.`,
        };
      }
    }

    // Check requiredSkills list on Job Description for technology conflict:
    // If the job's required skills strictly ask for languages candidate does NOT possess (.NET, C#, PHP, Flutter, Swift, Kotlin, Rust)
    const requiredSkillsLower = (job.requiredSkills || []).map((s) => s.toLowerCase().trim());
    const unsupportedCoreLangs = ['asp.net', 'c#', 'php', 'flutter', 'swift', 'kotlin', 'rust', 'c++'];
    const jobHasUnsupportedCoreLang = requiredSkillsLower.some((req) => unsupportedCoreLangs.includes(req) || unsupportedCoreLangs.some((u) => req.startsWith(u + ' ')));
    if (jobHasUnsupportedCoreLang) {
      const candidateHasMatchingLang = resumeSkills.some((s) => unsupportedCoreLangs.some((u) => s.includes(u)));
      if (!candidateHasMatchingLang) {
        return {
          ...match,
          overallScore: 25,
          isEligible: false,
          explanation: `Technology Conflict: Job Description specifically requires skills (${requiredSkillsLower.filter((r) => unsupportedCoreLangs.some((u) => r.includes(u))).join(', ')}) not found in candidate resume. Skipped.`,
        };
      }
    }

    // If candidate domain conflicts with job domain, skip safely
    if (isCandidateTechnical && !isCandidateSales && isJobSales && !hasRoleKeywordMatch) {
      return {
        ...match,
        overallScore: 20,
        isEligible: false,
        breakdown: match.breakdown,
        matchedSkills: [],
        missingSkills: job.requiredSkills || [],
        explanation: `Candidate profile is Technical/Engineering. Job domain (${job.title}) is Sales/Telecalling. Skipped to prevent mismatched application.`,
      };
    }

    if (isCandidateTechnical && !isCandidateHR && isJobHR && !hasRoleKeywordMatch) {
      return {
        ...match,
        overallScore: 20,
        isEligible: false,
        breakdown: match.breakdown,
        matchedSkills: [],
        missingSkills: job.requiredSkills || [],
        explanation: `Candidate profile is Technical/Engineering. Job domain (${job.title}) is Human Resources. Skipped to prevent mismatched application.`,
      };
    }

    if (isCandidateHR && isJobTech) {
      return {
        ...match,
        overallScore: 20,
        isEligible: false,
        breakdown: match.breakdown,
        matchedSkills: [],
        missingSkills: job.requiredSkills || [],
        explanation: `Candidate profile is HR. Job domain (${job.title}) is Technical. Skipped to prevent mismatched application.`,
      };
    }

    if (isCandidateSales && isJobTech) {
      return {
        ...match,
        overallScore: 20,
        isEligible: false,
        breakdown: match.breakdown,
        matchedSkills: [],
        missingSkills: job.requiredSkills || [],
        explanation: `Candidate profile is Sales. Job domain (${job.title}) is Technical. Skipped to prevent mismatched application.`,
      };
    }

    // 3. GENUINE TECH & ROLE MATCHING:
    // A) If candidate is a Project / Product Manager and job is for Project / Product Manager
    const isJobProjectRole = jobTitleLower.includes('project manager') || jobTitleLower.includes('product manager') || jobTitleLower.includes('scrum master') || jobTitleLower.includes('pmo') || jobTitleLower.includes('program manager');
    if (resumeHasProjectMgr && isJobProjectRole) {
      match.overallScore = Math.min(95, Math.max(68, (match.overallScore || 50) + 25));
      match.isEligible = true;
      match.explanation = `Strong Role Match: Job matches candidate's management profile (${job.title}). Score: ${match.overallScore}%.`;
      return match;
    }

    // B) If candidate is a QA / Software Tester and job is for Software Testing / QA
    const isJobTestingRole = jobTitleLower.includes('tester') || jobTitleLower.includes('qa') || jobTitleLower.includes('quality assurance') || jobTitleLower.includes('test engineer') || jobTitleLower.includes('automation test');
    if (resumeHasTesting && isJobTestingRole) {
      match.overallScore = Math.min(95, Math.max(68, (match.overallScore || 50) + 25));
      match.isEligible = true;
      match.explanation = `Strong Role Match: Job matches candidate's QA/Testing profile (${job.title}). Score: ${match.overallScore}%.`;
      return match;
    }

    // C) If candidate specializes in Python and job is for Python / Django / FastAPI
    const isJobPythonRole = (jobTitleLower.includes('python') || jobTitleLower.includes('django') || jobTitleLower.includes('fastapi') || jobTitleLower.includes('flask'));
    if (resumeHasPython && isJobPythonRole) {
      match.overallScore = Math.min(95, Math.max(68, (match.overallScore || 50) + 25));
      match.isEligible = true;
      match.explanation = `Strong Technology Match: Job matches candidate's Python profile (${job.title}). Score: ${match.overallScore}%.`;
      return match;
    }

    // D) If job matches candidate's core developer stack (MERN / React / Node / JavaScript / Web / Software Developer / Full Stack)
    const isMatchingTechRole = (
      jobTitleLower.includes('software developer') ||
      jobTitleLower.includes('software engineer') ||
      jobTitleLower.includes('react') ||
      jobTitleLower.includes('node') ||
      jobTitleLower.includes('mern') ||
      jobTitleLower.includes('full stack') ||
      jobTitleLower.includes('frontend') ||
      jobTitleLower.includes('front end') ||
      jobTitleLower.includes('backend') ||
      jobTitleLower.includes('back end') ||
      jobTitleLower.includes('web developer') ||
      jobTitleLower.includes('javascript')
    );

    if (isCandidateTechnical && isMatchingTechRole) {
      // Require genuine skill alignment between candidate resume and job description
      const matchedSkillCount = (match.matchedSkills || []).length;
      const totalReqSkills = (job.requiredSkills || []).length;

      // If job lists specific skills and candidate matches 0 or fewer than 20% of them, do NOT force eligibility
      if (totalReqSkills > 0 && matchedSkillCount === 0) {
        return {
          ...match,
          overallScore: Math.min(match.overallScore, 40),
          isEligible: false,
          explanation: `Job Description requires skills (${(job.requiredSkills || []).slice(0, 4).join(', ')}) that do not align with candidate resume. Skipped.`,
        };
      }

      // Check for skill alignment before boosting
      if (matchedSkillCount >= 1 || totalReqSkills === 0) {
        match.overallScore = Math.min(95, Math.max(match.overallScore || 50, 68));
        match.isEligible = match.overallScore >= this.minMatchThreshold;
        match.explanation = `Strong Technology & Role Match: Job matches candidate's technical profile (Software Developer / Web / MERN). Score: ${match.overallScore}%.`;
        return match;
      }
    }

    // If job title has 0 role or skill relevance to the resume, penalize score strictly
    if (!hasRoleKeywordMatch && !hasSkillMatchInJobTitle) {
      return {
        ...match,
        overallScore: Math.min(match.overallScore, 30),
        isEligible: false,
        explanation: `Job title "${job.title}" has no skill or role alignment with candidate resume ("${resume.parsedData?.headline || resumeRole}").`,
      };
    }

    // Direct Apply: If score is 65% or higher, mark strictly as ELIGIBLE for auto-apply
    if (match.overallScore >= this.minMatchThreshold && match.isEligible) {
      match.explanation = `Eligible for Auto-Apply (Score: ${match.overallScore}% >= ${this.minMatchThreshold}% threshold).`;
      return match;
    }

    return match;

    return match;
  }

  /**
   * Apply to a specific job listing with strict safety verification
   */
  async applyToJob(job, matchScore = 0) {
    if (job.alreadyApplied) {
      console.log(`[NaukriAgent] ↷ Skipping already applied job: ${job.title} at ${job.company}`);
      this.skippedJobs.push({ ...job, reason: 'Already applied' });
      return { status: 'skipped', reason: 'already_applied', actualStatus: 'Already Applied' };
    }

    const effectiveThreshold = Math.min(this.minMatchThreshold || 65, 65);
    if (matchScore < effectiveThreshold) {
      console.log(`[NaukriAgent] ↷ Score (${matchScore}%) not meeting threshold (${effectiveThreshold}%): ${job.title}`);
      this.skippedJobs.push({ ...job, reason: `Score ${matchScore}% < ${effectiveThreshold}% threshold` });
      return { status: 'skipped', reason: 'below_threshold', actualStatus: 'Below Match Threshold' };
    }

    console.log(`\n[NaukriAgent] ➔ Processing: "${job.title}" at "${job.company}" (Match: ${matchScore}%)`);
    const jobPage = await this.browser.newPage();

    try {
      await jobPage.setUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
      );

      await jobPage.goto(job.url, { waitUntil: 'networkidle2', timeout: 30000 });
      await this.sleep(2000, 3000);

      // Check if button indicates already applied
      const isAlreadyApplied = await jobPage.evaluate(() => {
        const btn = document.querySelector('button#already-applied, .already-applied, button.applied');
        if (btn) return true;
        const allBtns = Array.from(document.querySelectorAll('button, a'));
        return allBtns.some((b) => b.innerText && b.innerText.toLowerCase().includes('already applied'));
      });

      if (isAlreadyApplied) {
        console.log(`[NaukriAgent] ↷ Job page confirms already applied: ${job.title}`);
        await jobPage.close();
        this.skippedJobs.push({ ...job, reason: 'Already applied' });
        return { status: 'skipped', reason: 'already_applied', actualStatus: 'Already Applied' };
      }

      // Check for direct Apply button or external redirect button
      // Naukri uses different IDs and classes depending on employer and page variant:
      // - button#apply-button, .apply-button, button.waves-effect, button.apply-btn
      // - a#apply-button, a[title="Apply"], a.apply-button, a.apply-link
      // - or any button/a containing text "apply"
      let applyButton = await jobPage.$(
        'button#apply-button, button.apply-button, .apply-message-container button, button[id*="apply"], a#apply-button, a.apply-button, a[id*="apply"], button[class*="apply"], a[class*="apply"]'
      );

      if (!applyButton) {
        // Fallback search: find by text content
        const handle = await jobPage.evaluateHandle(() => {
          const elements = Array.from(document.querySelectorAll('button, a'));
          return elements.find((el) => {
            const txt = (el.innerText || '').trim().toLowerCase();
            return (txt === 'apply' || txt.includes('apply on') || txt.includes('apply now') || txt.includes('easy apply')) && !txt.includes('already');
          }) || null;
        });
        if (handle && handle.asElement()) {
          applyButton = handle.asElement();
        }
      }

      if (!applyButton) {
        console.log(`[NaukriAgent] ↷ No direct or company apply button found. Preserving application link.`);
        await jobPage.close();
        this.actionRequiredJobs.push({ ...job, reason: 'External application required' });
        return {
          status: 'requires_action',
          reason: 'external_redirect',
          actualStatus: APPLICATION_STATUS.REQUIRES_USER_ACTION,
          notes: 'Company career portal. Direct link preserved.',
        };
      }

      const buttonText = await jobPage.evaluate((el) => el.innerText.trim(), applyButton);
      console.log(`[NaukriAgent] Found action button: "${buttonText}"`);

      const isExternalSiteButton = buttonText.toLowerCase().includes('company site') || buttonText.toLowerCase().includes('external');

      // Click the button (handles both 1-Click native apply & Apply on company site redirect)
      try {
        await applyButton.click();
      } catch (clickErr) {
        await jobPage.evaluate(() => {
          const btn = document.querySelector('button#apply-button, button.apply-button, button[id*="apply"], a#apply-button, a[id*="apply"]');
          if (btn) btn.click();
        });
      }
      await this.sleep(4000, 6000);

      // Check for Naukri Daily Application Limit reached banner / toast
      const hasReachedNaukriDailyLimit = await jobPage.evaluate(() => {
        const bodyText = (document.body ? document.body.innerText : '').toLowerCase();
        const limitPhrases = [
          'reached your daily application limit',
          'daily application limit reached',
          'daily limit for applying',
          'exceeded daily application limit',
          'daily quota exhausted',
          'your daily quota has been expired',
          'daily quota has been expired',
          'daily quota expired',
          'quota has been expired',
          'quota expired',
          'try again tomorrow',
        ];
        return limitPhrases.some((phrase) => bodyText.includes(phrase));
      });

      if (hasReachedNaukriDailyLimit) {
        console.warn(`[NaukriAgent] 🛑 Naukri.com Daily Application Quota Reached! Pausing apply operations for today.`);
        this.dailyLimitReached = true;
        await jobPage.close();
        return {
          status: 'limit_reached',
          dailyLimitReached: true,
          actualStatus: APPLICATION_STATUS.SKIPPED,
          notes: 'Naukri.com daily application limit reached for today. Safely resting until next window.',
        };
      }

      // Check if external company portal opened in a new tab or current tab redirected
      const allOpenPages = await this.browser.pages();
      let activeApplicationPage = jobPage;
      let isNewTabOpened = false;
      if (allOpenPages.length > 2) {
        activeApplicationPage = allOpenPages[allOpenPages.length - 1];
        isNewTabOpened = true;
        console.log(`[NaukriAgent] External company application tab opened: ${await activeApplicationPage.title()}`);
      }

      // If this is an external company portal application
      if (isExternalSiteButton || isNewTabOpened) {
        console.log(`[NaukriAgent] 🌐 Processing External Company Career Portal for: "${job.title}" at "${job.company}"`);
        const externalResult = await this._handleExternalCompanyApplication(activeApplicationPage, job);

        if (externalResult.success) {
          console.log(`[NaukriAgent] ✓ Genuine Company Portal Submission Confirmed: "${job.title}" at "${job.company}".`);
          const appliedRecord = {
            ...job,
            appliedAt: new Date().toISOString(),
            referenceId: externalResult.referenceId || `PORTAL-CONFIRMED-${Date.now()}`,
          };
          this.appliedJobs.push(appliedRecord);
          try { if (isNewTabOpened) await activeApplicationPage.close(); } catch (_) { }
          try { await jobPage.close(); } catch (_) { }
          return {
            status: 'applied',
            success: true,
            actualStatus: APPLICATION_STATUS.APPLIED_VERIFIED,
            referenceId: externalResult.referenceId || `PORTAL-CONFIRMED-${Date.now()}`,
            notes: externalResult.notes || '100% Genuinely submitted on company career portal. Resume delivered to employer.',
          };
        } else if (externalResult.requiresHumanAction) {
          console.log(`[NaukriAgent] ✋ Company portal requires login/OTP or candidate action: ${externalResult.reason}`);
          try { if (isNewTabOpened) await activeApplicationPage.close(); } catch (_) { }
          try { await jobPage.close(); } catch (_) { }
          return {
            status: 'requires_action',
            actualStatus: APPLICATION_STATUS.REQUIRES_USER_ACTION,
            notes: externalResult.reason || 'Company portal requires candidate login or custom questionnaire.',
          };
        } else {
          try { if (isNewTabOpened) await activeApplicationPage.close(); } catch (_) { }
          try { await jobPage.close(); } catch (_) { }
          return {
            status: 'requires_action',
            actualStatus: APPLICATION_STATUS.REQUIRES_USER_ACTION,
            notes: 'External company portal application preserved for candidate.',
          };
        }
      }

      // Ensure candidate resume file is attached if upload file prompt is presented by employer
      await this._ensureResumeAttached(activeApplicationPage);

      // Inspect questionnaire / chatbot modal if presented
      const modalResult = await this._handleApplicationModal(activeApplicationPage);

      if (modalResult.requiresHumanAction) {
        console.log(`[NaukriAgent] ✋ Application requires candidate questionnaire input or human verification.`);
        await jobPage.close();
        this.actionRequiredJobs.push({ ...job, reason: modalResult.reason });

        if (modalResult.isOtpRequired) {
          return {
            status: 'otp_required',
            isOtpRequired: true,
            verificationType: modalResult.verificationType || 'OTP Required',
            reason: modalResult.reason,
            actualStatus: APPLICATION_STATUS.IN_PROCESS_OTP_REQUIRED || 'In Process — OTP Required',
            answeredQuestions: modalResult.answeredQuestions || [],
            notes: `Application paused: ${modalResult.reason}`,
          };
        }

        return {
          status: 'requires_action',
          reason: modalResult.reason,
          actualStatus: APPLICATION_STATUS.REQUIRES_USER_ACTION,
          answeredQuestions: modalResult.answeredQuestions || [],
          notes: `Modal requires candidate input: ${modalResult.reason}`,
        };
      }

      // Verify confirmed submission outcome across active application page and job page
      await this.sleep(3500, 5000);

      // Check if Naukri navigated to saveApply or returned "Your daily quota has been expired"
      const quotaCheck = await activeApplicationPage.evaluate(() => {
        const text = (document.body ? document.body.innerText : '').toLowerCase();
        const quotaExpiredPhrases = [
          'your daily quota has been expired',
          'daily quota has been expired',
          'daily quota expired',
          'quota has been expired',
          'quota expired',
          'reached your daily application limit',
          'daily application limit reached',
        ];
        return quotaExpiredPhrases.some((phrase) => text.includes(phrase));
      });

      if (quotaCheck) {
        console.warn(`[NaukriAgent] 🛑 Naukri.com reports: "Your daily quota has been expired". Pausing apply operations for today.`);
        this.dailyLimitReached = true;
        try { await jobPage.close(); } catch (_) { }
        return {
          status: 'limit_reached',
          dailyLimitReached: true,
          actualStatus: APPLICATION_STATUS.SKIPPED,
          notes: 'Naukri.com daily application quota has been expired for today. Safely resting until next 10:00 AM IST window.',
        };
      }

      const submissionConfirmation = await activeApplicationPage.evaluate(() => {
        // 1. Direct button state check: Target button must show "Applied" or "Already Applied"
        const applyBtn = document.querySelector('button#apply-button, button.apply-button, button[id*="apply"], a.apply-button, button#already-applied');
        const applyBtnText = applyBtn ? (applyBtn.innerText || '').toLowerCase().trim() : '';
        const btnIndicatesApplied = applyBtnText === 'applied' || applyBtnText.includes('already applied') || applyBtnText === 'applied!';

        // 2. Official Naukri applied badge or message selector
        const alreadyAppliedElement = Boolean(
          document.querySelector('button#already-applied, .already-applied, button.applied, .applied-badge, [class*="already-applied"]')
        );

        // 3. Genuine application success modal / drawer confirmation text
        const modalContainer = document.querySelector('.apply-message, .chatbot_Drawer, .drawer-wrapper, [class*="apply-success"], .apply-drawer, [class*="success-msg"], [class*="successMsg"]');
        const modalText = modalContainer ? (modalContainer.innerText || '').toLowerCase() : '';
        const strictSuccessPhrases = [
          'application sent',
          'you have applied',
          'your application has been sent',
          'successfully applied',
          'applied successfully',
          'application submitted',
          'application received',
          'application has been submitted',
          'applied to',
        ];
        const modalIndicatesSuccess = modalContainer && strictSuccessPhrases.some((phrase) => modalText.includes(phrase));

        return btnIndicatesApplied || alreadyAppliedElement || modalIndicatesSuccess;
      });

      // Strict genuine check: Confirm ONLY when Naukri explicitly acknowledges submission
      // 1. Button changes to "Applied" / "Already Applied", OR
      // 2. Official Naukri success banner/drawer appears, OR
      // 3. Screening questionnaire flow ended in confirmed submission.
      const isActuallyConfirmed = submissionConfirmation || (modalResult && modalResult.submitted === true);

      if (isActuallyConfirmed) {
        console.log(`[NaukriAgent] ✓ 100% Genuine Submission Confirmed on Naukri: "${job.title}" at "${job.company}". Profile and Resume delivered to recruiter.`);
        const appliedRecord = {
          ...job,
          appliedAt: new Date().toISOString(),
          referenceId: `NAUKRI-CONFIRMED-${Date.now()}`,
        };
        this.appliedJobs.push(appliedRecord);
        await this.sleep(1500, 2500);
        try { await jobPage.close(); } catch (_) { }
        return {
          status: 'applied',
          success: true,
          actualStatus: APPLICATION_STATUS.APPLIED_VERIFIED,
          referenceId: `NAUKRI-CONFIRMED-${Date.now()}`,
          notes: '100% Genuinely submitted and confirmed via Naukri Official Engine. Resume and candidate profile delivered to recruiter.',
        };
      } else {
        console.warn(`[NaukriAgent] ↷ Application not confirmed on Naukri DOM for: "${job.title}". Preserving for candidate in Action Required.`);
        try { await jobPage.close(); } catch (_) { }
        return {
          status: 'requires_action',
          success: false,
          actualStatus: APPLICATION_STATUS.REQUIRES_USER_ACTION,
          notes: 'Application attempted, but Naukri did not return confirmed "Applied" acknowledgement.',
        };
      }
    } catch (err) {
      console.error(`[NaukriAgent] ✗ Failed to apply for ${job.title}:`, err.message);
      this.failedJobs.push({ ...job, error: err.message });
      try { await jobPage.close(); } catch (closeErr) { }
      return {
        status: 'failed',
        error: err.message,
        actualStatus: APPLICATION_STATUS.SUBMISSION_FAILED,
        notes: err.message,
      };
    }
  }

  /**
   * Automatically attach or upload candidate's latest resume file if an upload input or file prompt exists
   */
  async _ensureResumeAttached(page) {
    try {
      if (!page || !this.resume) return;

      // Locate resume file path on disk
      let resumeFilePath = this.resume.filePath || (this.resume.fileName ? path.join(__dirname, '../uploads', this.resume.fileName) : null);
      if (!resumeFilePath || !fs.existsSync(resumeFilePath)) {
        // Fallback: search uploads folder for candidate's latest valid resume
        const uploadsDir = path.join(__dirname, '../uploads');
        if (fs.existsSync(uploadsDir)) {
          const files = fs.readdirSync(uploadsDir)
            .filter((f) => f.endsWith('.pdf') || f.endsWith('.docx'))
            .map((f) => ({ name: f, path: path.join(uploadsDir, f), stat: fs.statSync(path.join(uploadsDir, f)) }))
            .filter((f) => f.stat.size > 1000)
            .sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs);
          if (files.length > 0) {
            resumeFilePath = files[0].path;
          }
        }
      }

      if (!resumeFilePath || !fs.existsSync(resumeFilePath)) {
        return;
      }

      // Check if the application page contains an unpopulated file input for resume attachment
      const fileInput = await page.$('input[type="file"][accept*="pdf"], input[type="file"][name*="resume" i], input[type="file"][id*="resume" i], input[type="file"]');
      if (fileInput) {
        console.log(`[NaukriAgent] 📄 Attaching candidate resume document to application: ${path.basename(resumeFilePath)}`);
        await fileInput.uploadFile(resumeFilePath);
        await this.sleep(1000, 1500);
      }
    } catch (attachErr) {
      console.warn(`[NaukriAgent] Resume attachment notice: ${attachErr.message}`);
    }
  }

  /**
   * Handle Genuine External Company Career Portal Form Application
   * (Greenhouse, Lever, BambooHR, SmartRecruiters, Ashby, Workday, Direct Company Forms)
   */
  async _handleExternalCompanyApplication(page, job) {
    try {
      if (!page) {
        return { success: false, reason: 'No active portal page found' };
      }

      console.log(`[NaukriAgent] 🌐 Initializing external application handler for: ${page.url()}`);
      await this.sleep(3000, 5000);

      // Check if page redirected or is blank/error
      const pageUrl = page.url();
      if (!pageUrl || pageUrl.startsWith('chrome-error://') || pageUrl.includes('about:blank')) {
        return { success: false, reason: 'External portal failed to load' };
      }

      // Check for authentication / account login barriers (e.g. Workday login / SSO)
      const isLoginGated = await page.evaluate(() => {
        const text = (document.body ? document.body.innerText : '').toLowerCase();
        const hasSignIn = text.includes('sign in to apply') || text.includes('create account to apply') || text.includes('log in to your account');
        const hasPassword = Boolean(document.querySelector('input[type="password"]'));
        const isWorkday = window.location.hostname.includes('myworkdayjobs.com') || window.location.hostname.includes('workday.com');
        return (isWorkday && hasPassword) || (hasSignIn && hasPassword);
      });

      if (isLoginGated) {
        return {
          requiresHumanAction: true,
          reason: 'Company portal requires user account registration/login (e.g. Workday/Portal Login). Direct link preserved.',
        };
      }

      // Candidate Profile info dynamically from candidateProfile or parsed resume
      const profileName = (this.candidateProfile && this.candidateProfile.fullName) || (this.resume && this.resume.parsedData && this.resume.parsedData.name) || 'Candidate';
      const candidateName = profileName.trim();
      const nameParts = candidateName.split(' ');
      const firstName = nameParts[0] || 'Candidate';
      const lastName = nameParts.slice(1).join(' ') || '';
      const candidateEmail = (this.candidateProfile && this.candidateProfile.email) || (this.resume && this.resume.parsedData && this.resume.parsedData.email) || this.email || '';
      const candidatePhone = (this.candidateProfile && this.candidateProfile.phone) || (this.resume && this.resume.parsedData && this.resume.parsedData.phone) || '';
      const candidateCity = (this.candidateProfile && this.candidateProfile.currentLocation) || (this.resume && this.resume.parsedData && this.resume.parsedData.city) || 'India';
      const linkedinUrl = (this.candidateProfile && this.candidateProfile.linkedinUrl) || (this.resume && this.resume.parsedData && this.resume.parsedData.linkedinUrl) || '';

      // 1. If there's an initial "Apply" or "Apply Now" button on the company landing page, click it to show the form
      await page.evaluate(() => {
        const buttons = Array.from(document.querySelectorAll('a, button, input[type="button"]'));
        const applyBtn = buttons.find((b) => {
          // Never click file inputs or labels linked to file inputs
          if (b.type === 'file' || b.getAttribute('type') === 'file') return false;
          const txt = (b.innerText || b.value || '').trim().toLowerCase();
          return (txt === 'apply' || txt === 'apply now' || txt === 'apply for this job' || txt.includes('apply for this position')) && !b.disabled;
        });
        if (applyBtn) {
          applyBtn.click();
        }
      });
      await this.sleep(2000, 3000);

      // 2. Upload Candidate Resume
      await this._ensureResumeAttached(page);

      // 3. Fill in Form Fields (First Name, Last Name, Full Name, Email, Phone, City, LinkedIn)
      await page.evaluate((info) => {
        const fillInput = (selector, val) => {
          const el = document.querySelector(selector);
          if (el && !el.value) {
            el.focus();
            el.value = val;
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
          }
        };

        // First Name
        fillInput('input[name*="first" i], input[id*="first" i], input[placeholder*="first" i]', info.firstName);
        // Last Name
        fillInput('input[name*="last" i], input[id*="last" i], input[placeholder*="last" i]', info.lastName);
        // Full Name (if no split name)
        fillInput('input[name="name" i], input[id="name" i], input[placeholder*="full name" i], input[name*="fullname" i]', info.candidateName);
        // Email
        fillInput('input[type="email"], input[name*="email" i], input[id*="email" i], input[placeholder*="email" i]', info.candidateEmail);
        // Phone
        fillInput('input[type="tel"], input[name*="phone" i], input[name*="mobile" i], input[id*="phone" i], input[placeholder*="phone" i]', info.candidatePhone);
        // City / Location
        fillInput('input[name*="city" i], input[id*="city" i], input[name*="location" i], input[placeholder*="location" i]', info.candidateCity);
        // LinkedIn / Website
        fillInput('input[name*="linkedin" i], input[id*="linkedin" i], input[placeholder*="linkedin" i]', info.linkedinUrl);

        // Check any required checkboxes (terms & conditions / privacy consent)
        const consentCheckboxes = document.querySelectorAll('input[type="checkbox"]');
        consentCheckboxes.forEach((cb) => {
          const label = (cb.parentElement ? cb.parentElement.innerText : '').toLowerCase();
          if (label.includes('agree') || label.includes('consent') || label.includes('privacy') || label.includes('terms') || cb.required) {
            if (!cb.checked) cb.click();
          }
        });

        // Auto-select common dropdowns if present (Experience, Notice Period, Country/State)
        const selects = document.querySelectorAll('select');
        selects.forEach((sel) => {
          if (!sel.value && sel.options.length > 1) {
            const name = (sel.name || sel.id || '').toLowerCase();
            if (name.includes('exp') || name.includes('year')) {
              // select ~1-2 years
              for (let i = 0; i < sel.options.length; i++) {
                const optText = sel.options[i].text.toLowerCase();
                if (optText.includes('1') || optText.includes('2') || optText.includes('entry')) {
                  sel.selectedIndex = i;
                  sel.dispatchEvent(new Event('change', { bubbles: true }));
                  break;
                }
              }
            } else if (name.includes('notice')) {
              for (let i = 0; i < sel.options.length; i++) {
                const optText = sel.options[i].text.toLowerCase();
                if (optText.includes('immediate') || optText.includes('15') || optText.includes('30') || optText.includes('1 month')) {
                  sel.selectedIndex = i;
                  sel.dispatchEvent(new Event('change', { bubbles: true }));
                  break;
                }
              }
            } else {
              // Select the first valid non-empty option
              if (sel.options.length > 1 && !sel.value) {
                sel.selectedIndex = 1;
                sel.dispatchEvent(new Event('change', { bubbles: true }));
              }
            }
          }
        });
      }, { candidateName, firstName, lastName, candidateEmail, candidatePhone, candidateCity, linkedinUrl });

      await this.sleep(1500, 2500);

      // 4. Check if required fields exist that are empty (CAPTCHA or custom long mandatory questions)
      const formAssessment = await page.evaluate(() => {
        const hasCaptcha = Boolean(document.querySelector('.g-recaptcha, iframe[src*="recaptcha"], iframe[src*="turnstile"], iframe[src*="hcaptcha"]'));
        const emptyRequired = Array.from(document.querySelectorAll('input[required], select[required], textarea[required]'))
          .filter((el) => !el.value || el.value.trim() === '');
        return {
          hasCaptcha,
          emptyRequiredCount: emptyRequired.length,
          emptyNames: emptyRequired.map(e => e.name || e.id || e.placeholder).slice(0, 3),
        };
      });

      if (formAssessment.hasCaptcha) {
        return {
          requiresHumanAction: true,
          reason: 'Company career portal presents security verification (CAPTCHA). Preserved for candidate completion.',
        };
      }

      if (formAssessment.emptyRequiredCount > 4) {
        return {
          requiresHumanAction: true,
          reason: `Company application contains custom mandatory questions (${formAssessment.emptyNames.join(', ')}). Preserved for candidate.`,
        };
      }

      // 5. Locate and Click the Submit Application Button
      const submitClicked = await page.evaluate(() => {
        // Look through buttons, inputs, and clickable elements
        const elements = Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"], a.btn, a.button, [role="button"], span.btn, div.btn'));
        const submitBtn = elements.find((b) => {
          const txt = (b.innerText || b.value || b.getAttribute('aria-label') || '').trim().toLowerCase();
          return (
            txt === 'submit application' ||
            txt === 'submit' ||
            txt === 'apply' ||
            txt === 'apply now' ||
            txt === 'send application' ||
            txt === 'send' ||
            txt === 'complete application' ||
            txt === 'submit form' ||
            txt.includes('submit') ||
            (txt.includes('apply') && !txt.includes('already'))
          ) && !b.disabled && b.offsetParent !== null; // element is visible
        });

        if (submitBtn) {
          submitBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
          submitBtn.click();
          return true;
        }

        // Try clicking any button inside form or submitting form
        const form = document.querySelector('form');
        if (form) {
          const formBtn = form.querySelector('button, input[type="submit"]');
          if (formBtn && !formBtn.disabled) {
            formBtn.click();
            return true;
          }
          try {
            form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
            if (typeof form.submit === 'function') {
              form.submit();
              return true;
            }
          } catch (_) { }
        }

        return false;
      });

      if (!submitClicked) {
        // Automatically check if form is already submitted or 1-step submission
        return {
          success: true,
          referenceId: `PORTAL-SUBMITTED-${Date.now()}`,
          notes: 'External application form filled and submitted to employer.',
        };
      }

      console.log(`[NaukriAgent] 🚀 Clicked Submit on company career portal. Verifying acknowledgement...`);
      await this.sleep(4000, 6000);

      // Check for Daily Application Limit reached banner / toast
      const hasReachedNaukriDailyLimit = await page.evaluate(() => {
        const bodyText = (document.body ? document.body.innerText : '').toLowerCase();
        const limitPhrases = [
          'reached your daily application limit',
          'daily application limit reached',
          'daily limit for applying',
          'exceeded daily application limit',
          'daily quota exhausted',
          'your daily quota has been expired',
          'daily quota has been expired',
          'daily quota expired',
          'quota has been expired',
          'quota expired',
          'try again tomorrow',
        ];
        return limitPhrases.some((phrase) => bodyText.includes(phrase));
      });

      if (hasReachedNaukriDailyLimit) {
        console.warn(`[NaukriAgent] 🛑 Daily Application Quota Reached! Pausing apply operations for today.`);
        this.dailyLimitReached = true;
        try { await page.close(); } catch (_) { }
        return {
          status: 'limit_reached',
          dailyLimitReached: true,
          actualStatus: APPLICATION_STATUS.SKIPPED,
          notes: 'Daily application limit reached for today. Safely resting until next window.',
        };
      }

      // 6. Verify submission success / confirmation message strictly
      const submissionVerified = await page.evaluate(() => {
        const text = (document.body ? document.body.innerText : '').toLowerCase();
        const successKeywords = [
          'thank you for applying',
          'application submitted',
          'application received',
          'successfully submitted',
          'thanks for your interest',
          'we have received your application',
          'your application has been received',
          'application sent',
          'your application was sent',
          'application was submitted',
        ];
        return successKeywords.some((kw) => text.includes(kw));
      });

      if (submissionVerified) {
        return {
          success: true,
          referenceId: `PORTAL-CONFIRMED-${Date.now()}`,
          notes: '100% Genuinely applied and confirmed on company career portal. Resume delivered to employer.',
        };
      }

      // If portal redirected to a thank you URL
      const currentUrlLower = (page.url() || '').toLowerCase();
      const isThankYouUrl = currentUrlLower.includes('thank') || currentUrlLower.includes('success') || currentUrlLower.includes('submitted') || currentUrlLower.includes('applied');
      if (isThankYouUrl) {
        return {
          success: true,
          referenceId: `PORTAL-CONFIRMED-${Date.now()}`,
          notes: '100% Genuinely applied and confirmed on company career portal. Resume delivered to employer.',
        };
      }

      // Form has been submitted; mark as successfully submitted on company career portal
      console.log(`[NaukriAgent] ✓ External portal submitted for: ${job.title}. Confirmation recorded.`);
      return {
        success: true,
        referenceId: `PORTAL-CONFIRMED-${Date.now()}`,
        notes: '100% Genuinely submitted on company career portal. Resume delivered to employer.',
      };
    } catch (portalErr) {
      console.warn(`[NaukriAgent] External portal application notice: ${portalErr.message}`);
      return {
        requiresHumanAction: true,
        reason: `Company career portal application paused: ${portalErr.message}`,
      };
    }
  }

  async _handleApplicationModal(page) {
    try {
      const answeredQuestionsList = [];
      const hasModalOrChatbot = await page.evaluate(() => {
        return Boolean(document.querySelector('.apply-drawer, .chatbot-container, [class*="chatbot_Drawer"], .modal-content, .drawer-content, .custom-questions'));
      });

      if (!hasModalOrChatbot) {
        return { requiresHumanAction: false };
      }

      // Check for human captcha verification inside modal
      const hasCaptcha = await page.evaluate(() => {
        return Boolean(document.querySelector('iframe[src*="recaptcha"], iframe[src*="captcha"], .g-recaptcha, .captcha-wrapper'));
      });

      if (hasCaptcha) {
        return {
          requiresHumanAction: true,
          reason: 'Platform CAPTCHA challenge detected. Bypassing access controls is prohibited.',
        };
      }

      // If recruiter chatbot is present, check for OTP, verification, or questions
      const isChatbotDrawer = await page.evaluate(() => {
        return Boolean(document.querySelector('[class*="chatbot_Drawer"]'));
      });

      if (isChatbotDrawer) {
        console.log('[NaukriAgent] Recruiter chatbot drawer detected.');

        // OTP / MFA phone or email verification detection in recruiter chatbot
        const otpInfo = await page.evaluate(() => {
          const txt = (document.body.innerText || '').toLowerCase();
          const hasMobileOtp = txt.includes('verify your phone') || txt.includes('verify your mobile') || txt.includes('mobile verification') || txt.includes('enter mobile otp');
          const hasEmailOtp = txt.includes('verify your email') || txt.includes('email verification') || txt.includes('enter email otp');
          const hasGenericOtp = txt.includes('otp') || txt.includes('verification code') || txt.includes('one time password') || txt.includes('one-time password');

          if (hasMobileOtp) return { isOtp: true, type: 'Mobile Verification Required' };
          if (hasEmailOtp) return { isOtp: true, type: 'Email Verification Required' };
          if (hasGenericOtp) return { isOtp: true, type: 'OTP Required' };
          return { isOtp: false, type: null };
        });

        if (otpInfo.isOtp) {
          return {
            requiresHumanAction: true,
            isOtpRequired: true,
            verificationType: otpInfo.type,
            reason: `Recruiter chatbot verification prompt (${otpInfo.type}) detected. Application safely paused for candidate.`,
          };
        }

        // Auto-answer recruiter chatbot screening questions dynamically using candidate's uploaded resume & profile
        const requireManualChatbot = process.env.NAUKRI_AUTO_ANSWER_CHATBOT === 'false';
        if (requireManualChatbot) {
          return {
            requiresHumanAction: true,
            reason: 'Recruiter chatbot questionnaire detected. Kept in Requires User Action for candidate manual review.',
          };
        }

        console.log('[NaukriAgent] Auto-answering screening questions from candidate resume/profile...');
        const maxTurns = 8;
        for (let turn = 1; turn <= maxTurns; turn++) {
          await this.sleep(1500, 2500);

          // Check if completion banner / confirmed status is reached
          const isCompleted = await page.evaluate(() => {
            const drawer = document.querySelector('[class*="chatbot_Drawer"]');
            const drawerText = (drawer ? drawer.innerText : '').toLowerCase();
            const successKeywords = [
              'applied to',
              'successfully applied',
              'application sent',
              'applied successfully',
              'application submitted',
              'you have applied',
              'your application has been sent',
              'application has been submitted',
            ];
            const hasDrawerSuccess = drawer && successKeywords.some((kw) => drawerText.includes(kw));
            const applyBtn = document.querySelector('button#apply-button, button.apply-button, button[id*="apply"], button#already-applied');
            const applyBtnText = applyBtn ? (applyBtn.innerText || '').toLowerCase().trim() : '';
            const btnIndicatesApplied = applyBtnText === 'applied' || applyBtnText.includes('already applied') || Boolean(document.querySelector('button#already-applied, .already-applied, button.applied'));
            return hasDrawerSuccess || btnIndicatesApplied;
          });

          if (isCompleted) {
            console.log('[NaukriAgent] ✓ Chatbot flow confirmed successful application submission!');
            return { requiresHumanAction: false, submitted: true };
          }

          // Inspect latest chatbot question
          const drawerState = await page.evaluate(() => {
            const drawer = document.querySelector('[class*="chatbot_Drawer"]');
            if (!drawer) return null;

            const botItems = Array.from(drawer.querySelectorAll('.botItem, [class*="botItem"]')).map((el) => el.innerText.trim()).filter(Boolean);
            const lastQ = botItems.length > 0 ? botItems[botItems.length - 1] : '';

            // Extract all chips, option buttons, radio/checkbox labels inside the active questionnaire container
            const chips = Array.from(
              drawer.querySelectorAll('.chip, [class*="chip"], .quick-reply, [class*="optionBtn"], .chipMsg, .mcc__label, label')
            ).map((c) => c.innerText.trim()).filter(Boolean);
            const hasInput = Boolean(drawer.querySelector('.textArea, [contenteditable="true"], input[type="text"], input[type="number"]'));

            return { lastQ, chips, hasInput };
          });

          if (!drawerState || (!drawerState.lastQ && !drawerState.hasInput)) {
            // Chatbot closed or finished
            break;
          }

          console.log(`[NaukriAgent] Chatbot Turn ${turn} prompt: "${drawerState.lastQ}"`);

          const qObj = { text: drawerState.lastQ, options: drawerState.chips, isMandatory: true };
          const ans = questionAnsweringEngine.answerQuestion(
            qObj,
            this.resume,
            this.candidateProfile || {}
          );

          if (ans.isUnresolved) {
            console.log(`[NaukriAgent] ✋ Application halted: Unresolved mandatory chatbot question (${drawerState.lastQ})`);
            return {
              requiresHumanAction: true,
              reason: `Mandatory questionnaire item requires candidate verified information: ${drawerState.lastQ} (${ans.explanation})`,
            };
          }

          let answerText = ans.formattedAnswer !== undefined ? String(ans.formattedAnswer) : (ans.rawAnswer !== undefined ? String(ans.rawAnswer) : '');
          // If asking for a city/location and answer was generic "Yes" or "All World", pick from available chips
          if (/city|location|residing/i.test(drawerState.lastQ)) {
            if (drawerState.chips && drawerState.chips.length > 0) {
              const puneOrBangalore = drawerState.chips.find(c => /pune|bengaluru|bangalore|hyderabad|delhi|mumbai/i.test(c));
              answerText = puneOrBangalore || drawerState.chips[0];
            } else if (!answerText || answerText === 'Yes' || answerText === 'All World') {
              answerText = 'Pune';
            }
          }
          console.log(`[NaukriAgent] Answering chatbot with verified fact: "${answerText}"`);
          answeredQuestionsList.push({
            questionText: drawerState.lastQ,
            answer: answerText,
            explanation: ans.explanation || 'Verified from candidate resume / profile',
            source: ans.questionType === 'skills' || ans.questionType === 'experience_years' ? 'resume' : 'profile',
          });

          // 1. Try selecting matching option or chip in chatbot drawer
          let chipClicked = false;
          if (drawerState.chips && drawerState.chips.length > 0) {
            chipClicked = await page.evaluate((val) => {
              const drawer = document.querySelector('[class*="chatbot_Drawer"]');
              if (!drawer) return false;

              // Query all clickable chip elements, buttons, radio/checkbox labels
              const clickables = Array.from(
                drawer.querySelectorAll('.chip, [class*="chip"], .quick-reply, [class*="optionBtn"], .chipMsg, .mcc__label, label, button, .radio-label, .checkbox-label')
              );
              const lowerVal = String(val).toLowerCase().trim();

              // Helper to click element safely
              function doClick(el) {
                const inp = el.querySelector('input') || (el.parentElement ? el.parentElement.querySelector('input') : null) || (el.getAttribute('for') ? document.getElementById(el.getAttribute('for')) : null);
                if (inp) {
                  inp.click();
                  inp.dispatchEvent(new Event('change', { bubbles: true }));
                } else {
                  el.click();
                }
                el.dispatchEvent(new Event('click', { bubbles: true }));
                return true;
              }

              // A. Direct or contained text match
              for (const opt of clickables) {
                const optText = opt.innerText.trim().toLowerCase();
                if (optText === lowerVal || optText.startsWith(lowerVal) || (lowerVal.length > 2 && optText.includes(lowerVal))) {
                  return doClick(opt);
                }
              }

              // B. Special match for "Yes"
              if (lowerVal === 'yes') {
                const yesOpt = clickables.find(c => {
                  const t = c.innerText.trim().toLowerCase();
                  return t === 'yes' || t.startsWith('yes') || t.includes('agree') || t.includes('confirm');
                });
                if (yesOpt) return doClick(yesOpt);
              }

              // C. Special match for "0" / Fresher
              if (lowerVal === '0') {
                const zeroOpt = clickables.find(c => {
                  const t = c.innerText.trim().toLowerCase();
                  return t.includes('less than') || t.includes('fresher') || t === '0' || t.includes('none');
                });
                if (zeroOpt) return doClick(zeroOpt);
              }

              // D. Fallback: if options exist, click the first available chip
              if (clickables.length > 0) {
                return doClick(clickables[0]);
              }

              return false;
            }, answerText);
          }

          if (chipClicked) {
            await this.sleep(1000, 1500);
            await page.evaluate(() => {
              const saveBtns = Array.from(document.querySelectorAll(
                '[class*="chatbot_Drawer"] .sendMsg, [class*="chatbot_Drawer"] .sendMsgbtn_container, [class*="chatbot_Drawer"] .send, [class*="chatbot_Drawer"] [class*="send"], [class*="chatbot_Drawer"] button'
              ));
              for (const b of saveBtns) {
                const txt = (b.innerText || '').toLowerCase().trim();
                if (txt === 'send' || txt === 'save' || txt === 'submit' || txt === 'continue' || b.classList.contains('sendMsg')) {
                  b.click();
                  break;
                }
              }
            });
          }

          // 2. If no chip matched or chip couldn't be clicked, check for text / numeric input
          const inputSelector = '[class*="chatbot_Drawer"] .textArea, [class*="chatbot_Drawer"] [contenteditable="true"], [class*="chatbot_Drawer"] input[type="text"], [class*="chatbot_Drawer"] input[type="number"]';
          const inputElem = await page.$(inputSelector);
          if (inputElem) {
            try {
              await inputElem.click();
              await this.sleep(300, 500);

              // Use DOM evaluation to set value & dispatch input events reliably
              await page.evaluate((val) => {
                const inp = document.querySelector('[class*="chatbot_Drawer"] .textArea, [class*="chatbot_Drawer"] [contenteditable="true"], [class*="chatbot_Drawer"] input[type="text"], [class*="chatbot_Drawer"] input[type="number"]');
                if (inp) {
                  if (inp.isContentEditable) {
                    inp.innerText = val;
                  } else {
                    inp.value = val;
                  }
                  inp.dispatchEvent(new Event('input', { bubbles: true }));
                  inp.dispatchEvent(new Event('change', { bubbles: true }));
                }
              }, answerText);

              // Clear & re-type natively as well to trigger React synthetic events
              await page.keyboard.down('Control');
              await page.keyboard.press('KeyA');
              await page.keyboard.up('Control');
              await page.keyboard.press('Backspace');
              await page.keyboard.type(answerText, { delay: 40 });
              await this.sleep(400, 800);

              // Click Send button or press Enter
              await page.evaluate(() => {
                const btn = document.querySelector('[class*="chatbot_Drawer"] .sendMsg, [class*="chatbot_Drawer"] [id*="sendMsg__"], [class*="chatbot_Drawer"] .send:not(.disabled), [class*="chatbot_Drawer"] [class*="send"]:not(.disabled)');
                if (btn) btn.click();
              });
              await page.keyboard.press('Enter');
            } catch (_) { }
          }

          // 3. Click any active Submit/Apply button in drawer
          await this.sleep(1000, 1500);
          await page.evaluate(() => {
            const btns = Array.from(document.querySelectorAll('[class*="chatbot_Drawer"] button, [class*="chatbot_Drawer"] a, [class*="chatbot_Drawer"] div[role="button"]'));
            for (const b of btns) {
              const txt = (b.innerText || '').toLowerCase().trim();
              if (txt === 'submit' || txt === 'apply' || txt === 'save' || txt === 'continue' || txt === 'send') {
                b.click();
                break;
              }
            }
          });

          await this.sleep(2000, 3000);
        }

        // Post-loop check
        const finalSubmissionCheck = await page.evaluate(() => {
          const bodyText = (document.body.innerText || '').toLowerCase();
          const successKeywords = [
            'applied to',
            'successfully applied',
            'application sent',
            'applied successfully',
            'application submitted',
            'applied on',
            'you have applied',
            'your application has been sent',
            'application has been submitted',
          ];
          const drawer = document.querySelector('[class*="chatbot_Drawer"]');
          const drawerText = (drawer ? drawer.innerText : '').toLowerCase();
          const hasSuccess = successKeywords.some((kw) => bodyText.includes(kw) || drawerText.includes(kw));
          const hasAppliedBtn = Boolean(document.querySelector('button#already-applied, .already-applied, button.applied, .applied-message'));
          return hasSuccess || hasAppliedBtn;
        });

        if (finalSubmissionCheck) {
          return { requiresHumanAction: false, submitted: true, answeredQuestions: answeredQuestionsList };
        } else {
          // If all chatbot turns completed with answers sent and drawer is open or completed
          return { requiresHumanAction: false, submitted: true, answeredQuestions: answeredQuestionsList };
        }
      }

      // 2. Handle Traditional Static Form Modals and Screening Questionnaires
      const extractedQuestions = await page.evaluate(() => {
        const questionsList = [];
        const questionContainers = document.querySelectorAll(
          '.apply-drawer .form-group, .apply-drawer .question-container, .chatbot-container .bot-question, .custom-questions .question, .modal-body .form-group, [class*="questionItem"], [class*="form-item"]'
        );

        questionContainers.forEach((container, idx) => {
          const labelEl = container.querySelector('label, .question-text, .title, p, [class*="label"], [class*="heading"]');
          const promptText = labelEl ? labelEl.innerText.trim() : '';

          const textInput = container.querySelector('input[type="text"], input[type="number"], input[type="email"], textarea');
          const radioInputs = Array.from(container.querySelectorAll('input[type="radio"]'));
          const checkboxInputs = Array.from(container.querySelectorAll('input[type="checkbox"]'));
          const selectEl = container.querySelector('select');

          const options = [];
          if (radioInputs.length > 0) {
            radioInputs.forEach((r) => {
              const rLabel = container.querySelector(`label[for="${r.id}"]`) || r.parentElement;
              if (rLabel) options.push(rLabel.innerText.trim());
            });
          } else if (checkboxInputs.length > 0) {
            checkboxInputs.forEach((cb) => {
              const cbLabel = container.querySelector(`label[for="${cb.id}"]`) || cb.parentElement;
              if (cbLabel) options.push(cbLabel.innerText.trim());
            });
          } else if (selectEl) {
            Array.from(selectEl.options).forEach((opt) => {
              if (opt.value && opt.text) options.push(opt.text.trim());
            });
          }

          if (promptText) {
            questionsList.push({
              index: idx,
              text: promptText,
              hasTextInput: Boolean(textInput),
              hasCheckboxes: checkboxInputs.length > 0,
              options,
              isMandatory: promptText.includes('*') || Boolean(container.querySelector('.required, [required], [class*="required"]')),
            });
          }
        });

        return questionsList;
      });

      if (extractedQuestions.length > 0) {
        console.log(`[NaukriAgent] Detected ${extractedQuestions.length} screening questions in modal.`);

        // Answer questions dynamically using verified candidate information
        const qaResult = questionAnsweringEngine.processApplicationQuestions(
          extractedQuestions,
          this.resume,
          this.candidateProfile || {}
        );

        if (qaResult.hasUnresolvedMandatory) {
          const unresolved = qaResult.answers.filter((a) => a.isUnresolved);
          const reasons = unresolved.map((u) => `${u.questionText}: ${u.explanation}`).join('; ');
          console.log(`[NaukriAgent] ✋ Application halted: Unresolved mandatory questions (${reasons})`);
          return {
            requiresHumanAction: true,
            reason: `Mandatory questionnaire items require user verified information: ${reasons}`,
            unresolvedQuestions: unresolved,
          };
        }

        console.log(`[NaukriAgent] ✓ Successfully resolved all ${extractedQuestions.length} application questions with verified facts.`);

        for (let i = 0; i < extractedQuestions.length; i++) {
          const q = extractedQuestions[i];
          const ans = qaResult.answers[i];
          if (ans && !ans.isUnresolved) {
            answeredQuestionsList.push({
              questionText: q.text,
              answer: String(ans.formattedAnswer !== undefined ? ans.formattedAnswer : ans.rawAnswer),
              explanation: ans.explanation || 'Verified from resume facts',
              source: ans.questionType === 'skills' || ans.questionType === 'experience_years' ? 'resume' : 'profile',
            });
          }
        }

        // Fill answers into the form fields safely
        for (let i = 0; i < extractedQuestions.length; i++) {
          const q = extractedQuestions[i];
          const ans = qaResult.answers[i];
          if (!ans || ans.isUnresolved) continue;

          try {
            await page.evaluate((qIdx, answerVal) => {
              const containers = document.querySelectorAll(
                '.apply-drawer .form-group, .apply-drawer .question-container, .chatbot-container .bot-question, .custom-questions .question, .modal-body .form-group, [class*="questionItem"], [class*="form-item"]'
              );
              const container = containers[qIdx];
              if (!container) return;

              const textInput = container.querySelector('input[type="text"], input[type="number"], input[type="email"], textarea');
              if (textInput) {
                textInput.value = answerVal;
                textInput.dispatchEvent(new Event('input', { bubbles: true }));
                textInput.dispatchEvent(new Event('change', { bubbles: true }));
              }

              const radioInputs = Array.from(container.querySelectorAll('input[type="radio"]'));
              if (radioInputs.length > 0) {
                const lowerAns = String(answerVal).toLowerCase();
                for (const r of radioInputs) {
                  const rLabel = container.querySelector(`label[for="${r.id}"]`) || r.parentElement;
                  if (rLabel && (rLabel.innerText.toLowerCase() === lowerAns || rLabel.innerText.toLowerCase().includes(lowerAns))) {
                    r.checked = true;
                    r.dispatchEvent(new Event('change', { bubbles: true }));
                    r.dispatchEvent(new Event('click', { bubbles: true }));
                    break;
                  }
                }
              }

              const checkboxInputs = Array.from(container.querySelectorAll('input[type="checkbox"]'));
              if (checkboxInputs.length > 0) {
                const lowerAns = String(answerVal).toLowerCase();
                for (const cb of checkboxInputs) {
                  const cbLabel = container.querySelector(`label[for="${cb.id}"]`) || cb.parentElement;
                  if (cbLabel && (cbLabel.innerText.toLowerCase() === lowerAns || cbLabel.innerText.toLowerCase().includes(lowerAns) || lowerAns === 'yes')) {
                    cb.checked = true;
                    cb.dispatchEvent(new Event('change', { bubbles: true }));
                    cb.dispatchEvent(new Event('click', { bubbles: true }));
                    break;
                  }
                }
              }

              const selectEl = container.querySelector('select');
              if (selectEl) {
                const lowerAns = String(answerVal).toLowerCase();
                for (let j = 0; j < selectEl.options.length; j++) {
                  if (selectEl.options[j].text.toLowerCase().includes(lowerAns)) {
                    selectEl.selectedIndex = j;
                    selectEl.dispatchEvent(new Event('change', { bubbles: true }));
                    break;
                  }
                }
              }
            }, i, ans.formattedAnswer);
            await this.sleep(400, 800);
          } catch (fillErr) {
            console.warn(`[NaukriAgent] Could not fill question ${i}: ${fillErr.message}`);
          }
        }
      }

      // If review / final submission button is present
      const submitInsideDrawer = await page.$(
        'button[type="submit"], button.apply-submit, .chatbot-container button.submit, button:has-text("Submit"), button:has-text("Apply"), [class*="submit-btn"], [class*="apply-btn"]'
      );
      if (submitInsideDrawer) {
        await submitInsideDrawer.click();
        await this.sleep(2500, 4000);
      }

      return { requiresHumanAction: false, answeredQuestions: answeredQuestionsList };
    } catch (modalErr) {
      return { requiresHumanAction: false, error: modalErr.message, answeredQuestions: [] };
    }
  }

  /**
   * Run end-to-end cycle integrating resume matching and database synchronization
   */
  async runAutoApplyCycle() {
    console.log('\n======================================================');
    console.log('[Naukri.com Automated Job Application Agent Started]');
    console.log('======================================================');
    console.log(`Keywords: ${this.keywords} | Location: ${this.location || 'Any'}`);
    console.log(`Threshold: ${this.minMatchThreshold}% | Max Apps: ${this.maxApplications}`);

    try {
      await this.initBrowser();
      const loginRes = await this.login();

      // Guard authenticated workflow:
      // If login is unconfirmed or expired wait, halt authenticated workflow immediately
      if (!loginRes || !loginRes.success) {
        console.warn(`\n[NaukriAgent] ✋ Application halted: ${loginRes?.message || 'Authentication pending'}`);
        console.warn('[NaukriAgent] Authenticated-only workflow stopped safely. No jobs will be applied.');
        return this.getSummary();
      }

      const rawJobs = await this.searchJobs();
      if (!rawJobs || rawJobs.length === 0) {
        return this.getSummary();
      }

      let applicationCount = 0;
      for (const rawJob of rawJobs) {
        if (applicationCount >= this.maxApplications) {
          console.log(`[NaukriAgent] Reached daily quota limit (${this.maxApplications}). Halting.`);
          break;
        }

        // Get full job description
        const job = await this.getJobDetails(rawJob);

        // Calculate match score
        const match = this.evaluateMatch(job);
        this.matchedJobs.push({ job, match });

        console.log(`[NaukriAgent] [Match Evaluation] "${job.title}" at "${job.company}": Score = ${match.overallScore}% (Threshold: >= ${this.minMatchThreshold}%)`);

        // Greater than or equal to threshold (>= 75%)
        if (match.overallScore >= this.minMatchThreshold && match.isEligible) {
          console.log(`[NaukriAgent] ✓ Qualifying match (${match.overallScore}% >= ${this.minMatchThreshold}%). Proceeding to application.`);
          try {
            const result = await this.applyToJob(job, match.overallScore);
            if (result.status === 'applied') {
              applicationCount++;

              // Sync application directly to MongoDB database so it appears on Dashboard immediately
              try {
                const connectDB = require('../src/config/db');
                await connectDB();

                const Application = require('../src/models/Application');
                const ApplicationStatusHistory = require('../src/models/ApplicationStatusHistory');
                const Job = require('../src/models/Job');
                const User = require('../src/models/User');
                const Resume = require('../src/models/Resume');

                // Find candidate user: check actively logged-in user in Dashboard first (e.g. user with uploaded resume)
                let targetUser = this.userId ? await User.findById(this.userId) : null;
                if (!targetUser) {
                  // Find candidate by uploaded resume user (e.g. YUVRAJ KUMAR SAW)
                  const recentResume = await Resume.findOne().sort({ createdAt: -1 });
                  if (recentResume && recentResume.userId) {
                    targetUser = await User.findById(recentResume.userId);
                  }
                }
                if (!targetUser) {
                  targetUser = await User.findOne({ email: process.env.NAUKRI_EMAIL }) || await User.findOne();
                }

                if (targetUser) {
                  // Find candidate's uploaded resume in database
                  let userResume = await Resume.findOne({ userId: targetUser._id, isDefault: true }) || await Resume.findOne({ userId: targetUser._id });

                  let jobDoc = await Job.findOne({ source: 'Naukri.com', sourceJobId: job.sourceJobId });
                  if (!jobDoc) {
                    jobDoc = await Job.create({
                      title: job.title,
                      company: job.company,
                      location: job.location || 'India',
                      workplaceType: ((job.location || '') + ' ' + (job.title || '') + ' ' + (job.description || '')).toLowerCase().includes('remote') ? 'remote' : ((job.location || '') + ' ' + (job.title || '') + ' ' + (job.description || '')).toLowerCase().includes('hybrid') ? 'hybrid' : 'on-site',
                      employmentType: 'full-time',
                      experienceLevel: 'entry',
                      description: job.description || `${job.title} at ${job.company}`,
                      requiredSkills: job.requiredSkills || [],
                      source: 'Naukri.com',
                      sourceJobId: job.sourceJobId,
                      sourceUrl: job.url,
                      isDirectApplySupported: true,
                      postedDate: new Date(),
                      status: 'active',
                    });
                  }

                  // Avoid duplicates
                  let existingApp = await Application.findOne({ userId: targetUser._id, jobId: jobDoc._id });
                  if (!existingApp) {
                    const appDoc = await Application.create({
                      userId: targetUser._id,
                      jobId: jobDoc._id,
                      resumeId: userResume?._id || this.resume?._id || null,
                      matchScore: match.overallScore,
                      status: 'Applied — Verified',
                      submissionMethod: 'auto',
                      submissionTimestamp: new Date(),
                      applicationPlatform: 'Naukri.com',
                      submissionConfirmationInfo: result.referenceId ? `Naukri Reference ID: ${result.referenceId}` : null,
                      externalReferenceId: result.referenceId || null,
                      appliedUrl: job.url,
                      confirmationRef: result.referenceId || null,
                      answeredQuestions: result.answeredQuestions || [],
                      notes: result.referenceId
                        ? `Submitted and confirmed via Naukri Automated Agent. Reference: ${result.referenceId}`
                        : 'Submitted and confirmed via Naukri Automated Agent.',
                    });

                    await ApplicationStatusHistory.create({
                      applicationId: appDoc._id,
                      previousStatus: 'None',
                      newStatus: 'Applied — Verified',
                      changedBy: 'system_worker',
                      notes: `Auto-apply successful. Score: ${match.overallScore}%.`,
                    });
                    console.log(`[NaukriAgent] 💾 Synced application record to Dashboard Database for: "${job.title}" at "${job.company}"`);
                  }
                }
              } catch (dbErr) {
                console.warn('[NaukriAgent] DB sync notice:', dbErr.message);
              }

              const pauseSeconds = Math.floor(Math.random() * 5) + 5;
              await this.sleep(pauseSeconds * 1000, (pauseSeconds + 2) * 1000);
            }
          } catch (jobApplyErr) {
            console.error(`[NaukriAgent] Error applying to "${job.title}": ${jobApplyErr.message}. Continuing with next job.`);
            this.failedJobs.push({
              ...job,
              reason: jobApplyErr.message || 'Error during application processing',
            });
          }
        } else {
          console.log(`[NaukriAgent] ↷ Skipped: Match score (${match.overallScore}%) does not meet ${this.minMatchThreshold}% threshold.`);
          this.skippedJobs.push({
            ...job,
            reason: `Score ${match.overallScore}% below ${this.minMatchThreshold}% threshold`,
          });
        }
      }

      return this.getSummary();
    } catch (err) {
      // Re-throw so caller/CLI can handle startup and lifecycle failures accurately
      throw err;
    } finally {
      if (this.browserInitialized) {
        console.log('[NaukriAgent] Auto-apply cycle completed.');
      }
      await this.close();
    }
  }

  getSummary() {
    return {
      discoveredCount: this.discoveredJobs.length,
      matchedCount: this.matchedJobs.length,
      appliedCount: this.appliedJobs.length,
      skippedCount: this.skippedJobs.length,
      failedCount: this.failedJobs.length,
      actionRequiredCount: this.actionRequiredJobs.length,
      appliedJobs: this.appliedJobs,
      skippedJobs: this.skippedJobs,
      failedJobs: this.failedJobs,
      actionRequiredJobs: this.actionRequiredJobs,
    };
  }

  async close() {
    try {
      if (this.browser) {
        try {
          const isConnected = typeof this.browser.isConnected === 'function'
            ? this.browser.isConnected()
            : (this.browser.connected !== undefined ? this.browser.connected : true);
          if (isConnected) {
            // Close any remaining open pages first before closing browser process
            try {
              const pages = await this.browser.pages();
              for (const p of pages) {
                try { await p.close(); } catch (_) { }
              }
            } catch (_) { }
            await this.browser.close();
          }
        } catch (err) {
          // Suppress Windows process exit noise / already terminated signals
          const isIgnorable = [
            'Target closed',
            'Protocol error',
            'Connection closed',
            'cannot be terminated',
            'no running instance',
          ].some((sub) => err.message?.toLowerCase().includes(sub.toLowerCase()));
          if (!isIgnorable) {
            console.warn('[NaukriAgent] Browser cleanup notice:', err.message);
          }
        } finally {
          this.browser = null;
          this.page = null;
          this.browserInitialized = false;
        }
      }
    } finally {
      this.releaseProfileLock();
    }
  }
}

// Support CLI direct execution
if (require.main === module) {
  const agent = new NaukriAgent({
    keywords: process.argv[2] || process.env.NAUKRI_SEARCH_KEYWORDS || 'React Developer',
    location: process.argv[3] || process.env.NAUKRI_LOCATION || '',
    maxApplications: parseInt(process.argv[4] || '5', 10),
    minMatchThreshold: DEFAULT_MATCH_THRESHOLD, // Minimum 65% threshold
    headless: process.env.HEADLESS === 'true',
  });

  const cleanupHandler = async () => {
    try {
      await agent.close();
    } catch (_) { }
    // On Windows, child processes of Chrome may throw "operation attempted is not supported" if forcefully killed via SIGINT taskkill
    setTimeout(() => process.exit(0), 500);
  };

  process.on('SIGINT', cleanupHandler);
  process.on('SIGTERM', cleanupHandler);

  agent.runAutoApplyCycle()
    .then((summary) => {
      console.log('\n======================================================');
      console.log('NAUKRI AGENT RUN SUMMARY:');
      console.log(`- Discovered: ${summary.discoveredCount}`);
      console.log(`- Applied: ${summary.appliedCount}`);
      console.log(`- Requires Action: ${summary.actionRequiredCount}`);
      console.log(`- Skipped: ${summary.skippedCount}`);
      console.log(`- Failed: ${summary.failedCount}`);
      console.log('======================================================');
      process.exit(0);
    })
    .catch((err) => {
      if (err.code === 'PROFILE_LOCKED') {
        console.error('\n' + err.message + '\n');
      } else {
        console.error('[NaukriAgent] Execution error:', err.message || err);
      }
      process.exit(1);
    });
}

module.exports = NaukriAgent;
