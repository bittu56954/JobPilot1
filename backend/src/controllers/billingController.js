/**
 * JobPilot AI - Billing Controller
 * 
 * Handles:
 * 1. Plan catalog discovery (safe public pricing)
 * 2. User subscription retrieval with entitlement status
 * 3. Stripe Checkout session creation (server-enforced Price IDs, metadata, idempotency)
 * 4. Stripe Customer Portal session generation
 * 5. Cryptographically verified Stripe webhook handling with event deduplication & out-of-order protection
 */

const { getStripeClient } = require('../config/stripe');
const {
  getPublicPlanCatalog,
  getPlanById,
  getPlanByStripePriceId,
  isBillingEnabled,
  SUBSCRIPTION_PLANS,
} = require('../config/subscriptionPlans');
const Subscription = require('../models/Subscription');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const entitlementService = require('../services/billing/entitlementService');

// API-104: Get available subscription plans
exports.getPlans = async (req, res) => {
  const billingActive = isBillingEnabled();
  const plans = getPublicPlanCatalog();
  res.status(200).json({
    success: true,
    billingEnabled: billingActive,
    freeModeNotice: !billingActive
      ? 'JobPilot AI is currently 100% free for all users. No subscriptions or payments required.'
      : null,
    plans,
  });
};

// API-105: Get authenticated user's current subscription & entitlements
exports.getUserSubscription = async (req, res, next) => {
  try {
    const userPlanData = await entitlementService.getUserPlanLimits(req.user._id);

    const sub = await Subscription.findOne({ userId: req.user._id });

    res.status(200).json({
      success: true,
      billingEnabled: userPlanData.billingEnabled,
      isFreeMode: userPlanData.isFreeMode,
      subscription: userPlanData.subscription,
      plan: userPlanData.plan,
      limits: userPlanData.limits,
      invoices: sub?.invoices || [],
    });
  } catch (error) {
    next(error);
  }
};

// API-106: Create Stripe Checkout Session
exports.createCheckoutSession = async (req, res, next) => {
  try {
    if (!isBillingEnabled()) {
      return res.status(403).json({
        success: false,
        code: 'BILLING_DISABLED_FREE_MODE',
        message: 'JobPilot AI is currently completely free. Paid subscriptions and checkouts are disabled.',
      });
    }

    const stripe = getStripeClient();
    if (!stripe) {
      return res.status(503).json({
        success: false,
        message: 'Stripe payments are not configured on this server. Please contact support or configure STRIPE_SECRET_KEY in test mode.',
      });
    }

    const { planId } = req.body;
    if (!planId || !['pro', 'enterprise'].includes(planId.toLowerCase())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid plan selection. Please select "pro" or "enterprise".',
      });
    }

    const planConfig = getPlanById(planId.toLowerCase());
    if (!planConfig || !planConfig.stripePriceId) {
      return res.status(400).json({
        success: false,
        message: `Stripe price is not configured for plan "${planId}".`,
      });
    }

    let sub = await Subscription.findOne({ userId: req.user._id });

    // Look up or create Stripe Customer
    let customerId = sub?.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: req.user.email,
        name: req.user.name,
        metadata: {
          userId: req.user._id.toString(),
        },
      });
      customerId = customer.id;

      if (!sub) {
        sub = await Subscription.create({
          userId: req.user._id,
          stripeCustomerId: customerId,
          plan: 'free',
          status: 'free',
        });
      } else {
        sub.stripeCustomerId = customerId;
        await sub.save();
      }
    }

    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const successUrl = `${clientUrl}/settings?billing_status=success&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${clientUrl}/settings?billing_status=cancelled`;

    // Create session associating authenticated user and validated server price ID
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ['card'],
      mode: 'subscription',
      line_items: [
        {
          price: planConfig.stripePriceId,
          quantity: 1,
        },
      ],
      client_reference_id: req.user._id.toString(),
      metadata: {
        userId: req.user._id.toString(),
        planId: planConfig.id,
      },
      subscription_data: {
        metadata: {
          userId: req.user._id.toString(),
          planId: planConfig.id,
        },
      },
      success_url: successUrl,
      cancel_url: cancelUrl,
    });

    await AuditLog.create({
      userId: req.user._id,
      action: 'CHECKOUT_SESSION_CREATED',
      entityType: 'Subscription',
      entityId: session.id,
      details: { planId: planConfig.id, customerId },
    });

    res.status(200).json({
      success: true,
      sessionId: session.id,
      url: session.url,
    });
  } catch (error) {
    next(error);
  }
};

// API-107: Create Stripe Customer Portal Session
exports.createPortalSession = async (req, res, next) => {
  try {
    if (!isBillingEnabled()) {
      return res.status(403).json({
        success: false,
        code: 'BILLING_DISABLED_FREE_MODE',
        message: 'JobPilot AI is currently completely free. Customer portal is disabled.',
      });
    }

    const stripe = getStripeClient();
    if (!stripe) {
      return res.status(503).json({
        success: false,
        message: 'Stripe billing portal is not configured on this server.',
      });
    }

    const sub = await Subscription.findOne({ userId: req.user._id });
    if (!sub || !sub.stripeCustomerId) {
      return res.status(400).json({
        success: false,
        message: 'No billing account found. Please subscribe to a plan first.',
      });
    }

    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const returnUrl = `${clientUrl}/settings?tab=billing`;

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: sub.stripeCustomerId,
      return_url: returnUrl,
    });

    res.status(200).json({
      success: true,
      url: portalSession.url,
    });
  } catch (error) {
    next(error);
  }
};

