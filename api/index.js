const express = require('express');

let app;
let connectDB;

try {
  app = require('../backend/src/app');
  connectDB = require('../backend/src/config/db');
} catch (e) {
  console.error('[Vercel Bootstrap Error]', e);
}

let isConnected = false;

module.exports = async (req, res) => {
  // If app failed to load
  if (!app) {
    return res.status(500).json({ error: 'Backend failed to initialize on Vercel' });
  }

  // Connect to DB lazily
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
