const mongoose = require('mongoose');
const dns = require('dns');

// Fix for Windows / ISP DNS resolving MongoDB Atlas SRV records (ECONNREFUSED)
// Only set custom DNS outside serverless environments to prevent overriding cloud provider resolvers
if (!process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
  try {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  } catch (e) {
    // Fallback to system default if setting servers is not supported
  }
}

let cachedPromise = null;

const connectDB = async () => {
  // If connection is already open (readyState === 1), reuse it
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  // If a connection attempt is currently in-flight, await the same promise
  if (cachedPromise) {
    return cachedPromise;
  }

  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/jobpilot_ai';

  cachedPromise = mongoose.connect(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    connectTimeoutMS: 10000,
    bufferCommands: true, // Allow Mongoose to buffer initial queries during connection
  }).then((conn) => {
    console.log(`[JobPilot DB] MongoDB Connected: ${conn.connection.host}`);
    return conn;
  }).catch((err) => {
    cachedPromise = null;
    console.error(`[JobPilot DB Error] ${err.message}`);
    throw err;
  });

  return cachedPromise;
};

mongoose.connection.on('disconnected', () => {
  console.warn('[JobPilot DB] MongoDB disconnected. Attempting reconnection...');
});

mongoose.connection.on('reconnected', () => {
  console.log('[JobPilot DB] MongoDB reconnected successfully.');
});

module.exports = connectDB; 


