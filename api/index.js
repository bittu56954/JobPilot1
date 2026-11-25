const connectDB = require('../backend/src/config/db');
const app = require('../backend/src/app');

// Serverless Handler wrapper with DB Connection Cache
module.exports = async (req, res) => {
  try {
    await connectDB();
  } catch (err) {
    console.error('[Vercel Serverless DB Error]:', err);
  }
  return app(req, res);
};

