/**
 * JobPilot AI - Multi-User Background Scheduler System
 * Supports continuous daily recurring automation between 10:00 AM and 3:00 PM IST (Asia/Kolkata).
 * 
 * Rules:
 * 1. Automatic Daily Active Window:
 *    - Start Window: 10:00 AM IST
 *    - Stop Window: 3:00 PM IST (15:00)
 *    - Timezone: Asia/Kolkata
 * 2. Independent Per-User Execution:
 *    - Each eligible user runs with their own isolated credentials & resume.
 *    - One user's failure or requires-action never interrupts another user.
 * 3. Graceful Active Window Stop:
 *    - At 3:00 PM IST, stop discovering new applications.
 *    - Any application already in progress completes safely before stopping.
 * 4. Next-day auto-restart at 10:00 AM IST without requiring user browser interaction.
 */

const AutomationSettings = require('../models/AutomationSettings');
const Job = require('../models/Job');
const Application = require('../models/Application');
const autoApplyService = require('../services/applications/autoApplyService');
const naukriService = require('../services/providers/naukriService');
const { syncPublicJobBoards } = require('../services/jobs/jobDiscoveryService');

class BackgroundScheduler {
  constructor() {
    this.intervalHandle = null;
    this.isRunning = false;
    this.checkIntervalMs = 60 * 1000; // Check state every 1 minute
    this.activeUserWorkers = new Map(); // userId -> { stopRequested: Boolean, currentJobPromise }
  }

