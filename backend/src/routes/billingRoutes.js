const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const billingCtrl = require('../controllers/billingController');

// Public Plan Catalog (Safe pricing & feature limits)
router.get('/plans', billingCtrl.getPlans);

// Authenticated Endpoints
router.get('/subscription', protect, billingCtrl.getUserSubscription);
router.post('/create-checkout-session', protect, billingCtrl.createCheckoutSession);
router.post('/create-portal-session', protect, billingCtrl.createPortalSession);

module.exports = router;
