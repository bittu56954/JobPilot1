const mongoose = require('mongoose');
const dns = require('dns');

// Only set custom DNS on local machines if necessary, NEVER on Vercel / AWS Lambda
// Lambda security groups and internal networking block custom external UDP port 53 DNS servers!
if (!process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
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

const DEFAULT_URI = 'mongodb://krbittu803111_db_user:hPiq84q2RFZd64T4@ac-uk82t9p-shard-00-00.blz2v4l.mongodb.net:27017,ac-uk82t9p-shard-00-01.blz2v4l.mongodb.net:27017,ac-uk82t9p-shard-00-02.blz2v4l.mongodb.net:27017/jobpilot_ai?ssl=true&replicaSet=atlas-a4vztw-shard-0&authSource=admin&retryWrites=true&w=majority';

const connectDB = async () => {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  const uri = process.env.MONGODB_URI || process.env.MONGO_URI || DEFAULT_URI;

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
    cached.promise = mongoose.connect(uri, opts).then((m) => {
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
 


