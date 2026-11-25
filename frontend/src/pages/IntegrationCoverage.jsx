import React, { useState, useEffect } from 'react';
import {
  PlugZap,
  CheckCircle2,
  AlertTriangle,
  Key,
  ShieldCheck,
  Building,
  RefreshCw,
  ExternalLink,
  Lock,
  Layers,
  Check,
  XCircle,
  HelpCircle,
  PlusCircle,
  Database
} from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const IntegrationCoverage = () => {
  const { addToast } = useToast();
  const [coverageData, setCoverageData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Employer onboarding modal
  const [showOnboardModal, setShowOnboardModal] = useState(false);
  const [employerForm, setEmployerForm] = useState({
    organizationName: '',
    boardToken: '',
    apiKey: '',
    authorizedContactName: '',
    authorizedContactEmail: '',
    notes: '',
  });
  const [onboarding, setOnboarding] = useState(false);

  const fetchCoverage = async () => {
    try {
      const res = await api.get('/integrations/coverage/dashboard');
      if (res.data.success) {
        setCoverageData(res.data.coverage);
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchCoverage();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchCoverage();
  };

  const handleOnboardEmployer = async (e) => {
    e.preventDefault();
    if (!employerForm.organizationName || !employerForm.boardToken || !employerForm.apiKey) {
      addToast('Please provide Organization Name, Greenhouse Board Token, and Authorized API Key.', 'error');
      return;
    }

    setOnboarding(true);
    try {
      const res = await api.post('/integrations/employers/onboard', employerForm);
      if (res.data.success) {
        addToast(res.data.message, 'success');
        setShowOnboardModal(false);
        setEmployerForm({
          organizationName: '',
          boardToken: '',
          apiKey: '',
          authorizedContactName: '',
          authorizedContactEmail: '',
          notes: '',
        });
        fetchCoverage();
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setOnboarding(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading live database integration metrics...
      </div>
    );
  }

  const cov = coverageData || {};
  const stats = cov.sourceStats || [];
  const employers = cov.authorizedEmployersList || [];
  const queue = cov.queueStatus || {};

  return (
    <div>
      <PageHeader
        title="Integration Coverage & Employer Authorization"
        description="Transparent real-time breakdown of job discovery feeds, employer-authorized ATS integrations, and live background queue status."
        actions={
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={() => setShowOnboardModal(true)}
              className="btn btn-primary btn-sm"
            >
              <PlusCircle size={15} /> Authorize Employer Board
            </button>
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="btn btn-secondary btn-sm"
            >
              <RefreshCw size={14} className={refreshing ? 'spin' : ''} /> {refreshing ? 'Syncing...' : 'Refresh Status'}
            </button>
          </div>
        }
      />

      {/* Honest Transparency Notice Banner */}
      <div
        style={{
          padding: '16px 20px',
          backgroundColor: '#eff6ff',
          border: '1px solid #bfdbfe',
          borderRadius: 'var(--radius-md)',
          marginBottom: '24px',
          display: 'flex',
          gap: '14px',
          alignItems: 'flex-start',
        }}
      >
        <ShieldCheck size={22} color="#1d4ed8" style={{ flexShrink: 0, marginTop: '2px' }} />
        <div style={{ fontSize: '0.86rem', color: '#1e3a8a', lineHeight: 1.55 }}>
          <strong>Production Compliance & Truth-in-Advertising Policy:</strong>
          <br />
          JobPilot AI never asks candidate job seekers for employer-owned ATS keys. Automated candidate application submissions are strictly permitted <strong>only</strong> for employers who have explicitly authorized JobPilot AI. For all other jobs, public discovery and AI score matching are available, but candidates must submit their application directly via the official employer portal. We do not claim universal auto-apply to unauthorized platforms.
        </div>
      </div>

      {/* Real Database KPI Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        <div className="card" style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            Configured Sources
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '4px', color: 'var(--text-main)' }}>
            {cov.configuredSourcesCount || 0}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Official ATS & verified career feeds
          </div>
        </div>

        <div className="card" style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            Active Jobs Discovered
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '4px', color: 'var(--primary-dark)' }}>
            {cov.totalActiveJobs || 0}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Last sync: {cov.lastSuccessfulJobSync ? new Date(cov.lastSuccessfulJobSync).toLocaleTimeString() : 'Recent'}
          </div>
        </div>

        <div className="card" style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            Jobs Scoring ≥ 80%
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '4px', color: '#16a34a' }}>
            {cov.jobsScoring80Plus || 0}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Meet auto-apply qualification threshold
          </div>
        </div>

        <div className="card" style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            Eligible for Auto-Submit
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '4px', color: '#0891b2' }}>
            {cov.eligibleForAutomatedSubmission || 0}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Employer-authorized direct ATS pipeline
          </div>
        </div>

        <div className="card" style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            Requiring User Action
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '4px', color: '#ea580c' }}>
            {cov.requiringUserAction || 0}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Direct apply on employer career page
          </div>
        </div>

        <div className="card" style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            Submissions / Failures
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '4px', color: 'var(--text-main)' }}>
            <span style={{ color: '#16a34a' }}>{cov.submissionSuccesses || 0}</span>
            <span style={{ color: 'var(--text-muted)', fontSize: '1.2rem', margin: '0 4px' }}>/</span>
            <span style={{ color: '#dc2626' }}>{cov.submissionFailures || 0}</span>
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
            {cov.awaitingApproval || 0} in review queue
          </div>
        </div>
      </div>

      {/* Persistent Queue & Worker Health Card */}
      <div className="card" style={{ marginBottom: '24px' }}>
        <div className="card-header">
          <div>
            <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Database size={18} color="var(--primary)" />
              Reliable Persistent Queue & Worker Architecture
            </div>
            <div className="card-subtitle">
              Jobs backed by MongoDB collection, atomic locking, deduplication, and crash recovery.
            </div>
          </div>
          <span className="badge badge-success">Worker Online</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', marginTop: '12px' }}>
          <div style={{ padding: '12px', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Queue Engine</div>
            <div style={{ fontSize: '0.9rem', fontWeight: 700, marginTop: '2px' }}>Persistent MongoDB</div>
          </div>
          <div style={{ padding: '12px', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Concurrency Limit</div>
            <div style={{ fontSize: '0.9rem', fontWeight: 700, marginTop: '2px' }}>{queue.concurrencyLimit || 2} concurrent tasks</div>
          </div>
          <div style={{ padding: '12px', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Tasks Currently Running</div>
            <div style={{ fontSize: '0.9rem', fontWeight: 700, marginTop: '2px', color: 'var(--primary-dark)' }}>
              {queue.activeCount || 0} running
            </div>
          </div>
          <div style={{ padding: '12px', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Queued in Backlog</div>
            <div style={{ fontSize: '0.9rem', fontWeight: 700, marginTop: '2px' }}>{queue.queuedCount || 0} tasks</div>
          </div>
          <div style={{ padding: '12px', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Crash Recovery</div>
            <div style={{ fontSize: '0.9rem', fontWeight: 700, marginTop: '2px', color: '#16a34a' }}>Active on Boot</div>
          </div>
        </div>
      </div>

      {/* Authorized Employers Section */}
      <div className="card" style={{ marginBottom: '24px' }}>
        <div className="card-header">
          <div>
            <div className="card-title">Authorized Employers Directory</div>
            <div className="card-subtitle">
              Organizations that have signed mutual authorization agreements and securely deposited Job Board API keys.
            </div>
          </div>
          <span className="badge badge-neutral">{employers.length} Organizations Authorized</span>
        </div>

        {employers.length === 0 ? (
          <div style={{ padding: '30px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <Building size={32} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
            <p style={{ fontSize: '0.9rem' }}>No employer credentials authorized yet.</p>
            <p style={{ fontSize: '0.8rem', marginTop: '4px' }}>
              Click <strong>"Authorize Employer Board"</strong> above to register an employer partner or test organization.
            </p>
          </div>
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Organization Name</th>
                  <th>Board Token / Slug</th>
                  <th>Encrypted API Key</th>
                  <th>Authorization Status</th>
                  <th>Total Submissions</th>
                  <th>Last Verified</th>
                </tr>
              </thead>
              <tbody>
                {employers.map((emp) => (
                  <tr key={emp.boardToken}>
                    <td style={{ fontWeight: 600, color: 'var(--text-main)' }}>{emp.organizationName}</td>
                    <td>
                      <code style={{ fontSize: '0.78rem', backgroundColor: 'var(--bg-secondary)', padding: '2px 6px', borderRadius: '4px' }}>
                        {emp.boardToken}
                      </code>
                    </td>
                    <td style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{emp.apiKeyMasked}</td>
                    <td>
                      <span className="badge badge-success">Authorized & Encrypted</span>
                    </td>
                    <td>{emp.submissionCount || 0}</td>
                    <td style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {emp.lastVerifiedAt ? new Date(emp.lastVerifiedAt).toLocaleDateString() : 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Integration Capabilities Table */}
      <div className="card" style={{ marginBottom: '24px' }}>
        <div className="card-header">
          <div>
            <div className="card-title">Job Source Capability & Readiness Matrix</div>
            <div className="card-subtitle">
              Clear distinction between public job discovery, application preparation, and live submission.
            </div>
          </div>
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Job Source</th>
                <th>Type</th>
                <th>Active Jobs</th>
                <th>Job Discovery</th>
                <th>Prep Application</th>
                <th>Automated Submission</th>
                <th>Authorization Status</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((src) => (
                <tr key={src.code}>
                  <td style={{ fontWeight: 600 }}>{src.name}</td>
                  <td>
                    <span className="badge badge-neutral" style={{ textTransform: 'uppercase', fontSize: '0.7rem' }}>
                      {src.sourceType}
                    </span>
                  </td>
                  <td>{src.totalJobs}</td>
                  <td>
                    <span style={{ color: '#16a34a', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}>
                      <Check size={14} /> Ready
                    </span>
                  </td>
                  <td>
                    <span style={{ color: '#16a34a', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}>
                      <Check size={14} /> Ready
                    </span>
                  </td>
                  <td>
                    {src.canSubmitApplications ? (
                      <span style={{ color: '#16a34a', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}>
                        <Check size={14} /> Live Authorized
                      </span>
                    ) : (
                      <span style={{ color: '#ea580c', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}>
                        <AlertTriangle size={14} /> Manual Required
                      </span>
                    )}
                  </td>
                  <td style={{ fontSize: '0.8rem', color: src.canSubmitApplications ? '#16a34a' : 'var(--text-secondary)' }}>
                    {src.authorizationStatus}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Missing Credentials / Permissions Breakdown */}
      {cov.missingCredentialsOrPermissions && cov.missingCredentialsOrPermissions.length > 0 && (
        <div className="card" style={{ marginBottom: '24px' }}>
          <div className="card-header">
            <div>
              <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={18} color="#ea580c" />
                Missing Credentials or Permissions Breakdown
              </div>
              <div className="card-subtitle">
                Sources requiring employer onboarding before automated direct submission can be unlocked.
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {cov.missingCredentialsOrPermissions.map((item, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '12px 16px',
                  backgroundColor: '#fffbeb',
                  border: '1px solid #fde68a',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.85rem',
                }}
              >
                <div>
                  <span style={{ fontWeight: 700, color: '#92400e' }}>{item.sourceName}</span>
                  <div style={{ color: '#b45309', fontSize: '0.78rem', marginTop: '2px' }}>
                    {item.reason}
                  </div>
                </div>
                <button
                  onClick={() => {
                    setEmployerForm((prev) => ({
                      ...prev,
                      organizationName: item.sourceName.replace(' Careers', '').replace(' Official Careers', ''),
                      boardToken: item.sourceCode,
                    }));
                    setShowOnboardModal(true);
                  }}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.75rem' }}
                >
                  Onboard Organization
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Employer Onboarding Modal */}
      {showOnboardModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowOnboardModal(false)}
        >
          <div
            className="card"
            style={{ width: '100%', maxWidth: '540px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header">
              <div>
                <div className="card-title">Employer Authorization Onboarding</div>
                <div className="card-subtitle">
                  Securely register employer ATS credentials with AES-256-GCM encryption.
                </div>
              </div>
            </div>

            <form onSubmit={handleOnboardEmployer} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="form-group">
                <label className="form-label">Organization Legal Name *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Stripe, Inc."
                  value={employerForm.organizationName}
                  onChange={(e) => setEmployerForm({ ...employerForm, organizationName: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Greenhouse Board Token / Slug *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. stripe or vercel"
                  value={employerForm.boardToken}
                  onChange={(e) => setEmployerForm({ ...employerForm, boardToken: e.target.value })}
                  required
                />
                <div className="form-hint">
                  The slug in your Greenhouse public board URL: https://boards.greenhouse.io/[token]
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Job Board API Key *</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="Paste authorized Greenhouse Job Board API Key..."
                  value={employerForm.apiKey}
                  onChange={(e) => setEmployerForm({ ...employerForm, apiKey: e.target.value })}
                  required
                />
                <div className="form-hint">
                  Generated in Greenhouse Dev Center with Job Board Application Submission permissions. Encrypted at rest.
                </div>
              </div>

              <div className="responsive-two-col">
                <div className="form-group">
                  <label className="form-label">Authorized Contact Name</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Recruiter / HR Name"
                    value={employerForm.authorizedContactName}
                    onChange={(e) => setEmployerForm({ ...employerForm, authorizedContactName: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Authorized Contact Email</label>
                  <input
                    type="email"
                    className="form-input"
                    placeholder="hr@organization.com"
                    value={employerForm.authorizedContactEmail}
                    onChange={(e) => setEmployerForm({ ...employerForm, authorizedContactEmail: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Authorization Notes / Agreement Reference</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Authorized under Beta Partner Agreement #2026-01"
                  value={employerForm.notes}
                  onChange={(e) => setEmployerForm({ ...employerForm, notes: e.target.value })}
                />
              </div>

              <div
                style={{
                  padding: '10px 14px',
                  backgroundColor: 'var(--bg-secondary)',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.75rem',
                  color: 'var(--text-secondary)',
                }}
              >
                🔒 <strong>Isolation Guarantee:</strong> These credentials authorize candidate applications strictly for <strong>{employerForm.boardToken || 'this organization'}</strong> and are never shared or used across other employers.
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setShowOnboardModal(false)}
                  className="btn btn-secondary btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={onboarding}
                  className="btn btn-primary btn-sm"
                >
                  {onboarding ? 'Encrypting & Verifying...' : 'Save Authorization'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default IntegrationCoverage;
