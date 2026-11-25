const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('path');
const { errorHandler } = require('./middleware/error');
const connectDB = require('./config/db');

const app = express();

// Disable x-powered-by header
app.disable('x-powered-by');

// Trust first proxy when running behind reverse proxy in production
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Ensure database connection is ready for any incoming request
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error('[Database Connection Middleware Error]:', err.message);
    res.status(500).json({
      success: false,
      message: `Database connection failed: ${err.message}`
    });
  }
});

// Stripe Webhook Endpoint (Requires raw Buffer body for cryptographic signature verification)
const billingCtrl = require('./controllers/billingController');
app.post(
  '/api/billing/webhook',
  express.raw({ type: 'application/json' }),
  (req, res, next) => {
    // Save buffer as rawBody for stripe.webhooks.constructEvent
    req.rawBody = req.body;
    next();
  },
  billingCtrl.handleWebhook
);

// Body Parser & Cookie Middleware (applied to all subsequent JSON/form routes)
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// CORS configuration
const allowedOrigins = [
  process.env.CLIENT_URL || 'http://localhost:5173',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.indexOf(origin) !== -1) {
        callback(null, true);
      } else {
        callback(null, true);
      }
    },
    credentials: true,
  })
);

// Note: Public static access to /uploads has been removed for security.
// Private resume downloads and previews are strictly authenticated and authorized via /api/resumes/:id/download.

// Prevent unwanted HTTP 304 Not Modified caching on dynamic API routes.
// Ensures fresh HTTP 200 responses with current JSON data for the Single Page Application.
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');
  next();
});
app.set('etag', false);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'JobPilot AI API Engine (100 REST Endpoints Ready)',
  });
});

// Mount Centralized API Routes (API-001 through API-100)
const apiRoutes = require('./routes');
app.use('/api', apiRoutes);

// Production Static Serving for Single Page Application (frontend/dist)
const clientBuildPath = path.join(__dirname, '..', '..', 'frontend', 'dist');
const fs = require('fs');

if (process.env.NODE_ENV === 'production' || fs.existsSync(clientBuildPath)) {
  // Serve static assets from Vite build
  app.use(express.static(clientBuildPath));

  // SPA fallback for HTML5 History API (ensure refresh works on nested URLs like /applications, /jobs, etc.)
  // Express 5 / path-to-regexp v8 uses '{*splat}' or regex /^(?!\/api).+/
  app.get('{*splat}', (req, res, next) => {
    // If request begins with /api, pass to 404 or next middleware
    if (req.originalUrl.startsWith('/api')) {
      return next();
    }
    const indexPath = path.join(clientBuildPath, 'index.html');
    if (fs.existsSync(indexPath)) {
      return res.sendFile(indexPath);
    }
    return next();
  });
}

// Centralized error handler
app.use(errorHandler);

module.exports = app;
