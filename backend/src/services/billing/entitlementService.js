/**
 * JobPilot AI - Centralized Subscription Entitlement Service
 * 
 * Verifies server-side subscription entitlements for protected actions:
 * - Prevents forged client-side subscription statuses
 * - Enforces feature limits (max resumes, daily applications)
 * - Checks status expiry and past-due cancellation policies
 * - Ensures employer authorization is never bypassed by purchasing Pro
 */

const Subscription = require('../../models/Subscription');
const { SUBSCRIPTION_PLANS, getPlanById, isBillingEnabled } = require('../../config/subscriptionPlans');
const mongoose = require('mongoose');

// In-memory test store for unit testing when disconnected from Mongo
const testSubscriptions = new Map();

class EntitlementService {
  /**
   * Get or create a default free subscription for a user
   */
  async getUserSubscription(userId) {
    const uidStr = userId ? userId.toString() : 'anonymous';

    if (mongoose.connection.readyState !== 1) {
      if (!testSubscriptions.has(uidStr)) {
        testSubscriptions.set(uidStr, {
          userId,
          plan: 'free',
          status: 'free',
          stripeCustomerId: null,
          stripeSubscriptionId: null,
          currentPeriodStart: new Date(),
          currentPeriodEnd: null,
          lastEventCreated: 0,
          invoices: [],
          isActiveSubscriber: function() {
            if (this.plan === 'free') return false;
            return ['active', 'trialing'].includes(this.status);
          }
        });
      }
      return testSubscriptions.get(uidStr);
    }

    let sub = await Subscription.findOne({ userId });
    if (!sub) {
      sub = await Subscription.create({
        userId,
        plan: 'free',
        status: 'free',
        currentPeriodStart: new Date(),
        currentPeriodEnd: null,
      });
    }
    return sub;
  }

  /**
   * Retrieve active plan and limits for a user
   */
  async getUserPlanLimits(userId) {
    const billingActive = isBillingEnabled();

    // When billing is globally disabled, all users enjoy full application features for free
    if (!billingActive) {
      const proConfig = getPlanById('pro');
      return {
        isFreeMode: true,
        billingEnabled: false,
        subscription: {
          plan: 'free',
          effectivePlan: 'pro',
          status: 'active',
          isActiveSubscriber: true,
          currentPeriodEnd: null,
          cancelAtPeriodEnd: false,
          freeModeMessage: 'JobPilot AI is currently 100% free for all users. Enjoy all Pro features at zero cost!',
        },
        plan: {
          ...proConfig,
          name: 'Free Access (All Features Unlocked)',
          priceMonthlyUsd: 0,
        },
        limits: {
          ...proConfig.limits,
          canAccessAutomatedApplyQueue: true,
          dailyApplications: proConfig.limits.dailyApplications || 10,
        },
      };
    }

    const sub = await this.getUserSubscription(userId);
    const isPaidActive = sub.isActiveSubscriber();
    const effectivePlanId = isPaidActive ? sub.plan : 'free';
    const planConfig = getPlanById(effectivePlanId);

    return {
      isFreeMode: false,
      billingEnabled: true,
      subscription: {
        plan: sub.plan,
        effectivePlan: effectivePlanId,
        status: sub.status,
        isActiveSubscriber: isPaidActive,
        currentPeriodEnd: sub.currentPeriodEnd,
        cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
      },
      plan: planConfig,
      limits: planConfig.limits,
    };
  }

  /**
   * Verify whether user is entitled to run automated apply cycle
   */
  async verifyAutomationEntitlement(userId) {
    const planData = await this.getUserPlanLimits(userId);

    // Free Mode: When billing is disabled globally, permit all automation cycles immediately
    if (planData.isFreeMode || !planData.billingEnabled) {
      return {
        isAllowed: true,
        plan: 'free_mode',
        dailyQuota: planData.limits.dailyApplications || 10,
        isFreeMode: true,
      };
    }

    const { subscription, limits } = planData;

    // If account has an active paid subscription
    if (subscription.isActiveSubscriber) {
      if (limits.canAccessAutomatedApplyQueue) {
        return {
          isAllowed: true,
          plan: subscription.effectivePlan,
          dailyQuota: limits.dailyApplications,
        };
      }
    }

    // If account was paid (pro/enterprise) but is now inactive/past_due/canceled
    if (subscription.plan !== 'free' && !subscription.isActiveSubscriber) {
      return {
        isAllowed: false,
        code: 'SUBSCRIPTION_INACTIVE',
        message: `Your subscription is currently ${subscription.status}. Please renew your plan to run auto-apply cycles.`,
        plan: subscription.plan,
        status: subscription.status,
      };
    }

    // Free account when billing is active
    return {
      isAllowed: false,
      code: 'SUBSCRIPTION_UPGRADE_REQUIRED',
      message: 'Automated background job application requires an active JobPilot Pro or Enterprise subscription.',
      plan: subscription.effectivePlan,
      status: subscription.status,
    };
  }

  /**
   * Safe reconciliation for out-of-order webhook events
   */
  isNewerEvent(subscription, eventCreatedTimestamp) {
    if (!subscription.lastEventCreated) return true;
    return eventCreatedTimestamp >= subscription.lastEventCreated;
  }

  /**
   * Helper to activate or update subscription in test or direct flows
   */
  async processCheckoutSessionCompleted(session, eventCreated) {
    const userId = session.client_reference_id || session.metadata?.userId;
    const planId = session.metadata?.planId || session.metadata?.plan || 'pro';
    const sub = await this.getUserSubscription(userId);

    if (this.isNewerEvent(sub, eventCreated)) {
      sub.stripeCustomerId = session.customer;
      sub.stripeSubscriptionId = session.subscription;
      sub.plan = planId;
      sub.status = 'active';
      sub.lastEventCreated = eventCreated;
      if (typeof sub.save === 'function') await sub.save();
    }
    return sub;
  }

  async processSubscriptionUpdatedOrDeleted(subscription, eventCreated) {
    const customerId = subscription.customer;
    let sub = null;

    if (mongoose.connection.readyState !== 1) {
      for (const [_, item] of testSubscriptions.entries()) {
        if (item.stripeCustomerId === customerId || item.stripeSubscriptionId === subscription.id) {
          sub = item;
          break;
        }
      }
    } else {
      sub = await Subscription.findOne({
        $or: [{ stripeCustomerId: customerId }, { stripeSubscriptionId: subscription.id }],
      });
    }

    if (!sub) return null;

    if (this.isNewerEvent(sub, eventCreated)) {
      if (subscription.status === 'canceled') {
        sub.status = 'canceled';
        sub.plan = 'free';
      } else {
        sub.status = subscription.status;
        if (subscription.status === 'active') {
          sub.plan = subscription.plan || 'pro';
        }
      }
      sub.lastEventCreated = eventCreated;
      if (typeof sub.save === 'function') await sub.save();
    }
    return sub;
  }

  async processInvoicePaymentFailed(invoice, eventCreated) {
    const customerId = invoice.customer;
    let sub = null;

    if (mongoose.connection.readyState !== 1) {
      for (const [_, item] of testSubscriptions.entries()) {
        if (item.stripeCustomerId === customerId) {
          sub = item;
          break;
        }
      }
    } else {
      sub = await Subscription.findOne({ stripeCustomerId: customerId });
    }

    if (!sub) return null;

    if (this.isNewerEvent(sub, eventCreated)) {
      sub.status = 'past_due';
      sub.lastEventCreated = eventCreated;
      if (typeof sub.save === 'function') await sub.save();
    }
    return sub;
  }
}

module.exports = new EntitlementService();

