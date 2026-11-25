const entitlementService = require('../services/billing/entitlementService');

/**
 * Middleware: Requires active paid subscription for automated application dispatch
 */
const requirePaidSubscription = async (req, res, next) => {
  try {
    const entitlement = await entitlementService.verifyAutomationEntitlement(req.user._id);

    if (!entitlement.isAllowed) {
      return res.status(403).json({
        success: false,
        code: entitlement.code,
        message: entitlement.message,
        plan: entitlement.plan,
        status: entitlement.status,
        upgradeUrl: '/settings?tab=billing',
      });
    }

    req.entitlement = entitlement;
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  requirePaidSubscription,
};
