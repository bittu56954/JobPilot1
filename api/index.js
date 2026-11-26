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

    if (req.url.startsWith('/api/test-direct-mongo')) {
      const mongoose = require('mongoose');
      let status = 'init';
      let errDetail = null;
      try {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb+srv://krbittu803111_db_user:hPiq84q2RFZd64T4@cluster0.blz2v4l.mongodb.net/jobpilot_ai?retryWrites=true&w=majority', {
          serverSelectionTimeoutMS: 8000
        });
        status = 'connected';
      } catch (e) {
        status = 'failed';
        errDetail = { message: e.message, reason: e.reason };
      }
      return res.status(200).json({ status, errDetail, has_env: Boolean(process.env.MONGODB_URI) });
    }

    if (req.url === '/api/test-db' || req.url === '/test-db') {
      const https = require('https');
      let myIp = null;
      try {
        myIp = await new Promise((resolve) => {
          https.get('https://api.ipify.org?format=json', (res) => {
            let data = '';
            res.on('data', c => data += c);
            res.on('end', () => resolve(JSON.parse(data).ip));
          }).on('error', () => resolve('error-getting-ip'));
        });
      } catch (e) {}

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
        vercel_egress_ip: myIp,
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




