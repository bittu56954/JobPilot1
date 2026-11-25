/**
 * JobPilot AI - Subscription Plans and Limits Configuration
 * 
 * Defines plans, limits, and server-side feature access rules.
 * Strictly configurable via environment variables without hardcoded secrets.
 */

const SUBSCRIPTION_PLANS = {
  free: {
    id: 'free',
    name: 'Free Starter',
    description: 'Manual job discovery, AI matching preview, and manual application tracking.',
    priceMonthlyUsd: 0,
    stripePriceId: null,
    limits: {
      maxResumes: 1,
      dailyApplications: 0, // Automated daily applications = 0
      manualApplicationsPerDay: 5,
      canAccessAIExplainableScores: true,
      canAccessAutomatedApplyQueue: false,
      canDirectSubmitToPartnerATS: false,
      canAccessExecutiveAnalytics: false,
    },
    features: [
      'Public Job Discovery across Greenhouse boards',
      'AI Explainable Resume Match Scoring',
      'Single Resume Profile Storage',
      'Manual Application Tracking (up to 5/day)',
      'Transparent Employer Authorization Status View',
    ],
  },
  pro: {
    id: 'pro',
    name: 'JobPilot Pro',
    description: 'Full background auto-apply queue, verified employer ATS submissions, and prioritized job matching.',
    priceMonthlyUsd: Number(process.env.PRO_PLAN_PRICE_USD) || 29,
    stripePriceId: process.env.STRIPE_PRICE_PRO || 'price_test_jobpilot_pro_monthly',
    limits: {
      maxResumes: 5,
      dailyApplications: 10, // Up to 10 automated submissions/day
      manualApplicationsPerDay: 50,
      canAccessAIExplainableScores: true,
      canAccessAutomatedApplyQueue: true,
      canDirectSubmitToPartnerATS: true, // Subject to employer authorization
      canAccessExecutiveAnalytics: true,
    },
    features: [
      'Everything in Free Starter',
      'Automated Background Auto-Apply Engine (up to 10/day)',
      'Persistent MongoDB Worker & Crash Recovery',
      'Direct Submission to Employer-Authorized ATS Boards',
      'Up to 5 Customized Resume Profiles',
      'Executive Lifecycle Conversion Analytics & Export',
      'Approval Queue & Bulk One-Click Review',
    ],
  },
  enterprise: {
    id: 'enterprise',
    name: 'Enterprise Executive',
    description: 'High-volume candidate matching, unlimited verified profiles, and priority ATS webhook ingestion.',
    priceMonthlyUsd: Number(process.env.ENTERPRISE_PLAN_PRICE_USD) || 79,
    stripePriceId: process.env.STRIPE_PRICE_ENTERPRISE || 'price_test_jobpilot_enterprise_monthly',
    limits: {
      maxResumes: 25,
      dailyApplications: 30,
      manualApplicationsPerDay: 150,
      canAccessAIExplainableScores: true,
      canAccessAutomatedApplyQueue: true,
      canDirectSubmitToPartnerATS: true,
      canAccessExecutiveAnalytics: true,
    },
    features: [
      'Everything in Pro',
      'High-velocity Daily Quotas (up to 30/day)',
      'Up to 25 Specialized Resume Variations',
      'Multi-department Employer Coverage Filtering',
      'Real-time Queue Priority Scheduling',
      'Dedicated Account Data Portability & Export',
    ],
  },
};

/**
 * Returns safe public plan details (never leaks internal config or secrets)
 */
function getPublicPlanCatalog() {
  return Object.values(SUBSCRIPTION_PLANS).map((plan) => ({
    id: plan.id,
    name: plan.name,
    description: plan.description,
    priceMonthlyUsd: plan.priceMonthlyUsd,
    stripePriceConfigured: Boolean(plan.stripePriceId),
    limits: plan.limits,
    features: plan.features,
  }));
}

/**
 * Get internal plan by ID
 */
function getPlanById(planId) {
  if (!planId) return SUBSCRIPTION_PLANS.free;
  return SUBSCRIPTION_PLANS[planId.toLowerCase()] || null;
}

/**
 * Get plan by Stripe Price ID
 */
function getPlanByStripePriceId(priceId) {
  if (!priceId) return null;
  return Object.values(SUBSCRIPTION_PLANS).find((p) => p.stripePriceId === priceId) || null;
}

/**
 * Check if paid billing mode is enabled globally
 * Defaults to false (Free Mode for all users)
 */
function isBillingEnabled() {
  return String(process.env.BILLING_ENABLED).toLowerCase() === 'true';
}

module.exports = {
  SUBSCRIPTION_PLANS,
  getPublicPlanCatalog,
  getPlanById,
  getPlanByStripePriceId,
  isBillingEnabled,
};
