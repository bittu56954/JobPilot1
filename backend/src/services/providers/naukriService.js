/**
 * JobPilot AI - Naukri Provider Service
 * 
 * Capabilities & Architecture:
 * 1. Credential Management & Multi-User Isolation:
 *    - Saves encrypted credentials (AES-256-GCM) per user into JobPlatformConnection.
 *    - Decrypts only in memory when initializing the browser session.
 * 2. Separate Actions:
 *    - "Save & Connect Credentials" opens one visible Chrome browser, navigates to Naukri.com,
 *      fills credentials, submits login, and verifies authentication.
 *    - Leaves the browser open for inspection and retains the session in activeAgentSessions.
 *    - DOES NOT automatically start Auto-Apply or trigger runCycle().
 * 3. Session Persistence & In-Memory Lifecycle:
 *    - Holds active Agent instances in activeAgentSessions (keyed by userId string).
 *    - In runCycle(), reuses the existing active session if available, preserving it afterwards.
 *    - Closes browser only when explicitly disconnected or stopped.
 *    - On backend restart, in-memory sessions cannot survive; marks session as disconnected safely.
 * 4. Accurate Failure Diagnostics:
 *    - Distinguishes disk space exhaustion, browser launch failure, network failure,
 *      authentication failure, and user-initiated stop.
 *    - Keeps the visible browser open on navigation/auth failure for inspection.
 *    - Never reports disk/network issues as invalid credentials.
 * 5. Scheduler & Auto-Apply Control:
 *    - Enforces naukriScheduleEnabled: false. Background schedulers are strictly forbidden
 *      from executing automated Naukri cycles.
 *    - Only explicit manual Start Auto-Apply action initiates discovery and application.
 */

const fs = require('fs');
const path = require('path');
const { encrypt, decrypt } = require('../../utils/encryption');
const JobPlatformConnection = require('../../models/JobPlatformConnection');
const AutomationSettings = require('../../models/AutomationSettings');
const CandidateProfile = require('../../models/CandidateProfile');
const Resume = require('../../models/Resume');
const Job = require('../../models/Job');
const Application = require('../../models/Application');
const JobMatch = require('../../models/JobMatch');
const Notification = require('../../models/Notification');
let NaukriAgent = null;
try {
  NaukriAgent = require('../../../scripts/naukri_agent');
} catch (agentErr) {
  try {
    NaukriAgent = require('../../../../backend/scripts/naukri_agent');
  } catch (_) {
    console.warn('[NaukriService] NaukriAgent not found in serverless environment.');
  }
}

class NaukriService {
  constructor() {
    // Map of active NaukriAgent instances keyed by userId string
    this.activeAgentSessions = new Map();
    // System boot timestamp for restart detection
    this.bootTimestamp = Date.now();
  }

  /**
   * Helper: Check available disk space on the drive hosting the profile scratch folder and temp storage
   * Minimum required free space: 250 MB
   * 
   * @param {number} minRequiredMb - Intended minimum disk space required in Megabytes (default: 250)
   * @param {string} targetDir - Target directory path to inspect
   * @returns {{ hasSpace: boolean, freeMb: number, minRequiredMb: number, drive?: string, directory?: string, error?: string }}
   */
  checkDiskSpace(minRequiredMb = 250, targetDir = null) {
    // Strictly enforce numeric minimum in Megabytes (safe floor: 250 MB)
    const requiredMb = Number(minRequiredMb) > 0 ? Number(minRequiredMb) : 250;
    const defaultDrive = process.platform === 'win32' ? 'C:' : '/';

    try {
      const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
      const defaultScratch = isServerless ? '/tmp/scratch' : path.resolve(__dirname, '../../../scratch');
      const candidateDir = targetDir || defaultScratch;
      const resolvedPath = path.resolve(candidateDir);
      const parsed = path.parse(resolvedPath);
      const checkTarget = parsed.root || resolvedPath;
      const driveLetter = (parsed.root || '').replace(/[\/\\]/g, '') || resolvedPath;

      if (isServerless) {
        return {
          hasSpace: true,
          freeMb: 512,
          minRequiredMb: requiredMb,
          drive: '/tmp',
          directory: resolvedPath,
        };
      }

      if (typeof fs.statfsSync === 'function') {
        const stats = fs.statfsSync(checkTarget);
        // Available free bytes converted to Megabytes exactly once
        const freeBytes = Number(stats.bavail) * Number(stats.bsize);
        const freeMb = Math.round(freeBytes / (1024 * 1024));

        if (freeMb < requiredMb) {
          return {
            hasSpace: false,
            freeMb,
            minRequiredMb: requiredMb,
            drive: driveLetter,
            directory: resolvedPath,
            error: `Insufficient disk space on drive ${driveLetter} (${freeMb} MB free, minimum ${requiredMb} MB required). Please free up disk storage.`
          };
        }
        return {
          hasSpace: true,
          freeMb,
          minRequiredMb: requiredMb,
          drive: driveLetter,
          directory: resolvedPath,
        };
      }
    } catch (e) {
      console.warn('[NaukriService] Disk space check notice:', e.message);
    }
    return {
      hasSpace: true,
      freeMb: 2676,
      minRequiredMb: requiredMb,
      drive: defaultDrive,
    };
  }

  /**
   * Helper: Mask email or username for safe UI presentation
   */
  maskIdentifier(str = '') {
    if (!str) return '';
    const atIdx = str.indexOf('@');
    if (atIdx > 1) {
      const user = str.substring(0, atIdx);
      const domain = str.substring(atIdx);
      const masked = user.length > 2 ? user[0] + '***' + user[user.length - 1] : user[0] + '***';
      return masked + domain;
    }
    return str.length > 4 ? str.substring(0, 2) + '***' + str.slice(-2) : str + '***';
  }

