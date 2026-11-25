/**
 * Standalone worker process harness for simulating actual OS process crash and recovery
 */

const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../.env') });

const BackgroundJob = require('../src/models/BackgroundJob');

const args = process.argv.slice(2);
const workerName = args.find(a => a.startsWith('--workerName='))?.split('=')[1] || `Worker-${process.pid}`;
const userId = args.find(a => a.startsWith('--userId='))?.split('=')[1] || null;
const jobId = args.find(a => a.startsWith('--jobId='))?.split('=')[1] || null;
const mode = args.find(a => a.startsWith('--mode='))?.split('=')[1] || 'normal';

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log(`[${workerName}] Connected to MongoDB (PID: ${process.pid}). Mode: ${mode}`);

  if (mode === 'recovery') {
    console.log(`[${workerName}] Running recoverStaleJobs on startup...`);
    const staleJobs = await BackgroundJob.find({
      userId,
      status: 'running',
    });

    console.log(`[${workerName}] Found ${staleJobs.length} stale running jobs to recover.`);
    for (const job of staleJobs) {
      if (job.retryCount < job.maxRetries) {
        job.status = 'queued';
        job.lockedAt = null;
        job.lockedBy = null;
        job.retryCount += 1;
      } else {
        job.status = 'failed';
        job.lastError = 'Job was interrupted by unexpected server restart';
        job.completedAt = new Date();
      }
      await job.save();
      console.log(`[${workerName}] Successfully recovered task ${job._id} to status: ${job.status}, retries: ${job.retryCount}`);
    }
    console.log(`[${workerName}] Recovery complete.`);
    process.exit(0);
  }

  // Normal worker loop: claim jobs
  console.log(`[${workerName}] Claiming task: ${jobId} for userId: ${userId}...`);

  const task = await BackgroundJob.findOneAndUpdate(
    {
      _id: jobId,
    },
    {
      $set: {
        status: 'running',
        lockedAt: new Date(),
        lockedBy: workerName,
        startedAt: new Date()
      }
    },
    { returnDocument: 'after' }
  );

  if (task) {
    console.log(`[${workerName}] Successfully claimed task ${task._id}. Status set to 'running'. Holding in-flight processing...`);
    // Custom simulated worker loop that does not execute actual ATS submission for test jobs
    setInterval(() => {
      console.log(`[${workerName}] In-flight heartbeat on task ${task._id}...`);
    }, 1000);
  } else {
    console.log(`[${workerName}] Could not claim task ${jobId}.`);
  }
}

main().catch(err => {
  console.error(`[${workerName}] Error:`, err);
  process.exit(1);
});
