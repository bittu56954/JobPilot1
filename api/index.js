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
      const tls = require('tls');
      let tlsSuccess = false;
      let tlsErr = null;

      try {
        await new Promise((resolve, reject) => {
          const s = tls.connect(27017, 'ac-uk82t9p-shard-00-01.blz2v4l.mongodb.net', { servername: 'ac-uk82t9p-shard-00-01.blz2v4l.mongodb.net', timeout: 5000 }, () => {
            tlsSuccess = true;
            s.end();
            resolve();
          });
          s.on('error', reject);
          s.on('timeout', () => { s.destroy(); reject(new Error('TLS connect timeout (5s)')); });
        });
      } catch (err) {
        tlsErr = err.message;
      }

      return res.status(200).json({
        node_version: process.version,
        tls_test: { success: tlsSuccess, error: tlsErr },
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




