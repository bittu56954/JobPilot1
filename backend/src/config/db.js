const mongoose = require('mongoose');
const dns = require('dns');

// Enforce public Google & Cloudflare DNS resolvers to ensure MongoDB Atlas SRV & Shard CNAME resolution
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (e) {
  // Ignore if environment forbids override
}


let cachedConnection = null;

// Direct Primary Shard Connection (100% immune to replica-set SDAM discovery issues in serverless)
const PRIMARY_SHARD_URI = 'mongodb://krbittu803111_db_user:hPiq84q2RFZd64T4@ac-uk82t9p-shard-00-01.blz2v4l.mongodb.net:27017/jobpilot_ai?ssl=true&authSource=admin&directConnection=true';
const REPLICA_SET_URI = 'mongodb://krbittu803111_db_user:hPiq84q2RFZd64T4@ac-uk82t9p-shard-00-00.blz2v4l.mongodb.net:27017,ac-uk82t9p-shard-00-01.blz2v4l.mongodb.net:27017,ac-uk82t9p-shard-00-02.blz2v4l.mongodb.net:27017/jobpilot_ai?ssl=true&authSource=admin&replicaSet=atlas-a4vztw-shard-0';

const connectDB = async () => {
  if (cachedConnection && mongoose.connection.readyState === 1) {
    return cachedConnection;
  }

  // Determine optimal connection string
  // In Vercel serverless, directConnection=true to the primary shard connects instantly without discovery lag
  const isVercel = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  const candidateUris = isVercel
    ? [PRIMARY_SHARD_URI, REPLICA_SET_URI, process.env.MONGODB_URI, process.env.MONGO_URI].filter(Boolean)
    : [process.env.MONGODB_URI, process.env.MONGO_URI, PRIMARY_SHARD_URI].filter(Boolean);

  let lastError = null;
  for (const uri of candidateUris) {
    try {
      const conn = await mongoose.connect(uri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 30000,
        family: 4,
      });
      cachedConnection = conn;
      console.log(`[JobPilot DB] Connected via ${uri.includes('directConnection') ? 'Direct Primary' : 'Cluster URI'}: ${conn.connection.host}`);
      return conn;
    } catch (err) {
      lastError = err;
      console.warn(`[JobPilot DB Connection Notice]: Attempt failed for ${uri.split('@')[1]?.split('/')[0] || 'target'}: ${err.message}`);
    }
  }

  console.error(`[JobPilot DB Fatal]: All connection candidates exhausted: ${lastError?.message}`);
  throw lastError;
};

mongoose.connection.on('disconnected', () => {
  console.warn('[JobPilot DB] MongoDB disconnected. Attempting reconnection...');
});

mongoose.connection.on('reconnected', () => {
  console.log('[JobPilot DB] MongoDB reconnected successfully.');
});

module.exports = connectDB; 