// API-108: Stripe Webhook Handler with signature verification & event replay defense
exports.handleWebhook = async (req, res) => {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!stripe || !webhookSecret) {
    console.error('[Stripe Webhook] Missing Stripe configuration or STRIPE_WEBHOOK_SECRET');
    return res.status(500).send('Webhook secret not configured');
  }

  const sig = req.headers['stripe-signature'];
  let event;

  try {
    // req.rawBody preserved by raw body parser middleware
    const payload = req.rawBody || req.body;
    event = stripe.webhooks.constructEvent(payload, sig, webhookSecret);
  } catch (err) {
    console.error('[Stripe Webhook] Signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  const eventCreated = event.created;
  const eventId = event.id;

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object;
        const userId = session.client_reference_id || session.metadata?.userId;
        const customerId = session.customer;
        const subscriptionId = session.subscription;
        const planId = session.metadata?.planId || 'pro';

        if (userId) {
          let sub = await Subscription.findOne({ userId });
          if (!sub) {
            sub = new Subscription({ userId });
          }

          // Check out-of-order events
          if (entitlementService.isNewerEvent(sub, eventCreated)) {
            sub.stripeCustomerId = customerId;
            sub.stripeSubscriptionId = subscriptionId;
            sub.plan = planId;
            sub.status = 'active';
            sub.lastEventId = eventId;
            sub.lastEventCreated = eventCreated;
            await sub.save();

            await AuditLog.create({
              userId,
              action: 'SUBSCRIPTION_ACTIVATED',
              entityType: 'Subscription',
              entityId: subscriptionId || session.id,
              details: { plan: planId, eventId },
            });
          }
        }
        break;
      }

      case 'customer.subscription.updated': {
        const subscription = event.data.object;
        const customerId = subscription.customer;
        const sub = await Subscription.findOne({ stripeCustomerId: customerId });

        if (sub && entitlementService.isNewerEvent(sub, eventCreated)) {
          const priceId = subscription.items?.data?.[0]?.price?.id;
          const matchedPlan = getPlanByStripePriceId(priceId);

          if (matchedPlan) {
            sub.plan = matchedPlan.id;
          }
          sub.stripePriceId = priceId;
          sub.stripeSubscriptionId = subscription.id;
          sub.status = subscription.status; // 'active', 'past_due', 'canceled', etc.
          sub.currentPeriodStart = new Date(subscription.current_period_start * 1000);
          sub.currentPeriodEnd = new Date(subscription.current_period_end * 1000);
          sub.cancelAtPeriodEnd = subscription.cancel_at_period_end;
          sub.lastEventId = eventId;
          sub.lastEventCreated = eventCreated;
          await sub.save();

          await AuditLog.create({
            userId: sub.userId,
            action: 'SUBSCRIPTION_UPDATED',
            entityType: 'Subscription',
            entityId: subscription.id,
            details: { status: subscription.status, cancelAtPeriodEnd: subscription.cancel_at_period_end },
          });
        }
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object;
        const customerId = subscription.customer;
        const sub = await Subscription.findOne({ stripeCustomerId: customerId });

        if (sub && entitlementService.isNewerEvent(sub, eventCreated)) {
          sub.status = 'canceled';
          sub.plan = 'free'; // revert entitlements back to free starter
          sub.canceledAt = new Date();
          sub.lastEventId = eventId;
          sub.lastEventCreated = eventCreated;
          await sub.save();

          await AuditLog.create({
            userId: sub.userId,
            action: 'SUBSCRIPTION_CANCELED',
            entityType: 'Subscription',
            entityId: subscription.id,
          });
        }
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object;
        const customerId = invoice.customer;
        const sub = await Subscription.findOne({ stripeCustomerId: customerId });

        if (sub && entitlementService.isNewerEvent(sub, eventCreated)) {
          sub.status = 'past_due';
          sub.lastEventId = eventId;
          sub.lastEventCreated = eventCreated;
          await sub.save();

          await AuditLog.create({
            userId: sub.userId,
            action: 'PAYMENT_FAILED',
            entityType: 'Subscription',
            entityId: invoice.id,
            details: { attemptCount: invoice.attempt_count },
          });
        }
        break;
      }

      case 'invoice.payment_succeeded': {
        const invoice = event.data.object;
        const customerId = invoice.customer;
        const sub = await Subscription.findOne({ stripeCustomerId: customerId });

        if (sub) {
          // Record invoice payment for billing history
          sub.invoices.push({
            stripeInvoiceId: invoice.id,
            amountPaid: invoice.amount_paid / 100,
            currency: invoice.currency,
            status: 'paid',
            paidAt: new Date(invoice.status_transitions?.paid_at * 1000 || Date.now()),
            hostedInvoiceUrl: invoice.hosted_invoice_url,
            invoicePdf: invoice.invoice_pdf,
          });

          if (entitlementService.isNewerEvent(sub, eventCreated)) {
            if (sub.status === 'past_due') {
              sub.status = 'active';
            }
            sub.lastEventId = eventId;
            sub.lastEventCreated = eventCreated;
          }
          await sub.save();
        }
        break;
      }

      default:
        // Other events ignored safely
        break;
    }

    res.status(200).json({ received: true });
  } catch (error) {
    console.error('[Stripe Webhook] Error processing event:', error.message);
    res.status(500).json({ error: 'Webhook processing error' });
  }
};
