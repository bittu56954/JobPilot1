const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    stripeCustomerId: {
      type: String,
      default: null,
      index: true,
    },
    stripeSubscriptionId: {
      type: String,
      default: null,
      index: true,
    },
    stripePriceId: {
      type: String,
      default: null,
    },
    plan: {
      type: String,
      enum: ['free', 'pro', 'enterprise'],
      default: 'free',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: [
        'active',
        'trialing',
        'past_due',
        'canceled',
        'unpaid',
        'incomplete',
        'incomplete_expired',
        'free',
      ],
      default: 'free',
      index: true,
    },
    currentPeriodStart: {
      type: Date,
      default: Date.now,
    },
    currentPeriodEnd: {
      type: Date,
      default: null,
    },
    cancelAtPeriodEnd: {
      type: Boolean,
      default: false,
    },
    canceledAt: {
      type: Date,
      default: null,
    },
    lastEventId: {
      type: String,
      default: null,
    },
    lastEventCreated: {
      type: Number,
      default: 0,
    },
    invoices: [
      {
        stripeInvoiceId: String,
        amountPaid: Number,
        currency: String,
        status: String,
        paidAt: Date,
        hostedInvoiceUrl: String,
        invoicePdf: String,
      },
    ],
  },
  { timestamps: true }
);

// Business rule: Enforce strictly 1 subscription document per user
subscriptionSchema.index({ userId: 1 }, { unique: true });

// Check if current subscription entitles paid features right now
subscriptionSchema.methods.isActiveSubscriber = function () {
  if (this.plan === 'free') return false;
  if (['active', 'trialing'].includes(this.status)) {
    if (this.currentPeriodEnd) {
      return new Date(this.currentPeriodEnd) > new Date();
    }
    return true;
  }
  return false;
};

module.exports = mongoose.model('Subscription', subscriptionSchema);
