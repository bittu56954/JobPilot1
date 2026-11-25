const mongoose = require('mongoose');
const dns = require('dns');

// Fix for DNS resolving MongoDB Atlas SRV records (ECONNREFUSED)
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (e) {
  // Fallback to system default if setting servers is not supported
}

const STANDARD_FALLBACK_URI = 'mongodb://krbittu803111_db_user:hPiq84q2RFZd64T4@ac-uk82t9p-shard-00-00.blz2v4l.mongodb.net:27017,ac-uk82t9p-shard-00-01.blz2v4l.mongodb.net:27017,ac-uk82t9p-shard-00-02.blz2v4l.mongodb.net:27017/jobpilot_ai?ssl=true&replicaSet=atlas-a4vztw-shard-0&authSource=admin&retryWrites=true&w=majority';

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

  // Use standard replica-set URI on serverless cloud (Vercel) to avoid AWS Lambda DNS SRV lookup timeouts
  let uri = process.env.MONGODB_URI;
  if (!uri || (process.env.VERCEL && uri.startsWith('mongodb+srv://'))) {
    uri = STANDARD_FALLBACK_URI;
  }

  const isServerless = !!process.env.VERCEL;
  const connectOptions = {
    maxPoolSize: isServerless ? 2 : 10,
    serverSelectionTimeoutMS: 15000,
    socketTimeoutMS: 45000,
    connectTimeoutMS: 15000,
    tls: true,
    bufferCommands: true,
  };

  cachedPromise = mongoose.connect(uri, connectOptions).then((conn) => {
    console.log(`[JobPilot DB] MongoDB Connected: ${conn.connection.host}`);
    return conn;
  }).catch((err) => {
    cachedPromise = null;
    console.error(`[JobPilot DB Error on URI: ${uri.substring(0, 25)}...]`, err.message);
    throw new Error(`DB Connect Failed (${err.message}) using [${uri.startsWith('mongodb+srv') ? 'SRV' : 'DirectReplicaSet'}]`);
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


