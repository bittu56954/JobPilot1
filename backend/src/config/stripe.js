const Stripe = require('stripe');

let stripeInstance = null;

function getStripeClient() {
  if (stripeInstance) return stripeInstance;

  const apiKey = process.env.STRIPE_SECRET_KEY;
  if (!apiKey) {
    // Return null or throw clear descriptive error when Stripe key is missing
    return null;
  }

  stripeInstance = new Stripe(apiKey, {
    apiVersion: '2023-10-16',
    appInfo: {
      name: 'JobPilot AI Billing',
      version: '1.0.0',
    },
  });

  return stripeInstance;
}

module.exports = {
  getStripeClient,
};