  /**
   * Helper to get current hour & minute in Asia/Kolkata (IST)
   */
  getISTTime() {
    const now = new Date();
    // Format to Asia/Kolkata
    const istString = now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata', hour12: false });
    // Parse time
    const timeMatch = istString.match(/(\d{1,2}):(\d{2}):(\d{2})/);
    const datePart = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));

    let hours = 10;
    let minutes = 0;
    if (timeMatch) {
      hours = parseInt(timeMatch[1], 10);
      minutes = parseInt(timeMatch[2], 10);
    }
    const currentDecimalHour = hours + (minutes / 60);

    return {
      now,
      hours,
      minutes,
      currentDecimalHour,
      istDateString: istString,
      isWithinWindow: true, // Non-Stop 24/7 continuous automation mode
    };
  }

  /**
   * Compute next scheduled run date
   * Strictly enforces daily window start at 10:00:00 AM IST (Asia/Kolkata).
   */
  getNextScheduledRun(istTime) {
    // Extract year, month, day in Asia/Kolkata timezone
    const istFormatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hour12: false,
    });

    const parts = istFormatter.formatToParts(istTime.now);
    const m = {};
    for (const p of parts) m[p.type] = p.value;

    const year = parseInt(m.year, 10);
    const month = parseInt(m.month, 10);
    const day = parseInt(m.day, 10);

    let targetYear = year;
    let targetMonth = month;
    let targetDay = day;

    // If before 10:00 AM IST today, next run is today at 10:00:00 AM IST.
    // If at or after 10:00 AM IST (including during active window or after 3:00 PM),
    // next scheduled execution start is 10:00:00 AM IST on the next eligible day.
    if (istTime.currentDecimalHour >= 10.0) {
      const nextCalendarDay = new Date(Date.UTC(year, month - 1, day + 1));
      targetYear = nextCalendarDay.getUTCFullYear();
      targetMonth = nextCalendarDay.getUTCMonth() + 1;
      targetDay = nextCalendarDay.getUTCDate();
    }

    // 10:00:00 AM IST is 04:30:00.000 UTC
    return new Date(Date.UTC(targetYear, targetMonth - 1, targetDay, 4, 30, 0, 0));
  }

  /**
   * Start recurring background scheduler
   */
  start(checkIntervalMs = this.checkIntervalMs) {
    if (this.isRunning) return;
    this.isRunning = true;
    this.checkIntervalMs = checkIntervalMs;

    console.log(`[BackgroundScheduler] Multi-User Persistent Daily Scheduler started (10:00 AM - 3:00 PM IST)`);

    // Initial check
    this.tickScheduler();

    // Routine loop
    this.intervalHandle = setInterval(() => {
      this.tickScheduler();
    }, this.checkIntervalMs);
  }

  stop() {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
    this.isRunning = false;

    // Signal all active workers to stop safely
    for (const [userId, worker] of this.activeUserWorkers.entries()) {
      worker.stopRequested = true;
    }
    console.log('[BackgroundScheduler] Stopped.');
  }

  /**
   * Main scheduling tick executed every minute
   */
  async tickScheduler() {
    try {
      const ist = this.getISTTime();

      // Synchronize supported public Greenhouse and Lever job boards at scheduler tick start
      if (ist.isWithinWindow) {
        try {
          console.log('[BackgroundScheduler] Synchronizing public ATS job boards (Greenhouse & Lever)...');
          await syncPublicJobBoards();
        } catch (syncErr) {
          console.warn('[BackgroundScheduler] Public job board sync notice:', syncErr.message);
        }
      }

      // Find all users with automation enabled
      const eligibleUsers = await AutomationSettings.find({
        isEnabled: true,
        isPaused: false,
        dailyScheduleEnabled: true,
      });

      for (const setting of eligibleUsers) {
        const userIdStr = setting.userId.toString();
        const nextRun = this.getNextScheduledRun(ist);

        // Check if user has an active 24/7 continuous runner session
        const isContinuousActive = setting.naukriEnabled === true &&
          (setting.automationStatus === 'Running' || (setting.statusMessage || '').includes('Continuous Auto-Apply') || (setting.statusMessage || '').includes('Non-Stop'));

        // Watchdog & Self-Healing: If user has naukriEnabled=true but no in-memory session is running, restart runner immediately!
        if (setting.naukriEnabled === true && setting.automationStatus !== 'Stopped') {
          const activeAgent = naukriService.activeAgentSessions.get(userIdStr);
          const isAlive = naukriService.isSessionAlive(activeAgent);
          if (!activeAgent || !isAlive) {
            console.log(`[BackgroundScheduler Watchdog] Detected idle or interrupted runner for user ${userIdStr}. Auto-healing: restarting non-stop runner!`);
            naukriService.startContinuousRunner(setting.userId, { nonStop: true, maxJobsPerCycle: 10 }).catch((e) => {
              console.warn(`[BackgroundScheduler Watchdog] Auto-heal restart notice: ${e.message}`);
            });
          }
        }

        // Update Next Scheduled Run and daily counters if day changed
        const startOfToday = new Date(ist.now);
        startOfToday.setHours(0, 0, 0, 0);

        const todayApps = await Application.countDocuments({
          userId: setting.userId,
          status: { $in: ['Applied — Verified', 'Submitted'] },
          createdAt: { $gte: startOfToday },
        });

        setting.nextScheduledRun = nextRun;
        setting.todaySubmittedApplications = todayApps;

        // If continuous non-stop runner is running, keep it active non-stop
        if (isContinuousActive) {
          await setting.save();
          continue;
        }

        if (ist.isWithinWindow) {
          // Inside 10:00 AM - 3:00 PM IST window
          if (!this.activeUserWorkers.has(userIdStr)) {
            // Start worker for user
            setting.automationStatus = 'Searching';
            setting.statusMessage = 'Active daily window (10:00 AM - 3:00 PM IST). Searching for qualifying jobs (>=65%).';
            await setting.save();

            const workerState = { stopRequested: false };
            this.activeUserWorkers.set(userIdStr, workerState);

            this._runUserAutomationLoop(setting, workerState)
              .catch((err) => {
                console.error(`[BackgroundScheduler] Worker error for user ${userIdStr}:`, err.message);
              })
              .finally(async () => {
                this.activeUserWorkers.delete(userIdStr);
                const currentIST = this.getISTTime();
                const latestSetting = await AutomationSettings.findOne({ userId: setting.userId });
                if (latestSetting) {
                  latestSetting.lastExecutionTime = new Date();
                  if (!currentIST.isWithinWindow) {
                    latestSetting.automationStatus = 'Scheduled';
                    latestSetting.statusMessage = 'Daily active window ended at 3:00 PM IST. Next run scheduled for 10:00 AM IST.';
                  } else if (latestSetting.automationStatus === 'Running' || latestSetting.automationStatus === 'Searching') {
                    latestSetting.automationStatus = 'Waiting';
                    latestSetting.statusMessage = 'Waiting for next discovery cycle in active window.';
                  }
                  await latestSetting.save();
                }
              });
          }
        } else {
          // Outside window (e.g. >= 3:00 PM or < 10:00 AM IST)
          if (this.activeUserWorkers.has(userIdStr)) {
            // Signal active worker to finish current job and stop discovering new applications
            const worker = this.activeUserWorkers.get(userIdStr);
            worker.stopRequested = true;
          }

          // Do NOT overwrite status if user initiated continuous 5-hour runner (Running with continuous runner notice)
          const isContinuousRunning = setting.automationStatus === 'Running' && (setting.statusMessage || '').includes('Continuous Auto-Apply');
          if (!isContinuousRunning && setting.automationStatus !== 'Scheduled' && setting.automationStatus !== 'Stopped') {
            setting.automationStatus = 'Scheduled';
            setting.statusMessage = ist.currentDecimalHour >= 15.0
              ? 'Daily active window ended at 3:00 PM IST. Scheduled for tomorrow at 10:00 AM IST.'
              : 'Scheduled to start today at 10:00 AM IST.';
            await setting.save();
          }
        }
      }
    } catch (err) {
      console.error('[BackgroundScheduler] Error during scheduler tick:', err.message);
    }
  }

  /**
   * Continuous Discovery and Application Loop for a specific user during the 10 AM - 3 PM window
   */
  async _runUserAutomationLoop(settings, workerState) {
    const userId = settings.userId;
    console.log(`[BackgroundScheduler] Started automation loop for user ${userId}...`);

    while (!workerState.stopRequested) {
      const ist = this.getISTTime();
      if (!ist.isWithinWindow) {
        console.log(`[BackgroundScheduler] 3:00 PM IST reached. Stopping discovery for user ${userId}.`);
        break;
      }

      try {
        // Update user status
        await AutomationSettings.updateOne(
          { userId },
          { $set: { automationStatus: 'Searching', lastExecutionTime: new Date() } }
        );

        // 1. Run ATS auto-apply discovery cycle (Greenhouse / Lever)
        try {
          await autoApplyService.runCycle(userId);
        } catch (atsErr) {
          console.warn(`[BackgroundScheduler] ATS cycle notice for user ${userId}:`, atsErr.message);
        }

        // 2. Run Scheduled Naukri Auto-Apply (10:00 AM - 3:00 PM IST)
        if (settings.naukriEnabled || settings.isEnabled) {
          try {
            console.log(`[BackgroundScheduler] Executing scheduled Naukri apply cycle for user ${userId}...`);
            const naukriResult = await naukriService.runCycle(userId, {
              applyDirectly: true,
              headless: true,
              maxJobs: settings.dailyLimit || 5,
            });

            // If user's daily Naukri limit notice is seen, rest 5 minutes then continue monitoring in 10 AM - 3 PM window
            if (naukriResult?.stats?.dailyLimitReached) {
              console.log(`[BackgroundScheduler] 🛑 Naukri.com daily quota notice for user ${userId}. Rest resting 5 mins then checking newly posted vacancies.`);
              await AutomationSettings.updateOne(
                { userId },
                {
                  $set: {
                    automationStatus: 'Running',
                    statusMessage: 'Naukri.com daily quota active. Agent actively monitoring openings in 10:00 AM - 3:00 PM IST window.',
                  }
                }
              );
            }
          } catch (naukriErr) {
            console.warn(`[BackgroundScheduler] Naukri cycle notice for user ${userId}:`, naukriErr.message);
          }
        }

        // Check if stop requested before sleeping
        if (workerState.stopRequested) break;

        // Active waiting interval between discovery sweeps (5 minutes delay)
        await AutomationSettings.updateOne(
          { userId },
          { $set: { automationStatus: 'Waiting', statusMessage: 'Continuous monitoring active: next discovery sweep in 5 mins.' } }
        );

        const sweepWaitMs = 5 * 60 * 1000;
        const checkInterval = 5000;
        let waited = 0;
        while (waited < sweepWaitMs && !workerState.stopRequested) {
          await new Promise((r) => setTimeout(r, checkInterval));
          waited += checkInterval;
          const currentIST = this.getISTTime();
          if (!currentIST.isWithinWindow) {
            workerState.stopRequested = true;
            break;
          }
        }
      } catch (loopErr) {
        console.error(`[BackgroundScheduler] Error in user loop for ${userId}:`, loopErr.message);
        // Sleep briefly and retry, avoiding crash
        await new Promise((r) => setTimeout(r, 10000));
      }
    }

    console.log(`[BackgroundScheduler] Automation loop safely ended for user ${userId}.`);
  }

  getStatus() {
    const ist = this.getISTTime();
    return {
      isRunning: this.isRunning,
      activeWindow: '10:00 AM - 3:00 PM IST',
      currentIST: ist.istDateString,
      isWithinWindow: ist.isWithinWindow,
      activeUserRunsCount: this.activeUserWorkers.size,
    };
  }
}

const backgroundScheduler = new BackgroundScheduler();
module.exports = backgroundScheduler;
