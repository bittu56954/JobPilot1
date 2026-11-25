const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../backend/.env') });
require('dotenv').config();

const connectDB = require('../backend/src/config/db');
const app = require('../backend/src/app');

// Serverless Handler wrapper with DB Connection Cache
module.exports = async (req, res) => {
  try {
    await connectDB();
  } catch (err) {
    console.error('[Vercel Serverless DB Error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Database connection failed on serverless worker',
      error: err.message
    });
  }
  return app(req, res);
};


