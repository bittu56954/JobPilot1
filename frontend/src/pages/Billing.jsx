import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { INVOICE_COLUMNS } from '../constants/tableColumns';
import {
  CreditCard,
  Check,
  Zap,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  Clock,
  Sparkles,
  ArrowRight,
  Receipt
} from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const Billing = () => {
  const { addToast } = useToast();
  const [searchParams] = useSearchParams();

  const [plans, setPlans] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [limits, setLimits] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [billingEnabled, setBillingEnabled] = useState(false);
  const [isFreeMode, setIsFreeMode] = useState(true);

  // Check URL status params
  useEffect(() => {
    const billingStatus = searchParams.get('billing_status');
    if (billingStatus === 'success') {
      addToast('Checkout completed! Webhook processing will activate your subscription momentarily.', 'success');
    } else if (billingStatus === 'cancelled') {
      addToast('Stripe checkout was cancelled. No charges were made.', 'info');
    }
  }, [searchParams]);

  const fetchBillingData = async () => {
    try {
      const [plansRes, subRes] = await Promise.all([
        api.get('/billing/plans'),
        api.get('/billing/subscription'),
      ]);

      if (plansRes.data.success) {
        setPlans(plansRes.data.plans);
        setBillingEnabled(Boolean(plansRes.data.billingEnabled));
      }
      if (subRes.data.success) {
        setSubscription(subRes.data.subscription);
        setLimits(subRes.data.limits);
        setInvoices(subRes.data.invoices || []);
        setIsFreeMode(subRes.data.isFreeMode !== false && !subRes.data.billingEnabled);
      }
    } catch (err) {
      addToast(err.message || 'Failed to load subscription data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBillingData();
  }, []);

  const handleUpgrade = async (planId) => {
    setActionLoading(planId);
    try {
      const res = await api.post('/billing/create-checkout-session', { planId });
      if (res.data.success && res.data.url) {
        // Redirect to secure Stripe Checkout
        window.location.href = res.data.url;
      } else {
        addToast('Stripe checkout URL was not returned.', 'error');
      }
    } catch (err) {
      addToast(err.message || 'Failed to initialize Stripe checkout', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleManageBilling = async () => {
    setActionLoading('portal');
    try {
      const res = await api.post('/billing/create-portal-session');
      if (res.data.success && res.data.url) {
        window.location.href = res.data.url;
      }
    } catch (err) {
      addToast(err.message || 'Failed to open Stripe billing portal', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading subscription and plan details...
      </div>
    );
  }

  const currentPlan = subscription?.effectivePlan || 'free';
  const subStatus = subscription?.status || 'free';
  const isPaidActive = subscription?.isActiveSubscriber;

  return (
    <div>
      <PageHeader
        title="Subscription & Billing"
        description="Transparent subscription plans, verified Stripe test-mode checkout, and server-side feature access control."
        actions={
          billingEnabled && isPaidActive && (
            <button
              onClick={handleManageBilling}
              disabled={actionLoading === 'portal'}
              className="btn btn-secondary btn-sm"
            >
              <ExternalLink size={14} /> {actionLoading === 'portal' ? 'Opening Portal...' : 'Manage via Stripe Portal'}
            </button>
          )
        }
      />

      {/* Free Mode Notice or Test Mode Notice */}
      {!billingEnabled ? (
        <div
          style={{
            padding: '16px 20px',
            backgroundColor: '#ecfdf5',
            border: '1px solid #a7f3d0',
            borderRadius: 'var(--radius-md)',
            marginBottom: '24px',
            display: 'flex',
            gap: '14px',
            alignItems: 'center',
          }}
        >
          <Sparkles size={24} color="#059669" style={{ flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#065f46' }}>
              Free Access Active — No Payment Required
            </div>
            <div style={{ fontSize: '0.85rem', color: '#047857', marginTop: '2px', lineHeight: 1.5 }}>
              JobPilot AI is currently completely free for all users. You have immediate access to AI job matching, resume analysis, and background automation without entering any credit card or subscription details.
            </div>
          </div>
        </div>
      ) : (
        <div
          style={{
            padding: '14px 18px',
            backgroundColor: '#eff6ff',
            border: '1px solid #bfdbfe',
            borderRadius: 'var(--radius-md)',
            marginBottom: '24px',
            display: 'flex',
            gap: '12px',
            alignItems: 'flex-start',
          }}
        >
          <CreditCard size={20} color="#1d4ed8" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ fontSize: '0.85rem', color: '#1e3a8a', lineHeight: 1.55 }}>
            <strong>Stripe Test Mode Safety Environment:</strong> All checkout sessions and payment portal links operate in Stripe Test Mode. Real credit cards are never billed. Test card numbers provided in Stripe documentation can be used safely to verify the subscription lifecycle.
          </div>
        </div>
      )}

      {/* Current Subscription Status Card */}
      <div className="card" style={{ marginBottom: '24px' }}>
        <div className="card-header">
          <div>
            <div className="card-title">Your Current Subscription</div>
            <div className="card-subtitle">Active tier entitlements and renewal schedule</div>
          </div>
          <span
            className={`badge ${
              isPaidActive ? 'badge-success' : subStatus === 'past_due' ? 'badge-warning' : 'badge-neutral'
            }`}
            style={{ textTransform: 'capitalize' }}
          >
            {isPaidActive ? `Active (${currentPlan.toUpperCase()})` : `Plan: ${subStatus.toUpperCase()}`}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginTop: '12px' }}>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>CURRENT PLAN</div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800, marginTop: '2px', color: 'var(--text-main)' }}>
              {currentPlan === 'enterprise' ? 'Enterprise Executive' : currentPlan === 'pro' ? 'JobPilot Pro' : 'Free Starter'}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>BILLING STATUS</div>
            <div style={{ fontSize: '0.95rem', fontWeight: 600, marginTop: '4px', textTransform: 'capitalize' }}>
              {subStatus}
              {subscription?.cancelAtPeriodEnd && (
                <span style={{ fontSize: '0.78rem', color: '#ea580c', display: 'block' }}>
                  (Cancels at end of billing period)
                </span>
              )}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>AUTO-APPLY DAILY QUOTA</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 700, marginTop: '2px', color: 'var(--primary-dark)' }}>
              {limits?.dailyApplications ? `${limits.dailyApplications} submissions/day` : '0 (Manual Only on Free)'}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>PERIOD EXPIRATION</div>
            <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
              {subscription?.currentPeriodEnd ? new Date(subscription.currentPeriodEnd).toLocaleDateString() : 'N/A (Free Plan)'}
            </div>
          </div>
        </div>

        {/* Warning if past due or expired */}
        {subStatus === 'past_due' && (
          <div style={{ marginTop: '16px', padding: '12px 16px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: 'var(--radius-sm)', color: '#991b1b', fontSize: '0.85rem' }}>
            ⚠ Your last payment attempt failed. Automated application dispatch is temporarily halted until payment is reconciled via the customer portal.
          </div>
        )}
      </div>

      {/* Subscription Plans Comparison */}
      <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '16px' }}>Available Subscription Plans</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '20px', marginBottom: '32px' }}>
        {plans.map((p) => {
          const isCurrent = currentPlan === p.id && (p.id === 'free' || isPaidActive);
          return (
            <div
              key={p.id}
              className="card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                border: p.id === 'pro' ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                position: 'relative',
              }}
            >
              {p.id === 'pro' && (
                <div
                  style={{
                    position: 'absolute',
                    top: '-12px',
                    right: '20px',
                    backgroundColor: 'var(--primary)',
                    color: '#ffffff',
                    padding: '2px 10px',
                    borderRadius: '12px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                  }}
                >
                  POPULAR
                </div>
              )}

              <div>
                <h4 style={{ fontSize: '1.2rem', fontWeight: 800 }}>{p.name}</h4>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '4px', minHeight: '38px' }}>
                  {p.description}
                </p>

                <div style={{ margin: '16px 0', display: 'flex', alignItems: 'baseline', gap: '4px' }}>
                  <span style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    ${p.priceMonthlyUsd}
                  </span>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>/ month</span>
                </div>

                <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: '16px', marginBottom: '20px' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '10px' }}>
                    INCLUDED FEATURES:
                  </div>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {(p.features || []).map((feat, idx) => (
                      <li key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        <Check size={15} color="var(--primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div>
                {!billingEnabled ? (
                  <button
                    className="btn btn-secondary btn-sm"
                    disabled
                    style={{
                      width: '100%',
                      justifyContent: 'center',
                      backgroundColor: '#f1f5f9',
                      color: '#475569',
                      borderColor: '#cbd5e1',
                      cursor: 'default',
                    }}
                  >
                    ✓ Included Free (No Payment Needed)
                  </button>
                ) : isCurrent ? (
                  <button className="btn btn-secondary btn-sm" disabled style={{ width: '100%', justifyContent: 'center' }}>
                    Current Plan
                  </button>
                ) : p.id === 'free' ? (
                  <button
                    onClick={handleManageBilling}
                    className="btn btn-secondary btn-sm"
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    Downgrade in Portal
                  </button>
                ) : (
                  <button
                    onClick={() => handleUpgrade(p.id)}
                    disabled={actionLoading === p.id}
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    {actionLoading === p.id ? 'Starting Checkout...' : `Upgrade to ${p.name}`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Invoice History */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Receipt size={18} />
              Billing Invoices & Receipts
            </div>
            <div className="card-subtitle">Verified invoices synchronized from Stripe customer events</div>
          </div>
        </div>

        {invoices.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            No past invoices recorded. Invoices appear here once test checkouts complete.
          </div>
        ) : (
          <div className="table-responsive" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr>
                  {INVOICE_COLUMNS.map((col) => (
                    <th key={col.key}>{col.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv, idx) => (
                  <tr key={idx}>
                    <td style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{inv.stripeInvoiceId || 'INV-001'}</td>
                    <td style={{ fontWeight: 600 }}>${inv.amountPaid} {inv.currency?.toUpperCase()}</td>
                    <td>
                      <span className="badge badge-success">{inv.status}</span>
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {inv.paidAt ? new Date(inv.paidAt).toLocaleDateString() : 'Recent'}
                    </td>
                    <td>
                      {inv.hostedInvoiceUrl ? (
                        <a href={inv.hostedInvoiceUrl} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm" style={{ fontSize: '0.72rem' }}>
                          <ExternalLink size={12} /> View PDF
                        </a>
                      ) : (
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Generated by Stripe</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Billing;
