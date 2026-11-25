let app;
let connectDB;
let initError = null;

try {
  app = require('../backend/src/app');
  connectDB = require('../backend/src/config/db');
} catch (e) {
  initError = {
    message: e.message,
    stack: e.stack,
    code: e.code
  };
  console.error('[Vercel Bootstrap Error]', e);
}

module.exports = async (req, res) => {
  if (initError) {
    return res.status(500).json({
      error: 'Backend failed to initialize on Vercel',
      details: initError
    });
  }

  // Ensure DB connection is established before route handlers run queries
  if (connectDB && process.env.MONGODB_URI) {
    try {
      await connectDB();
    } catch (err) {
      console.error('[Vercel DB Connection Error]', err.message);
      return res.status(500).json({
        success: false,
        message: `Database connection failed: ${err.message}`
      });
    }
  }

  return app(req, res);
};
