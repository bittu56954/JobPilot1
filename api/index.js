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



