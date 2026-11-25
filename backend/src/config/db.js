const mongoose = require('mongoose');
const dns = require('dns');

// Enforce public Google & Cloudflare DNS resolvers to ensure MongoDB Atlas SRV & Shard CNAME resolution
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (e) {
  // Ignore if environment forbids override
}


let cachedConnection = null;

// Direct 3-node MongoDB Atlas replica set seedlist
// Bypasses DNS SRV timeouts on AWS / Vercel serverless containers
const DIRECT_REPLICA_SET_URI = 'mongodb://krbittu803111_db_user:hPiq84q2RFZd64T4@ac-uk82t9p-shard-00-00.blz2v4l.mongodb.net:27017,ac-uk82t9p-shard-00-01.blz2v4l.mongodb.net:27017,ac-uk82t9p-shard-00-02.blz2v4l.mongodb.net:27017/jobpilot_ai?ssl=true&authSource=admin&replicaSet=atlas-a4vztw-shard-0';

const connectDB = async () => {
  if (cachedConnection && mongoose.connection.readyState === 1) {
    return cachedConnection;
  }

  // Always use standard direct replica set URI in production / Vercel to guarantee immediate connection
  const envUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  const targetUri = (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME)
    ? DIRECT_REPLICA_SET_URI
    : (envUri || DIRECT_REPLICA_SET_URI);

  try {
    const conn = await mongoose.connect(targetUri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });
    cachedConnection = conn;
    console.log(`[JobPilot DB] Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.warn(`[JobPilot DB Connection Notice]: ${error.message}. Retrying with direct seedlist...`);
    try {
      const fallbackConn = await mongoose.connect(DIRECT_REPLICA_SET_URI, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
      });
      cachedConnection = fallbackConn;
      console.log(`[JobPilot DB] Direct Seedlist Connected: ${fallbackConn.connection.host}`);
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


