const mongoose = require('mongoose');
const dns = require('dns');

// If custom DNS fails or local ISP blocks direct UDP 53 to 8.8.8.8, fallback safely
if (!process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME && process.env.USE_CUSTOM_DNS === 'true') {
  try {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  } catch (e) {
    // ignore
  }
}

let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

// Direct standard Replica Set URI fallback bypassing SRV lookup issues
const DIRECT_REPLICA_SET_URI = 'mongodb://krbittu803111_db_user:hPiq84q2RFZd64T4@ac-uk82t9p-shard-00-00.blz2v4l.mongodb.net:27017,ac-uk82t9p-shard-00-01.blz2v4l.mongodb.net:27017,ac-uk82t9p-shard-00-02.blz2v4l.mongodb.net:27017/jobpilot_ai?ssl=true&replicaSet=atlas-a4vztw-shard-0&authSource=admin&retryWrites=true&w=majority';

const connectDB = async () => {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  let uri = process.env.MONGODB_URI || process.env.MONGO_URI || DIRECT_REPLICA_SET_URI;

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 15000,
      socketTimeoutMS: 45000,
      connectTimeoutMS: 15000,
      autoSelectFamily: false,
      tls: true,
      tlsAllowInvalidCertificates: true
    };

    console.log('[JobPilot DB] Connecting to MongoDB Atlas...');
    const tryConnect = async (targetUri) => {
      return mongoose.connect(targetUri, opts);
    };

    cached.promise = tryConnect(uri)
      .catch((err) => {
        if (
          (err.message && (err.message.includes('querySrv') || err.message.includes('ECONNREFUSED') || err.message.includes('ETIMEOUT'))) ||
          err.code === 'ETIMEOUT' ||
          err.code === 'ECONNREFUSED'
        ) {
          console.warn('[JobPilot DB] SRV resolution failed (' + err.message + '). Retrying with Direct Replica Set connection...');
          return tryConnect(DIRECT_REPLICA_SET_URI);
        }
        throw err;
      })
      .then((m) => {
        console.log(`[JobPilot DB] Successfully connected: ${m.connection.host}`);
        return m;
      }).catch((err) => {
        console.error('[JobPilot DB Error]: Connection failed:', err.message);
        cached.promise = null;
        throw err;
      });
  }

  try {
    cached.conn = await cached.promise;
    return cached.conn;
  } catch (e) {
    cached.promise = null;
    throw e;
  }
};

module.exports = connectDB;
 


