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

let isConnected = false;

module.exports = async (req, res) => {
  if (initError) {
    return res.status(500).json({
      error: 'Backend failed to initialize on Vercel',
      details: initError
    });
  }

  if (!isConnected && connectDB && process.env.MONGODB_URI) {
    try {
      await connectDB();
      isConnected = true;
    } catch (err) {
      console.error('[Vercel DB Connection Error]', err.message);
    }
  }

  return app(req, res);
};
