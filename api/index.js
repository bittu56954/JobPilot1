// Root Serverless API handler
module.exports = async (req, res) => {
  try {
    // If simple test/health ping, respond immediately without loading full backend
    if (req.url === '/api/health' || req.url === '/health') {
      return res.status(200).json({
        status: 'healthy',
        service: 'JobPilot AI Serverless Engine',
        env_has_mongo: Boolean(process.env.MONGODB_URI || process.env.MONGO_URI),
        timestamp: new Date().toISOString()
      });
    }

    if (req.url === '/api/test-db' || req.url === '/test-db') {
      const dns = require('dns').promises;
      let srvRes = null;
      let srvErr = null;
      try {
        srvRes = await dns.resolveSrv('_mongodb._tcp.cluster0.blz2v4l.mongodb.net');
      } catch (e) {
        srvErr = e.message;
      }

      let shardRes = null;
      let shardErr = null;
      try {
        shardRes = await dns.lookup('ac-uk82t9p-shard-00-00.blz2v4l.mongodb.net');
      } catch (e) {
        shardErr = e.message;
      }

      return res.status(200).json({
        node_version: process.version,
        srv: { result: srvRes, error: srvErr },
        shard: { result: shardRes, error: shardErr },
        env_uri_defined: Boolean(process.env.MONGODB_URI)
      });
    }

    // Connect DB & delegate to Express app
    const connectDB = require('../backend/src/config/db');
    await connectDB();
    const app = require('../backend/src/app');
    return app(req, res);
  } catch (err) {
    console.error('[Vercel Serverless Function Crash]:', err);
    return res.status(500).json({
      success: false,
      message: 'Serverless execution error: ' + err.message,
      stack: err.stack
    });
  }
};




