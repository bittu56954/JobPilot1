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

let cachedConnection = global.mongooseConnection || null;

const connectDB = async () => {
  // If connection is already open, reuse it (Serverless Connection Pooling)
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (cachedConnection) {
    return cachedConnection;
  }

  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/jobpilot_ai', {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
      socketTimeoutMS: 30000,
      connectTimeoutMS: 10000,
      bufferCommands: false, // Prevents queries buffering indefinitely and timing out
    });
    cachedConnection = conn;
    global.mongooseConnection = conn;
    console.log(`[JobPilot DB] MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`[JobPilot DB Error] ${error.message}`);
    throw error;
  }
};

mongoose.connection.on('disconnected', () => {
  console.warn('[JobPilot DB] MongoDB disconnected. Attempting reconnection...');
});

mongoose.connection.on('reconnected', () => {
  console.log('[JobPilot DB] MongoDB reconnected successfully.');
});

module.exports = connectDB; 