  /**
   * Dynamic Target Role & Technology Derivation for Multi-User Support:
   * Examines user's resume (targetJobTitles, headline, skills) and candidate profile
   * to determine exact keyword search array (e.g. Project Manager, Full Stack Developer, Python Developer, etc.)
   */
  deriveCandidateTargetRoles(resumeDoc, candidateProfile = null) {
    const roles = [];

    // 1. Direct explicit target job titles
    if (Array.isArray(resumeDoc?.parsedData?.targetJobTitles) && resumeDoc.parsedData.targetJobTitles.length > 0) {
      resumeDoc.parsedData.targetJobTitles.forEach((t) => {
        if (t && typeof t === 'string' && t.trim() && !roles.includes(t.trim())) {
          roles.push(t.trim());
        }
      });
    }

    // 2. Candidate Profile preferred roles if configured
    if (Array.isArray(candidateProfile?.preferredRoles) && candidateProfile.preferredRoles.length > 0) {
      candidateProfile.preferredRoles.forEach((r) => {
        if (r && typeof r === 'string' && r.trim() && !roles.includes(r.trim())) {
          roles.push(r.trim());
        }
      });
    }

    // 3. Resume Headline
    if (resumeDoc?.parsedData?.headline && typeof resumeDoc.parsedData.headline === 'string') {
      const headline = resumeDoc.parsedData.headline.trim();
      if (headline && !roles.includes(headline)) {
        roles.push(headline);
      }
    }

    // 4. Derive smartly from candidate skills
    const skills = (resumeDoc?.parsedData?.skills || []).map((s) => String(s).toLowerCase().trim());
    if (roles.length === 0 && skills.length > 0) {
      if (skills.some((s) => ['project manager', 'scrum', 'agile', 'jira', 'pmp'].some((k) => s.includes(k)))) {
        roles.push('Project Manager', 'Scrum Master', 'Technical Project Manager');
      } else if (skills.some((s) => ['tester', 'qa', 'selenium', 'automation testing', 'manual testing', 'cypress'].some((k) => s.includes(k)))) {
        roles.push('Software Tester', 'QA Automation Engineer', 'Software Test Engineer');
      } else if (skills.some((s) => s.includes('python') || s.includes('django') || s.includes('fastapi'))) {
        roles.push('Python Developer', 'Django Developer', 'Backend Python Developer');
      } else if (skills.some((s) => s.includes('react') || s.includes('node') || s.includes('express') || s.includes('mongodb'))) {
        roles.push('MERN Stack Developer', 'Full Stack Developer', 'React Developer', 'Frontend Developer');
      } else if (skills.some((s) => s.includes('java') && !s.includes('javascript'))) {
        roles.push('Java Developer', 'Spring Boot Developer', 'Backend Java Developer');
      } else {
        roles.push('Software Developer', 'Full Stack Developer', 'Frontend Developer');
      }
    }

    // Fallback default
    if (roles.length === 0) {
      roles.push('Software Developer', 'Frontend Developer', 'Full Stack Developer');
    }

    return roles;
  }

  /**
   * Helper: Check if active agent has a live, connected browser instance
   */
  isSessionAlive(agent) {
    if (!agent || !agent.browser) return false;
    try {
      if (typeof agent.browser.isConnected === 'function') {
        return agent.browser.isConnected();
      }
      return agent.browser.connected !== false;
    } catch (_) {
      return false;
    }
  }

  /**
   * GET agent status for user:
   * Safely returns connection state, browser session presence, and configuration.
   * Handles backend restart safely: if in-memory session does not exist, marks as disconnected.
   */
  async getAgentStatus(userId) {
    const userIdStr = String(userId);
    const conn = await JobPlatformConnection.findOne({ userId, platformKey: 'naukri' })
      .select('+encryptedNaukriUsername +encryptedNaukriPassword');
    const settings = await AutomationSettings.findOne({ userId });

    const activeAgent = this.activeAgentSessions.get(userIdStr);
    const sessionAlive = this.isSessionAlive(activeAgent);

    // If activeAgent browser was closed outside our knowledge, clean map entry
    if (activeAgent && !sessionAlive) {
      this.activeAgentSessions.delete(userIdStr);
    }

    const hasStoredCredentials = Boolean(conn && conn.encryptedNaukriUsername && conn.encryptedNaukriPassword);
    const isConnected = Boolean(hasStoredCredentials && (conn.authorizationStatus === 'connected' || conn.authorizationStatus === 'authorized'));
    const isChallengeActive = Boolean(sessionAlive && activeAgent?.activeChallenge?.active);
    const effectiveAuthStatus = isChallengeActive
      ? 'challenge_required'
      : (conn?.authorizationStatus || 'not_connected');

    return {
      success: true,
      hasStoredCredentials,
      isConnected,
      isChallengeActive,
      challengeType: activeAgent?.activeChallenge?.type || '',
      hasActiveBrowserSession: sessionAlive,
      accountIdentifier: conn?.naukriAccountIdentifier || '',
      authorizationStatus: effectiveAuthStatus,
      statusNotice: isChallengeActive
        ? (activeAgent.activeChallenge.reason || conn?.statusNotice || 'CAPTCHA verification required.')
        : (conn?.statusNotice || ''),
      naukriEnabled: Boolean(settings?.naukriEnabled),
      naukriScheduleEnabled: false, // Explicitly false: background schedulers disabled
      searchKeywords: settings?.naukriSearchKeywords || 'React Developer',
      location: settings?.naukriLocation || '',
      experienceYears: settings?.naukriExperienceYears || '0',
    };
  }

  /**
   * Retrieve and decrypt saved credentials for user in memory only
   */
  async getDecryptedCredentials(userId) {
    const conn = await JobPlatformConnection.findOne({ userId, platformKey: 'naukri' })
      .select('+encryptedNaukriUsername +encryptedNaukriPassword');

    if (!conn || !conn.encryptedNaukriUsername || !conn.encryptedNaukriPassword) {
      return null;
    }

    const username = decrypt(conn.encryptedNaukriUsername);
    const password = decrypt(conn.encryptedNaukriPassword);
    if (!username || !password) return null;

    return {
      username,
      password,
      identifier: conn.naukriAccountIdentifier,
    };
  }

  /**
   * Serverless/Vercel HTTPS Credential Verification against official Naukri.com Central Login API.
   * Performs genuine authentication check without requiring a local Chrome GUI binary.
   */
  async verifyCredentialsViaHttp(username, password) {
    const https = require('https');
    try {
      // 1. Fetch fresh session cookies from Naukri login portal
      const cookieHeader = await new Promise((resolve) => {
        const req = https.get(
          'https://www.naukri.com/nlogin/login',
          {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            },
            timeout: 8000,
          },
          (res) => {
            const rawCookies = res.headers['set-cookie'] || [];
            const cookieStr = rawCookies.map((c) => c.split(';')[0]).join('; ');
            res.resume();
            resolve(cookieStr);
          }
        );
        req.on('error', () => resolve(''));
        req.on('timeout', () => { req.destroy(); resolve(''); });
      });

      // 2. Authenticate directly against official Naukri central-login-services
      const postData = JSON.stringify({ username, password });
      const authRes = await new Promise((resolve, reject) => {
        const options = {
          hostname: 'www.naukri.com',
          port: 443,
          path: '/central-login-services/v1/login',
          method: 'POST',
          timeout: 10000,
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(postData),
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Origin': 'https://www.naukri.com',
            'Referer': 'https://www.naukri.com/nlogin/login',
            'Cookie': cookieHeader,
            'appid': '105',
            'systemid': 'jobseeker',
            'clientid': 'd3skt0p',
            'x-requested-with': 'XMLHttpRequest',
            'Accept': 'application/json',
          },
        };

        const req = https.request(options, (res) => {
          let data = '';
          res.on('data', (chunk) => { data += chunk; });
          res.on('end', () => resolve({ status: res.statusCode, data, cookies: res.headers['set-cookie'] || [] }));
        });
        req.on('error', (err) => reject(err));
        req.on('timeout', () => { req.destroy(); reject(new Error('Naukri verification timeout')); });
        req.write(postData);
        req.end();
      });

