const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const authCtrl = require('../controllers/authController');
const rateLimit = require('express-rate-limit');

// Rate limiting for sensitive authentication endpoints (10 attempts per 15 minutes)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 requests per windowMs
  standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false, // Disable `X-RateLimit-*` headers
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again after 15 minutes.',
    retryAfterMinutes: 15,
  },
});

// API-001: Register user
router.post('/register', authLimiter, authCtrl.register);

// API-002: Login user
router.post('/login', authLimiter, authCtrl.login);

// API-003: Logout user
router.post('/logout', authCtrl.logout);

// API-004: Get current user profile
router.get('/me', protect, authCtrl.getMe);

// API-005: Refresh/verify active authentication session
router.post('/refresh', protect, authCtrl.refreshSession);

// API-006: Update password
router.put('/password', protect, authCtrl.updatePassword);

// API-007: List active user sessions
router.get('/sessions', protect, authCtrl.listSessions);

// API-008: Revoke specific session by ID
router.delete('/sessions/:id', protect, authCtrl.revokeSession);

// API-009: Revoke all other active sessions
router.post('/sessions/revoke-others', protect, authCtrl.revokeOtherSessions);

// API-010: Request password reset / security verification token
router.post('/forgot-password', authLimiter, authCtrl.forgotPassword);

module.exports = router;
