/**
 * JobPilot AI - Safe Chrome Profile Lockfile Management Utility
 * 
 * Protects per-user Chromium/Chrome profiles from startup failures caused by stale
 * crash lockfiles (DevToolsActivePort, SingletonLock, lockfile, .agent.lock).
 * 
 * Safety Rules:
 * 1. Never removes locks belonging to active workers or running sessions.
 * 2. Checks associated process status and network listening state before removal.
 * 3. Preserves per-user profile directory isolation.
 * 4. Logs auditable diagnostic notices upon stale lock cleanup.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

/**
 * Check if a process ID is currently running on the host system.
 */
function isPidAlive(pid) {
  if (!pid || isNaN(pid) || pid <= 0) return false;
  if (pid === process.pid) return true;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM';
  }
}

/**
 * Check if a TCP port is currently actively listening on the host.
 */
function isPortInUse(port) {
  if (!port || isNaN(port) || port <= 0) return false;
  try {
    const netstatOutput = execSync('netstat -ano', { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'], timeout: 3000 });
    const regex = new RegExp(`:${port}\\s+`, 'i');
    return regex.test(netstatOutput);
  } catch (_) {
    // In restricted sandbox where netstat may fail, return false
    return false;
  }
}

/**
 * Clean stale profile lockfiles safely before launching browser.
 * Inspects:
 * 1. .agent.lock (Worker instance metadata: pid, instanceId)
 * 2. DevToolsActivePort (Chromium debug port file: port, ws path)
 * 3. SingletonLock / SingletonSocket / SingletonCookie (Linux/Mac)
 * 4. lockfile (Chromium lock)
 * 
 * @param {string} profileDir - Absolute or relative path to userDataDir
 * @param {object} options - Optional controls (e.g. current instanceId)
 * @returns {object} { cleaned: boolean, cleanedFiles: string[], activeDetected: boolean, activeDetails: object }
 */
function safeProfileLockCleanup(profileDir, options = {}) {
  const result = {
    cleaned: false,
    cleanedFiles: [],
    activeDetected: false,
    activeDetails: null,
  };

  if (!profileDir || !fs.existsSync(profileDir)) {
    return result;
  }

  // 1. Inspect .agent.lock
  const agentLockPath = path.join(profileDir, '.agent.lock');
  if (fs.existsSync(agentLockPath)) {
    try {
      const lockRaw = fs.readFileSync(agentLockPath, 'utf8').trim();
      const lockData = JSON.parse(lockRaw);
      const lockPid = parseInt(lockData.pid, 10);

      if (isPidAlive(lockPid)) {
        // If it's a DIFFERENT running process or instance, respect the lock!
        if (lockPid !== process.pid || (options.instanceId && lockData.instanceId !== options.instanceId)) {
          result.activeDetected = true;
          result.activeDetails = {
            type: 'agent_worker',
            pid: lockPid,
            startTime: lockData.startTime,
            instanceId: lockData.instanceId,
          };
          return result; // DO NOT CLEAN ACTIVE SESSIONS
        }
      } else {
        // Process is dead -> Safe to clean stale .agent.lock
        try {
          fs.unlinkSync(agentLockPath);
          result.cleaned = true;
          result.cleanedFiles.push('.agent.lock');
          console.log(`[ProfileLockManager] Notice: Cleaned stale agent lock file from dead PID ${lockPid} in "${path.basename(profileDir)}"`);
        } catch (_) { }
      }
    } catch (_) {
      // Unparseable corrupted lock file from dead process
      try {
        fs.unlinkSync(agentLockPath);
        result.cleaned = true;
        result.cleanedFiles.push('.agent.lock');
      } catch (_) { }
    }
  }

  // 2. Inspect DevToolsActivePort
  const devToolsPortPath = path.join(profileDir, 'DevToolsActivePort');
  if (fs.existsSync(devToolsPortPath)) {
    try {
      const content = fs.readFileSync(devToolsPortPath, 'utf8').trim();
      const lines = content.split('\n');
      const port = parseInt(lines[0].trim(), 10);

      if (isPortInUse(port)) {
        // Port is active and listening! Another worker or browser session is running.
        result.activeDetected = true;
        result.activeDetails = {
          type: 'devtools_active_port',
          port,
          wsPath: lines[1] ? lines[1].trim() : '',
        };
        return result; // DO NOT TOUCH ACTIVE WORKER
      } else {
        // Port is NOT in use and no active agent holds the profile -> stale crash remnant
        try {
          fs.unlinkSync(devToolsPortPath);
          result.cleaned = true;
          result.cleanedFiles.push('DevToolsActivePort');
          console.log(`[ProfileLockManager] Notice: Cleaned stale DevToolsActivePort (port ${port || 'N/A'}) in "${path.basename(profileDir)}"`);
        } catch (unlinkErr) {
          console.warn(`[ProfileLockManager] Warning: Could not remove DevToolsActivePort: ${unlinkErr.message}`);
        }
      }
    } catch (_) { }
  }

  // 3. Inspect Linux/Mac Singleton locks & Chromium lockfile
  // Only remove when no active worker session is detected
  if (!result.activeDetected) {
    const otherLockFiles = ['SingletonLock', 'SingletonSocket', 'SingletonCookie', 'lockfile'];
    for (const f of otherLockFiles) {
      const fPath = path.join(profileDir, f);
      if (fs.existsSync(fPath)) {
        try {
          fs.unlinkSync(fPath);
          result.cleaned = true;
          result.cleanedFiles.push(f);
          console.log(`[ProfileLockManager] Notice: Cleaned stale lock file "${f}" in "${path.basename(profileDir)}"`);
        } catch (unlinkErr) {
          // If EBUSY/EPERM, a live process is actively holding the lockfile
          if (unlinkErr.code === 'EBUSY' || unlinkErr.code === 'EPERM') {
            result.activeDetected = true;
            result.activeDetails = {
              type: 'os_file_lock',
              file: f,
              error: unlinkErr.message,
            };
          }
        }
      }
    }
  }

  return result;
}

/**
 * Check if a Chrome profile directory is locked by the OS or a running process.
 * Attempts to acquire a test write handle on Chromium's "lockfile".
 */
function isProfileLockedByOS(profileDir) {
  if (!profileDir || !fs.existsSync(profileDir)) return false;
  const lockfilePath = path.join(profileDir, 'lockfile');
  if (fs.existsSync(lockfilePath)) {
    try {
      const fd = fs.openSync(lockfilePath, 'r+');
      fs.closeSync(fd);
    } catch (e) {
      if (e.code === 'EBUSY' || e.code === 'EPERM') return true;
    }
  }
  return false;
}

/**
 * Resolves an active, unlocked user profile directory.
 * If the primary directory is locked by a detached background zombie process,
 * safely finds an available numbered sibling (e.g. _1, _2) without crashing.
 */
function resolveUsableProfileDir(baseProfileDir) {
  if (!isProfileLockedByOS(baseProfileDir)) {
    return baseProfileDir;
  }
  console.warn(`[ProfileLockManager] Base profile "${baseProfileDir}" is locked by an OS handle. Finding available profile instance...`);
  let index = 1;
  while (index < 50) {
    const candidate = `${baseProfileDir}_${index}`;
    if (!isProfileLockedByOS(candidate)) {
      return candidate;
    }
    index++;
  }
  return `${baseProfileDir}_${Date.now()}`;
}

module.exports = {
  isPidAlive,
  isPortInUse,
  safeProfileLockCleanup,
  isProfileLockedByOS,
  resolveUsableProfileDir,
};