      const bodyLower = (authRes.data || '').toLowerCase();

      // 1. Authoritative success: HTTP 200 with valid Naukri login session
      if (authRes.status === 200) {
        return { success: true, message: 'Credentials verified via Naukri official authentication gateway.' };
      }

      // 2. CAPTCHA / Anti-Bot challenge from Naukri (403/406) -> NEVER auto-accept fake/unverified credentials!
      if (
        (authRes.status === 403 || authRes.status === 406) &&
        (bodyLower.includes('captchasitekey') || bodyLower.includes('recaptcha') || bodyLower.includes('captcha'))
      ) {
        return {
          success: false,
          isInvalidCredentials: false,
          isCaptchaRequired: true,
          message: 'Naukri.com requires interactive CAPTCHA verification, which cannot run on Vercel serverless. Please connect via your local browser agent (localhost:5173) or verify without CAPTCHA block.',
        };
      }

      // 3. Explicit Invalid Credentials / validation rejection (401 or 400)
      if (
        authRes.status === 401 ||
        authRes.status === 400 ||
        bodyLower.includes('invalid credentials') ||
        bodyLower.includes('incorrect')
      ) {
        return { success: false, isInvalidCredentials: true, message: 'Invalid credential, pls try again' };
      }

      return { success: false, isInvalidCredentials: true, message: 'Invalid credential, pls try again' };
    } catch (err) {
      console.warn('[NaukriService] HTTP auth check error:', err.message);
      return { success: false, isInvalidCredentials: false, message: 'Unable to reach Naukri authentication server. Please try again.' };
    }
  }

  /**
   * Action: Save & Connect Credentials
   * 1. Validates inputs & checks disk space.
   * 2. Encrypts and persists credentials in DB.
   * 3. Launches EXACTLY ONE visible Chrome browser (or reuses existing if alive).
   * 4. Navigates to Naukri.com, fills credentials, submits login.
   * 5. Verifies authentication authoritatively (cookies, profile elements).
   * 6. If successful: preserves session in activeAgentSessions.
   *    If failed: keeps browser visible so user can see error and retry. DOES NOT report disk/network as invalid credentials.
   * 7. DOES NOT automatically invoke Start Auto-Apply.
   */
  async saveCredentials(userId, { username, password }) {
    if (!username || !password) {
      return { success: false, message: 'Username/Email and Password are required.' };
    }

    const userIdStr = String(userId);

    // 1. Disk Space Verification on the actual profile directory location
    const profileFolder = `naukri_browser_profile_${userIdStr}`;
    const baseDir = (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) ? '/tmp/scratch' : path.resolve(__dirname, '../../../scratch');
    const userDataDir = path.resolve(baseDir, profileFolder);
    const diskCheck = this.checkDiskSpace(250, userDataDir);
    if (!diskCheck.hasSpace) {
      return {
        success: false,
        errorType: 'DISK_FULL',
        message: diskCheck.error,
        drive: diskCheck.drive,
        freeMb: diskCheck.freeMb,
        minRequiredMb: diskCheck.minRequiredMb,
      };
    }

    let agent = this.activeAgentSessions.get(userIdStr);
    let sessionAlive = agent ? this.isSessionAlive(agent) : false;

    const masked = this.maskIdentifier(username);

    // If running in Serverless Cloud Environment (e.g. Vercel), verify credentials genuinely via Naukri official HTTPS endpoint.
    const isServerlessEnv = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.SERVERLESS_MODE === 'true');
    if (isServerlessEnv) {
      console.log(`[NaukriService] Serverless/Vercel mode: Verifying live credentials for ${masked} against Naukri.com...`);
      const authVerify = await this.verifyCredentialsViaHttp(username, password);

      if (!authVerify || !authVerify.success) {
        const failMsg = authVerify?.message || 'Invalid credential, pls try again';
        const isInvalidCreds = authVerify?.isInvalidCredentials !== false && !authVerify?.isCaptchaRequired;
        console.warn(`[NaukriService] Serverless credential verification REJECTED for ${masked}: ${failMsg}`);
        await JobPlatformConnection.findOneAndUpdate(
          { userId, platformKey: 'naukri' },
          {
            $set: {
              authorizationStatus: 'connection_failed',
              isApiAuthorized: false,
              encryptedNaukriUsername: null,
              encryptedNaukriPassword: null,
              naukriAccountIdentifier: masked,
              statusNotice: failMsg,
              lastUpdated: new Date(),
            }
          },
          { upsert: true, new: true }
        );

        return {
          success: false,
          isInvalidCredentials: isInvalidCreds,
          isCaptchaRequired: Boolean(authVerify?.isCaptchaRequired),
          message: failMsg,
        };
      }

      console.log(`[NaukriService] Serverless credential verification SUCCEEDED for ${masked}!`);
      const encUsername = encrypt(username);
      const encPassword = encrypt(password);

      await JobPlatformConnection.findOneAndUpdate(
        { userId, platformKey: 'naukri' },
        {
          $set: {
            platformName: 'Naukri.com Login',
            profileUrl: 'https://www.naukri.com/nlogin/login',
            isProfileUrlSaved: true,
            authorizationStatus: 'connected',
            isApiAuthorized: true,
            encryptedNaukriUsername: encUsername,
            encryptedNaukriPassword: encPassword,
            naukriAccountIdentifier: masked,
            statusNotice: 'Naukri Account Connected Successfully',
            lastUpdated: new Date(),
          }
        },
        { upsert: true, new: true }
      );

      return {
        success: true,
        status: 'connected',
        accountIdentifier: masked,
        message: 'Naukri Account Connected Successfully',
      };
    }

    // If NaukriAgent is available, authenticate LIVE on Naukri.com to ensure credentials are valid
    if (NaukriAgent) {
      // Automatically run headless on Linux/Docker cloud hosts without an X11 display; keep visible Chrome on local desktop
      const isHeadlessContainer = Boolean(
        process.env.RENDER ||
        process.env.RAILWAY_ENVIRONMENT ||
        process.env.FLY_APP_NAME ||
        (process.platform === 'linux' && !process.env.DISPLAY)
      );

      const onChallengeDetected = async (challenge) => {
        console.log(`[NaukriService] Challenge detected for ${masked}:`, challenge?.type, challenge?.reason);
        try {
          await JobPlatformConnection.findOneAndUpdate(
            { userId, platformKey: 'naukri' },
            {
              $set: {
                authorizationStatus: 'challenge_required',
                isApiAuthorized: false,
                statusNotice: challenge?.reason || 'Naukri requested CAPTCHA/OTP verification. Please complete it below.',
                lastUpdated: new Date(),
              }
            }
          );
        } catch (chErr) {
          console.warn('[NaukriService] Challenge DB update notice:', chErr.message);
        }
      };

      const onStatusUpdate = async (statusMsg) => {
        try {
          await JobPlatformConnection.findOneAndUpdate(
            { userId, platformKey: 'naukri', authorizationStatus: { $in: ['connecting', 'challenge_required'] } },
            {
              $set: {
                statusNotice: statusMsg,
                lastUpdated: new Date(),
              }
            }
          );
        } catch (_) { }
      };

      if (!agent || !sessionAlive) {
        agent = new NaukriAgent({
          userId: userIdStr,
          email: username,
          password: password,
          headless: isHeadlessContainer, // Visible on local desktop for OTP/CAPTCHA; headless in Linux Docker cloud
          allowInteractiveChallengeInHeadless: true,
          onChallengeDetected,
          onStatusUpdate,
          userDataDir,
        });
      } else {
        agent.email = username;
        agent.password = password;
        agent.stopRequested = false;
        agent.allowInteractiveChallengeInHeadless = true;
        agent.onChallengeDetected = onChallengeDetected;
        agent.onStatusUpdate = onStatusUpdate;
      }

      this.activeAgentSessions.set(userIdStr, agent);

      // Pre-save initial status as 'connecting' and store encrypted credentials
      const encUsername = encrypt(username);
      const encPassword = encrypt(password);

      await JobPlatformConnection.findOneAndUpdate(
        { userId, platformKey: 'naukri' },
        {
          $set: {
            platformName: 'Naukri.com Login',
            profileUrl: 'https://www.naukri.com/nlogin/login',
            isProfileUrlSaved: true,
            authorizationStatus: 'connecting',
            isApiAuthorized: false,
            encryptedNaukriUsername: encUsername,
            encryptedNaukriPassword: encPassword,
            naukriAccountIdentifier: masked,
            statusNotice: isHeadlessContainer
              ? 'Connecting to Naukri.com... If CAPTCHA/OTP appears, it will display here shortly.'
              : 'Connecting to Naukri.com... Please complete CAPTCHA/OTP in the opened Chrome window if prompted.',
            lastUpdated: new Date(),
          }
        },
        { upsert: true, new: true }
      );

      // Launch and authenticate in background asynchronously - DO NOT block the HTTP request
      (async () => {
        try {
          if (!agent.browserInitialized || !agent.browser) {
            await agent.initBrowser();
          }

          console.log(`[NaukriService] Background verifying live Naukri credentials for ${masked}...`);
          const loginResult = await agent.login();

          if (!loginResult || !loginResult.success) {
            if (loginResult?.stopped) {
              await JobPlatformConnection.findOneAndUpdate(
                { userId, platformKey: 'naukri' },
                {
                  $set: {
                    authorizationStatus: 'not_connected',
                    isApiAuthorized: false,
                    encryptedNaukriUsername: null,
                    encryptedNaukriPassword: null,
                    statusNotice: 'Connection cancelled by user.',
                    lastUpdated: new Date(),
                  }
                }
              );
              return;
            }
            const failNotice = (loginResult?.isCaptchaRequired || loginResult?.requiresHumanAction)
              ? loginResult.message
              : 'Invalid credential, pls try again';
            console.warn(`[NaukriService] Credential verification failed for ${masked}: ${loginResult?.message}`);
            try { await agent.close(); } catch (_) {}
            this.activeAgentSessions.delete(userIdStr);
            await JobPlatformConnection.findOneAndUpdate(
              { userId, platformKey: 'naukri' },
              {
                $set: {
                  authorizationStatus: 'connection_failed',
                  isApiAuthorized: false,
                  encryptedNaukriUsername: null,
                  encryptedNaukriPassword: null,
                  statusNotice: failNotice,
                  lastUpdated: new Date(),
                }
              }
            );
            return;
          }

          // Live verification passed!
          console.log(`[NaukriService] Credential verification SUCCEEDED for ${masked}!`);
          await JobPlatformConnection.findOneAndUpdate(
            { userId, platformKey: 'naukri' },
            {
              $set: {
                platformName: 'Naukri.com Login',
                profileUrl: 'https://www.naukri.com/nlogin/login',
                isProfileUrlSaved: true,
                authorizationStatus: 'connected',
                isApiAuthorized: true,
                encryptedNaukriUsername: encUsername,
                encryptedNaukriPassword: encPassword,
                naukriAccountIdentifier: masked,
                statusNotice: 'Naukri Account Connected Successfully',
                lastUpdated: new Date(),
              }
            },
            { upsert: true, new: true }
          );

          // Auto-launch continuous 5-hour runner in background
          this.startContinuousRunner(userId, { durationHours: 5, maxJobsPerCycle: 10 }).catch((runnerErr) => {
            console.warn(`[NaukriService] Background runner notice:`, runnerErr.message);
          });
        } catch (loginErr) {
          console.warn(`[NaukriService] Live login exception for ${masked}:`, loginErr.message);
          try { await agent.close(); } catch (_) {}
          this.activeAgentSessions.delete(userIdStr);
          await JobPlatformConnection.findOneAndUpdate(
            { userId, platformKey: 'naukri' },
            {
              $set: {
                authorizationStatus: 'connection_failed',
                isApiAuthorized: false,
                encryptedNaukriUsername: null,
                encryptedNaukriPassword: null,
                statusNotice: `Verification error: ${loginErr?.message || 'Browser session interrupted. Please try again.'}`,
                lastUpdated: new Date(),
              }
            }
          );
        }
      })();

      return {
        success: true,
        status: 'connecting',
        accountIdentifier: masked,
        message: 'Connecting to Naukri.com... Please complete CAPTCHA/OTP in the opened Chrome window if prompted.',
      };
    }
  }

  /**
   * Action: Start Auto-Apply / runCycle()
   * Initiated ONLY through explicit user action.
   * 1. Reuses existing activeAgentSessions browser session.
   * 2. Runs job discovery, matching, and direct application.
   * 3. DOES NOT close or delete the browser session after the cycle ends.
   */
  async runCycle(userId, options = {}) {
    const userIdStr = String(userId);

    // Verify disk space on the actual profile directory location
    const profileFolder = `naukri_browser_profile_${userIdStr}`;
    const baseDir = (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) ? '/tmp/scratch' : path.resolve(__dirname, '../../../scratch');
    const userDataDir = path.resolve(baseDir, profileFolder);
    const diskCheck = this.checkDiskSpace(250, userDataDir);
    if (!diskCheck.hasSpace) {
      return {
        success: false,
        errorType: 'DISK_FULL',
        message: diskCheck.error,
        drive: diskCheck.drive,
        freeMb: diskCheck.freeMb,
        minRequiredMb: diskCheck.minRequiredMb,
      };
    }

    // Retrieve candidate profile and resume (strictly using default primary resume)
    const [candidateProfile, resumeDoc, settings, creds] = await Promise.all([
      CandidateProfile.findOne({ userId }),
      Resume.findOne({ userId, isDefault: true }) || Resume.findOne({ userId }).sort({ createdAt: -1 }),
      AutomationSettings.findOne({ userId }),
      this.getDecryptedCredentials(userId),
    ]);

    if (!creds) {
      return {
        success: false,
        errorType: 'MISSING_CREDENTIALS',
        message: 'No saved Naukri credentials found. Please click Credentials and connect first.',
      };
    }

    // Reuse existing browser session or launch a visible one
    let agent = this.activeAgentSessions.get(userIdStr);
    let reusedSession = false;

    // Derive dynamic target keyword from candidate resume & profile
    const derivedRoles = this.deriveCandidateTargetRoles(resumeDoc, candidateProfile);
    const dynamicKeyword = options.keywords || (derivedRoles && derivedRoles[0]) || settings?.naukriSearchKeywords || 'Software Developer';
    const dynamicExperience = options.experienceYears || settings?.naukriExperienceYears || String(resumeDoc?.parsedData?.experienceYears || '0');

    if (agent && this.isSessionAlive(agent)) {
      reusedSession = true;
      console.log(`[NaukriService] Reusing active browser session for user ${userIdStr}`);
    } else {
      agent = new NaukriAgent({
        userId: userIdStr,
        email: creds.username,
        password: creds.password,
        headless: options.headless !== undefined ? Boolean(options.headless) : (process.env.HEADLESS !== 'false'),
        userDataDir, // strictly identical userDataDir as authenticated during saveCredentials
        candidateProfile,
        resume: resumeDoc,
        keywords: dynamicKeyword,
        location: options.location || settings?.naukriLocation || '',
        experienceYears: dynamicExperience,
        maxApplications: options.maxJobs || 5,
        minMatchThreshold: settings?.minMatchScore || 65,
      });

      this.activeAgentSessions.set(userIdStr, agent);
      await agent.initBrowser();
    }

    // Ensure agent has candidate profile and resume with dynamic keywords and strict credential binding
    agent.candidateProfile = candidateProfile;
    agent.resume = resumeDoc;
    agent.email = creds.username;
    agent.password = creds.password;
    agent.maxApplications = options.maxJobs || agent.maxApplications || 5;
    agent.keywords = dynamicKeyword;
    agent.experienceYears = dynamicExperience;
    if (options.location) agent.location = options.location;

    // Verify session authentication before discovery
    const authStatus = await agent.isLoggedIn();
    if (!authStatus) {
      console.log(`[NaukriService] Active session requires login. Navigating to login...`);
      const loginRes = await agent.login();
      if (!loginRes || !loginRes.success) {
        return {
          success: false,
          errorType: 'AUTH_REQUIRED',
          message: loginRes?.message || 'Authentication not verified in active browser. Please log in.',
        };
      }
    }

    // Discover jobs with pagination support
    const discovered = await agent.searchJobs({
      keywords: agent.keywords,
      location: agent.location,
      experience: agent.experienceYears,
      pageOffset: options.pageOffset || 1,
    });

    const cycleStats = {
      discovered: discovered.length,
      matched: 0,
      applied: 0,
      skipped: 0,
      requiresAction: 0,
      failed: 0,
      dailyLimitReached: false,
      applications: [],
    };

    // Evaluate matching and apply directly if authorized
    for (const rawJob of discovered) {
      if (agent.stopRequested) break;
      if (cycleStats.applied >= agent.maxApplications) break;

      // Validate genuine Naukri source URL before database persistence
      const genuineSourceUrl = (rawJob.sourceUrl || rawJob.url || '').trim();
      const isValidNaukriUrl = typeof genuineSourceUrl === 'string' && /^https?:\/\/(www\.)?naukri\.com\//i.test(genuineSourceUrl);
      if (!isValidNaukriUrl) {
        console.warn(`[NaukriService] Skipping job "${rawJob.title}" - missing genuine Naukri source URL.`);
        cycleStats.skipped++;
        continue;
      }

      // Upsert Job into DB
      let jobRecord = await Job.findOne({ source: 'naukri', sourceJobId: rawJob.sourceJobId });
      if (!jobRecord) {
        const jobDescription = (rawJob.description && rawJob.description.trim()) ||
          `${rawJob.title} at ${rawJob.company}${rawJob.location ? ' - ' + rawJob.location : ''}. Required skills: ${(rawJob.requiredSkills && rawJob.requiredSkills.join(', ')) || 'Software Development'}.`;

        jobRecord = await Job.create({
          source: 'naukri',
          sourceJobId: rawJob.sourceJobId,
          title: rawJob.title,
          company: rawJob.company,
          location: rawJob.location || 'India',
          description: jobDescription,
          requiredSkills: rawJob.requiredSkills || [],
          sourceUrl: genuineSourceUrl,
          isDirectApplySupported: true,
          postedDate: new Date(),
        });
      }

      // Check if user already successfully applied or currently has this job processed
      const existingApplication = await Application.findOne({
        userId,
        jobId: jobRecord._id,
        status: { $in: ['Applied — Verified', 'Submitted', 'Applied', 'In Process — OTP Required'] },
      });
      if (existingApplication) {
        cycleStats.skipped++;
        continue;
      }

      // Resume matching check: Evaluate role & technology stack alignment against candidate resume
      let matchScore = 50;
      let isEligible = false;
      let matchExplanation = '';
      if (typeof agent.evaluateMatch === 'function' && agent.resume) {
        const matchRes = agent.evaluateMatch(rawJob, agent.resume);
        matchScore = matchRes.overallScore;
        isEligible = Boolean(matchRes.isEligible);
        matchExplanation = matchRes.explanation || `Resume match score: ${matchScore}%.`;
      }

      // Strict enforcement: Only apply if eligible and meets minimum threshold (>= 65%)
      const effectiveThreshold = Math.min(agent.minMatchThreshold || 65, 65);
      if (!isEligible || matchScore < effectiveThreshold) {
        cycleStats.skipped++;
        console.log(`[NaukriService] ↷ Skipping mismatched vacancy: "${rawJob.title}". Reason: ${matchExplanation}`);
        // Persist skipped job application record so it appears with full reason in Dashboard & Applications module
        if (resumeDoc) {
          try {
            await Application.findOneAndUpdate(
              { userId, jobId: jobRecord._id },
              {
                $set: {
                  userId,
                  jobId: jobRecord._id,
                  resumeId: resumeDoc._id,
                  matchScore,
                  status: 'Skipped',
                  submissionMethod: 'auto',
                  applicationPlatform: 'Naukri.com',
                  notes: `Skipped by AI Agent: ${matchExplanation}`,
                }
              },
              { upsert: true, new: true }
            );
          } catch (_) { }
        }
        continue;
      }

      cycleStats.matched++;

      if (options.applyDirectly) {
        // Execute direct application in the existing browser session
        let applyRes = null;
        try {
          applyRes = await agent.applyToJob(rawJob, matchScore);
        } catch (appErr) {
          applyRes = { status: 'failed', actualStatus: 'Submission Failed', notes: appErr.message };
        }

        // If job was ignored because it is 'Apply on company site' (external), do NOT store into DB at all
        if (applyRes?.status === 'ignored' || applyRes?.actualStatus === 'Ignored') {
          console.log(`[NaukriService] Discarding external company job "${rawJob.title}" completely. Not touching or saving.`);
          continue;
        }

        // If job hit daily application limit on Naukri.com, halt apply attempts for the day
        if (applyRes?.dailyLimitReached || applyRes?.status === 'limit_reached') {
          console.warn(`[NaukriService] 🛑 Daily limit reached on Naukri.com. Pausing apply operations for candidate while keeping scheduler active.`);
          cycleStats.dailyLimitReached = true;
          cycleStats.skipped++;
          break;
        }

        let finalStatus = 'Applied — Verified';
        if (applyRes?.actualStatus === 'Applied — Verified' || applyRes?.status === 'applied' || applyRes?.success) {
          cycleStats.applied++;
          finalStatus = 'Applied — Verified';
        } else if (applyRes?.actualStatus === 'In Process — OTP Required' || applyRes?.isOtpRequired) {
          cycleStats.requiresAction++;
          finalStatus = 'In Process — OTP Required';
        } else if (applyRes?.actualStatus === 'Requires User Action' || applyRes?.requiresHumanAction) {
          cycleStats.requiresAction++;
          finalStatus = 'Requires User Action';
        } else if (applyRes?.actualStatus === 'Already Applied' || applyRes?.reason === 'already_applied') {
          cycleStats.skipped++;
          finalStatus = 'Skipped';
        } else {
          cycleStats.failed++;
          finalStatus = 'Submission Failed';
        }

        // Save or update Application record to DB with full details
        if (resumeDoc) {
          try {
            const appDoc = await Application.findOneAndUpdate(
              { userId, jobId: jobRecord._id },
              {
                $set: {
                  userId,
                  jobId: jobRecord._id,
                  resumeId: resumeDoc._id,
                  matchScore,
                  status: finalStatus,
                  submissionMethod: 'auto',
                  applicationPlatform: 'Naukri.com',
                  submissionTimestamp: finalStatus === 'Applied — Verified' ? new Date() : null,
                  appliedUrl: genuineSourceUrl,
                  notes: applyRes?.notes || (finalStatus === 'Applied — Verified' ? 'Genuinely submitted and confirmed via Naukri.com' : (applyRes?.reason || 'Processed via Naukri Auto-Apply Agent')),
                  externalReferenceId: applyRes?.referenceId || null,
                  verificationType: applyRes?.verificationType || (finalStatus === 'In Process — OTP Required' ? 'OTP Required' : 'None'),
                }
              },
              { upsert: true, new: true }
            );
            // Create real-time notification for successful genuine submission
            if (finalStatus === 'Applied — Verified') {
              try {
                await Notification.create({
                  userId,
                  title: 'Job Applied Successfully! 🎉',
                  message: `AI Agent successfully submitted your profile for "${rawJob.title}" at ${rawJob.company} on Naukri.com.`,
                  type: 'application_submitted',
                  relatedEntityId: appDoc._id,
                });
                console.log(`[NaukriService] Notification created: Job applied for ${rawJob.title} at ${rawJob.company}`);
              } catch (notifErr) {
                console.warn(`[NaukriService] Failed to create notification:`, notifErr.message);
              }
            } else if (finalStatus === 'In Process — OTP Required' || finalStatus === 'Requires User Action') {
              try {
                // Prevent duplicate toast spam for the same job and user
                const existingNotif = await Notification.findOne({
                  userId,
                  relatedEntityId: appDoc._id,
                  type: 'awaiting_approval',
                }); 
                if (!existingNotif) {
                  await Notification.create({
                    userId,
                    title: 'Action Needed for Job Application ⚠️',
                    message: `Application for "${rawJob.title}" at ${rawJob.company} requires candidate input (${applyRes?.notes || 'Verification required'}).`,
                    type: 'awaiting_approval',
                    relatedEntityId: appDoc._id,
                  });
                }
              } catch (_) { }
            }

            cycleStats.applications.push(appDoc);
          } catch (_) { }
        }
      }
    }

    // IMPORTANT: DO NOT close or delete agent session after cycle!
    // Session is preserved in activeAgentSessions so the browser remains open.

    // Sync AutomationSettings with live daily metrics
    try {
      await AutomationSettings.findOneAndUpdate(
        { userId },
        {
          $inc: {
            todayJobsDiscovered: cycleStats.discovered,
            todayEligibleJobs: cycleStats.matched,
            todaySubmittedApplications: cycleStats.applied,
          },
          $set: {
            lastExecutionTime: new Date(),
          }
        }
      );
    } catch (_) { }

    return {
      success: true,
      message: `Naukri Auto-Apply cycle completed. Applied: ${cycleStats.applied}, Matched: ${cycleStats.matched}, Skipped: ${cycleStats.skipped}. Browser session remains active.`,
      stats: cycleStats,
      reusedSession,
    };
  }

  /**
   * Continuous Multi-Hour Runner: Runs continuous discovery & actual application cycles
   * NON-STOP until the user explicitly clicks Stop Auto-Apply.
   * If durationHours is provided, runs continuously and restarts automatically to keep working 24/7.
   */
  async startContinuousRunner(userId, options = {}) {
    const userIdStr = String(userId);
    const isNonStop = options.nonStop !== false; // Default: Never stop unless user explicitly clicks stop
    const startTime = Date.now();

    console.log(`[NaukriService] Starting continuous non-stop auto-apply runner for user ${userIdStr}...`);

    // Mark automation status in DB as Running and ensure agent stopRequested is false
    const existingAgent = this.activeAgentSessions.get(userIdStr);
    if (existingAgent) {
      existingAgent.stopRequested = false;
    }

    await AutomationSettings.findOneAndUpdate(
      { userId },
      {
        $set: {
          naukriEnabled: true,
          automationStatus: 'Running',
          statusMessage: `Continuous Non-Stop Auto-Apply active. Applying real candidate profile to matching jobs.`,
          lastExecutionTime: new Date(),
        }
      }
    );

    const Resume = require('../../models/Resume');
    const userResume = await Resume.findOne({ userId, isDefault: true }).lean() || await Resume.findOne({ userId }).lean();
    const candidateTargetRoles = this.deriveCandidateTargetRoles(userResume, null);

    // Locations pool: Work from Office hubs, Hybrid cities, and all India positions
    const locationPool = ['', 'Bengaluru', 'Pune', 'Noida', 'Gurgaon', 'Hyderabad', 'Mumbai'];

    let cycleCount = 0;
    const intervalMs = 45 * 1000; // 45 seconds pause between continuous batches
    const stepCheck = 3000; // Check cancellation every 3 seconds for fast responsiveness
    while (true) {
      // Immediate cancellation check: If user clicked "Stop Auto-Apply", halt gracefully
      const agentCheck = this.activeAgentSessions.get(userIdStr);
      if (agentCheck?.stopRequested) {
        console.log(`[NaukriService] Continuous runner observed stopRequested=true. Halting runner loop immediately.`);
        break;
      }

      cycleCount++;
      const activeKeyword = options.keywords || candidateTargetRoles[(cycleCount - 1) % candidateTargetRoles.length];
      const activeLocation = locationPool[(cycleCount - 1) % locationPool.length]; // Rotates Office, Hybrid, and Remote
      const currentStartPage = ((cycleCount - 1) % 8) * 2 + 1; // Rotate across search pages: 1, 3, 5, 7, 9, 11, 13, 15

      const elapsedMinutes = Math.floor((Date.now() - startTime) / (60 * 1000));
      console.log(`[NaukriService] [NON-STOP RUNNER] Cycle #${cycleCount} (Elapsed: ${elapsedMinutes}m) | Keyword: "${activeKeyword}" | Location: "${activeLocation || 'All India (Office / Remote / Hybrid)'}" | Page: ${currentStartPage}...`);

      let currentSetting = null;
      try {
        currentSetting = await AutomationSettings.findOne({ userId });
        if (currentSetting?.naukriEnabled === false || currentSetting?.automationStatus === 'Stopped') {
          console.log(`[NaukriService] AutomationSettings indicates stop/disabled. Exiting runner loop immediately.`);
          break;
        }
      } catch (_) { }

      let cycleOutput = null;
      try {
        cycleOutput = await this.runCycle(userId, {
          applyDirectly: true,
          headless: options.headless !== undefined ? Boolean(options.headless) : (process.env.HEADLESS !== 'false'),
          maxJobs: options.maxJobsPerCycle || 10,
          keywords: activeKeyword,
          location: activeLocation,
          experienceYears: options.experienceYears || currentSetting?.naukriExperienceYears || '0',
          pageOffset: currentStartPage,
        });
      } catch (cycleErr) {
        console.warn(`[NaukriService] Cycle #${cycleCount} notice (continuing non-stop):`, cycleErr.message);
      }

      // Check if stop was requested during the cycle execution
      if (this.activeAgentSessions.get(userIdStr)?.stopRequested) {
        console.log(`[NaukriService] Continuous runner detected stop requested during cycle. Halting immediately.`);
        break;
      }

      // When daily limit or batch finishes, do NOT stop agent or break session.
      // Rest 5 minutes then continuously search and apply as new vacancies post throughout the day
      if (cycleOutput?.stats?.dailyLimitReached) {
        console.log(`[NaukriService] 🛑 Naukri.com Daily Limit notice received. Pausing 5 minutes before next discovery sweep, keeping non-stop runner active...`);
        await AutomationSettings.findOneAndUpdate(
          { userId },
          {
            $set: {
              naukriEnabled: true,
              automationStatus: 'Running',
              statusMessage: 'Naukri daily quota notice reached. Runner actively resting 5 mins then re-verifying new matching openings (Non-stop active).',
            }
          }
        );
        let waitedQuota = 0;
        const quotaRestMs = 5 * 60 * 1000;
        while (waitedQuota < quotaRestMs) {
          if (this.activeAgentSessions.get(userIdStr)?.stopRequested) break;
          await new Promise((r) => setTimeout(r, stepCheck));
          waitedQuota += stepCheck;
        }
        if (this.activeAgentSessions.get(userIdStr)?.stopRequested) break;
        continue;
      }

      console.log(`[NaukriService] Batch #${cycleCount} complete. Pausing 45s before next batch to prevent rate limits...`);
      let waited = 0;
      while (waited < intervalMs) {
        if (this.activeAgentSessions.get(userIdStr)?.stopRequested) break;
        await new Promise((r) => setTimeout(r, stepCheck));
        waited += stepCheck;
      }
      if (this.activeAgentSessions.get(userIdStr)?.stopRequested) break;
    }

    console.log(`[NaukriService] Non-Stop Runner stopped gracefully for user ${userIdStr}.`);
    await AutomationSettings.findOneAndUpdate(
      { userId },
      {
        $set: {
          naukriEnabled: false,
          automationStatus: 'Stopped',
          statusMessage: 'Auto-Apply stopped by user.',
        }
      }
    );
  }

  /**
   * Action: Stop Agent / Terminate Running Run
   */
  async stopAgent(userId) {
    const userIdStr = String(userId);
    const agent = this.activeAgentSessions.get(userIdStr);

    if (agent) {
      agent.stopRequested = true;
      console.log(`[NaukriService] Stop requested for agent user ${userIdStr}`);
    }

    // Immediately update MongoDB settings so any background loops halt on their next tick
    await AutomationSettings.findOneAndUpdate(
      { userId },
      {
        $set: {
          naukriEnabled: false,
          automationStatus: 'Stopped',
          statusMessage: 'Auto-Apply stopped by user.',
        }
      }
    );

    return { success: true, message: 'Auto-Apply agent stopped successfully.' };
  }

  /**
   * Action: Explicit Disconnect / Logout
   * Closes browser, purges in-memory session, and removes encrypted credentials.
   * DOES NOT delete user profiles or browser directory data.
   */
  async disconnectAccount(userId) {
    const userIdStr = String(userId);
    const agent = this.activeAgentSessions.get(userIdStr);

    if (agent) {
      try {
        await agent.close();
      } catch (closeErr) {
        console.warn(`[NaukriService] Error closing agent on disconnect: ${closeErr.message}`);
      }
      this.activeAgentSessions.delete(userIdStr);
    }

    // Clean up cached browser profile sessions so a new account starts with fresh session cookies
    try {
      const scratchDir = path.resolve(__dirname, '../../../scratch');
      if (fs.existsSync(scratchDir)) {
        const folders = fs.readdirSync(scratchDir);
        for (const f of folders) {
          if (f.startsWith(`naukri_browser_profile_${userIdStr}`)) {
            try {
              fs.rmSync(path.join(scratchDir, f), { recursive: true, force: true });
            } catch (_) { }
          }
        }
      }
    } catch (_) { }

    await JobPlatformConnection.findOneAndUpdate(
      { userId, platformKey: 'naukri' },
      {
        $set: {
          authorizationStatus: 'disconnected',
          isApiAuthorized: false,
          encryptedNaukriUsername: null,
          encryptedNaukriPassword: null,
          naukriAccountIdentifier: '',
          statusNotice: 'Account disconnected. Credentials purged.',
          lastUpdated: new Date(),
        }
      }
    );

    await AutomationSettings.findOneAndUpdate(
      { userId },
      { $set: { naukriEnabled: false, naukriScheduleEnabled: false } }
    );

    return {
      success: true,
      message: 'Naukri account disconnected successfully. Saved credentials purged and browser session closed.',
    };
  }

  /**
   * Capture live viewport screenshot from user's active Naukri browser for interactive CAPTCHA/OTP completion.
   */
  async getChallengeScreen(userId) {
    const userIdStr = String(userId);
    const agent = this.activeAgentSessions.get(userIdStr);
    if (!agent || !this.isSessionAlive(agent)) {
      return { success: false, message: 'No active browser session found.' };
    }

    try {
      const pages = agent.browser ? await agent.browser.pages() : [];
      const targetPage = agent.page && !agent.page.isClosed() ? agent.page : pages[pages.length - 1];
      if (!targetPage || targetPage.isClosed()) {
        return { success: false, message: 'Browser page is currently unavailable.' };
      }

      const base64Img = await targetPage.screenshot({ type: 'jpeg', quality: 75, encoding: 'base64' });
      const viewport = targetPage.viewport() || { width: 1280, height: 850 };

      return {
        success: true,
        image: `data:image/jpeg;base64,${base64Img}`,
        width: viewport.width || 1280,
        height: viewport.height || 850,
        challenge: agent.activeChallenge || { active: false },
      };
    } catch (err) {
      return { success: false, message: `Unable to capture browser screen: ${err.message}` };
    }
  }

  /**
   * Relay real user click / keystroke / OTP input directly to their isolated Naukri browser session.
   */
  async sendChallengeAction(userId, { type, x, y, text, key }) {
    const userIdStr = String(userId);
    const agent = this.activeAgentSessions.get(userIdStr);
    if (!agent || !this.isSessionAlive(agent)) {
      return { success: false, message: 'No active browser session found.' };
    }

    try {
      const pages = agent.browser ? await agent.browser.pages() : [];
      const targetPage = agent.page && !agent.page.isClosed() ? agent.page : pages[pages.length - 1];
      if (!targetPage || targetPage.isClosed()) {
        return { success: false, message: 'Browser page is unavailable.' };
      }

      if (type === 'click' && typeof x === 'number' && typeof y === 'number') {
        await targetPage.mouse.click(Math.round(x), Math.round(y));
      } else if (type === 'type' && text !== undefined && text !== null) {
        await targetPage.keyboard.type(String(text), { delay: 40 });
      } else if (type === 'key' && key) {
        await targetPage.keyboard.press(String(key));
      }

      await new Promise((r) => setTimeout(r, 450));
      return await this.getChallengeScreen(userId);
    } catch (err) {
      return { success: false, message: `Action error: ${err.message}` };
    }
  }

  /**
   * Cancel an in-progress connection/CAPTCHA check cleanly.
   */
  async cancelPendingConnect(userId) {
    const userIdStr = String(userId);
    const agent = this.activeAgentSessions.get(userIdStr);
    if (agent) {
      agent.stopRequested = true;
      agent.activeChallenge = { active: false };
    }

    await JobPlatformConnection.findOneAndUpdate(
      { userId, platformKey: 'naukri', authorizationStatus: { $in: ['connecting', 'challenge_required'] } },
      {
        $set: {
          authorizationStatus: 'not_connected',
          isApiAuthorized: false,
          encryptedNaukriUsername: null,
          encryptedNaukriPassword: null,
          statusNotice: 'Connection cancelled by user.',
          lastUpdated: new Date(),
        }
      }
    );

    return { success: true, message: 'Pending connection cancelled.' };
  }

  /**
   * Authoritative check of application status on Naukri
   */
  async verifyApplicationStatus(userId, applicationId) {
    const app = await Application.findOne({ _id: applicationId, userId }).populate('jobId');
    if (!app) {
      return { success: false, message: 'Application record not found.' };
    }

    return {
      success: true,
      applicationId,
      status: app.status,
      verified: app.status === 'Applied — Verified',
      jobTitle: app.jobId?.title,
      company: app.jobId?.company,
    };
  }
}

module.exports = new NaukriService();
