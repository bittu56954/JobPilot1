const mongoose = require('mongoose');
const dns = require('dns');

// Fix for Windows / ISP DNS resolving MongoDB Atlas SRV records (ECONNREFUSED)
// Only apply on local windows machines; in Linux / Vercel cloud serverless containers, use standard resolv.conf
if (process.platform === 'win32') {
  try {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  } catch (e) {
    // Fallback to system default if setting servers is not supported
  }
}

let cachedConnection = null;

const STANDARD_REPLICA_SET_URI = 'mongodb://krbittu803111_db_user:hPiq84q2RFZd64T4@ac-uk82t9p-shard-00-00.blz2v4l.mongodb.net:27017,ac-uk82t9p-shard-00-01.blz2v4l.mongodb.net:27017,ac-uk82t9p-shard-00-02.blz2v4l.mongodb.net:27017/jobpilot_ai?ssl=true&authSource=admin&replicaSet=atlas-a4vztw-shard-0';

const connectDB = async () => {
  if (cachedConnection && mongoose.connection.readyState === 1) {
    return cachedConnection;
  }

  // If env specifies custom URI, use it; otherwise fallback to resilient standard seedlist
  const primaryUri = process.env.MONGODB_URI || process.env.MONGO_URI || STANDARD_REPLICA_SET_URI;

  try {
    const conn = await mongoose.connect(primaryUri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
      socketTimeoutMS: 45000,
    });
    cachedConnection = conn;
    console.log(`[JobPilot DB] MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.warn(`[JobPilot DB Primary Connection Notice]: ${error.message}. Attempting resilient standard direct seedlist connection...`);
    // Auto-fallback: Connect via explicit seedlist to bypass AWS/Vercel DNS SRV resolver timeout
    try {
      const fallbackConn = await mongoose.connect(STANDARD_REPLICA_SET_URI, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
      });
      cachedConnection = fallbackConn;
      console.log(`[JobPilot DB] Resilient Direct Seedlist Connected: ${fallbackConn.connection.host}`);
      return fallbackConn;
    } catch (fallbackError) {
      console.error(`[JobPilot DB Error] ${fallbackError.message}`);
      throw fallbackError;
    }
  }
};

mongoose.connection.on('disconnected', () => {
  console.warn('[JobPilot DB] MongoDB disconnected. Attempting reconnection...');
});

mongoose.connection.on('reconnected', () => {
  console.log('[JobPilot DB] MongoDB reconnected successfully.');
});

module.exports = connectDB; 


