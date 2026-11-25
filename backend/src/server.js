const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config();
const { validateEnv } = require('./config/envValidator');

// Validate critical environment variables and security parameters before booting
validateEnv();

const app = require('./app');
const connectDB = require('./config/db');
const { seedVerifiedJobs } = require('./services/jobs/jobDiscoveryService');

const PORT = process.env.PORT || 5000;

// Connect to MongoDB & Seed verified initial jobs
let autoApplyQueue = null;
let backgroundScheduler = null;

connectDB().then(async () => {
  await seedVerifiedJobs();
  autoApplyQueue = require('./workers/autoApplyQueue');
  // Recover interrupted jobs and start worker polling loop
  await autoApplyQueue.startWorker(3000);
  // Start daily recurring background scheduler
  backgroundScheduler = require('./workers/backgroundScheduler');
  backgroundScheduler.start();
});

const server = app.listen(PORT, () => {
  console.log(`[JobPilot AI] Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});

// Graceful Shutdown & Error Handling
const gracefulShutdown = (signal) => {
  console.log(`[JobPilot AI] Received ${signal}. Starting graceful shutdown...`);
  
  // Stop background scheduler & workers
  if (backgroundScheduler && typeof backgroundScheduler.stop === 'function') {
    backgroundScheduler.stop();
  }
  if (autoApplyQueue && typeof autoApplyQueue.stopWorker === 'function') {
    autoApplyQueue.stopWorker();
  }

  // Close HTTP server and DB connections
  server.close(async () => {
    console.log('[JobPilot AI] HTTP server closed.');
    try {
      const mongoose = require('mongoose');
      if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close(false);
        console.log('[JobPilot DB] MongoDB connection closed cleanly.');
      }
    } catch (e) {
      console.error('[JobPilot DB] Error closing MongoDB connection:', e.message);
    }
    process.exit(0);
  });

  // Force shutdown if cleanup takes longer than 10 seconds
  setTimeout(() => {
    console.error('[JobPilot AI] Forced shutdown after timeout.');
    process.exit(1);
  }, 10000).unref();
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('unhandledRejection', (err) => {
  console.error(`Unhandled Rejection Error: ${err.message || err}`);
  if (err.stack) console.error(err.stack);
});

process.on('uncaughtException', (err) => {
  console.error(`Uncaught Exception Error: ${err.message || err}`);
  if (err.stack) console.error(err.stack);
  gracefulShutdown('uncaughtException');
});
