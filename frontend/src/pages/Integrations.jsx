import React, { useState, useEffect } from 'react';
import { PlugZap, CheckCircle2, AlertTriangle, Key, ExternalLink } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const Integrations = () => {
  const { addToast } = useToast();
  const [integrations, setIntegrations] = useState([]);
  const [loading, setLoading] = useState(true);

  // Connect modal state
  const [selectedProvider, setSelectedProvider] = useState(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [boardTokenInput, setBoardTokenInput] = useState('');
  const [connecting, setConnecting] = useState(false);

  // Platform connections state (LinkedIn & Naukri)
  const [platformConnections, setPlatformConnections] = useState([]);
  const [loadingPlatforms, setLoadingPlatforms] = useState(true);
  const [editingPlatform, setEditingPlatform] = useState(null);
  const [profileUrlInput, setProfileUrlInput] = useState('');
  const [savingPlatform, setSavingPlatform] = useState(false);

  // Naukri Per-User Credentials Modal State
  const [showNaukriModal, setShowNaukriModal] = useState(false);
  const [naukriUsername, setNaukriUsername] = useState('');
  const [naukriPassword, setNaukriPassword] = useState('');
  const [savingNaukri, setSavingNaukri] = useState(false);
  const [naukriAgentStatus, setNaukriAgentStatus] = useState(null);

  const [connectingOAuth, setConnectingOAuth] = useState(false);

  const fetchIntegrations = async () => {
    setLoading(true);
    try {
      const res = await api.get('/integrations');
      if (res.data.success) {
        setIntegrations(res.data.integrations);
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchPlatformConnections = async () => {
    setLoadingPlatforms(true);
    try {
      const [res, nRes] = await Promise.all([
        api.get('/integrations/platforms'),
        api.get('/naukri/status').catch(() => ({ data: { success: false } })),
      ]);
      if (res.data.success) {
        setPlatformConnections(res.data.platforms);
      }
      if (nRes.data?.success) {
        setNaukriAgentStatus(nRes.data.status);
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoadingPlatforms(false);
    }
  };

  const handleSaveNaukriCredentials = async (e) => {
    e.preventDefault();
    if (!naukriUsername.trim() || !naukriPassword) {
      addToast('Please enter both your Naukri User ID / Email and Password.', 'error');
      return;
    }

    setSavingNaukri(true);
    try {
      const res = await api.post('/naukri/credentials', {
        username: naukriUsername.trim(),
        password: naukriPassword,
      });
      if (res.data?.success) {
        addToast(res.data?.message || 'Naukri Account Connected Successfully', 'success');
        setShowNaukriModal(false);
        setNaukriUsername('');
        setNaukriPassword('');
        fetchPlatformConnections();
      } else {
        const errorMsg = res.data?.isInvalidCredentials
          ? 'Invalid credential, pls try again'
          : (res.data?.message || 'Invalid credential, pls try again');
        addToast(errorMsg, 'error');
      }
    } catch (err) {
      const data = err.response?.data;
      const isInvalid = data?.isInvalidCredentials || /invalid/i.test(data?.message || '');
      const errorMsg = isInvalid
        ? 'Invalid credential, pls try again'
        : (data?.message || err.message || 'Invalid credential, pls try again');
      addToast(errorMsg, 'error');
    } finally {
      setSavingNaukri(false);
    }
  };

  const handleDisconnectNaukri = async () => {
    if (!window.confirm('Disconnect your Naukri.com account? Saved credentials will be removed.')) return;
    try {
      const res = await api.post('/naukri/disconnect');
      if (res.data?.success) {
        addToast('Naukri account disconnected successfully.', 'info');
        fetchPlatformConnections();
      }
    } catch (err) {
      addToast(err.response?.data?.message || err.message, 'error');
    }
  };

  useEffect(() => {
    fetchIntegrations();
    fetchPlatformConnections();

    // Check for LinkedIn OAuth redirect callback params (?code=...&state=... or ?error=...)
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    const error = params.get('error');
    const errorDesc = params.get('error_description');

    if (code && state) {
      setConnectingOAuth(true);
      api.post('/integrations/platforms/linkedin/oauth/callback', { code, state })
        .then((res) => {
          if (res.data.success) {
            addToast('LinkedIn account successfully connected via OAuth 2.0!', 'success');
            fetchPlatformConnections();
          }
        })
        .catch((err) => {
          addToast(err.response?.data?.message || 'LinkedIn OAuth authentication failed.', 'error');
        })
        .finally(() => {
          setConnectingOAuth(false);
          // Clean URL params without reloading page
          window.history.replaceState({}, document.title, window.location.pathname);
        });
    } else if (error) {
      addToast(`LinkedIn authorization error: ${errorDesc || error}`, 'error');
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const handleSavePlatform = async (e) => {
    e.preventDefault();
    if (!profileUrlInput.trim()) {
      addToast('Please enter a valid profile URL.', 'error');
      return;
    }

    setSavingPlatform(true);
    try {
      const res = await api.post('/integrations/platforms/connect', {
        platformKey: editingPlatform.platformKey,
        profileUrl: profileUrlInput.trim(),
      });

      if (res.data.success) {
        addToast(res.data.message, 'success');
        setEditingPlatform(null);
        setProfileUrlInput('');
        fetchPlatformConnections();
      }
    } catch (err) {
      addToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setSavingPlatform(false);
    }
  };

  const handleDisconnectPlatform = async (platformKey) => {
    if (!window.confirm(`Disconnect this profile URL?`)) return;
    try {
      const res = await api.delete(`/integrations/platforms/${platformKey}`);
      if (res.data.success) {
        addToast(res.data.message, 'info');
        fetchPlatformConnections();
      }
    } catch (err) {
      addToast(err.response?.data?.message || err.message, 'error');
    }
  };

  const handleConnect = async (e) => {
    e.preventDefault();
    const isGreenhouse = selectedProvider?.providerKey === 'greenhouse';

    if (isGreenhouse) {
      if (!boardTokenInput.trim() && !apiKeyInput.trim()) {
        addToast('Please enter a public Board Token (e.g. "stripe", "mongodb") to discover jobs.', 'error');
        return;
      }
    } else if (!apiKeyInput.trim()) {
      addToast('Please enter an API Key or integration token.', 'error');
      return;
    }

    setConnecting(true);
    try {
      const res = await api.post('/integrations/connect', {
        providerKey: selectedProvider.providerKey,
        apiKey: apiKeyInput.trim(),
        boardToken: boardTokenInput.trim(),
      });

      if (res.data.success) {
        addToast(res.data.message, 'success');
        setSelectedProvider(null);
        setApiKeyInput('');
        setBoardTokenInput('');
        fetchIntegrations();
      }
    } catch (err) {
      addToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setConnecting(false);
    }
  };

  const handleTriggerSync = async (providerKey) => {
    try {
      const res = await api.post(`/integrations/${providerKey}/sync`);
      if (res.data.success) {
        addToast(res.data.message, 'success');
        fetchIntegrations();
      }
    } catch (err) {
      addToast(err.response?.data?.message || err.message, 'error');
    }
  };

  const handleDisconnect = async (providerKey) => {
    if (!window.confirm('Disconnect this provider integration?')) return;
    try {
      const res = await api.delete(`/integrations/${providerKey}`);
      if (res.data.success) {
        addToast('Integration disconnected.', 'info');
        fetchIntegrations();
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Job Source Integrations"
        description="Manage official ATS job boards and authorized career feed connections with transparent connectivity status."
        actions={
          <a href="/integrations/coverage" className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <PlugZap size={14} /> View Full Coverage & Employer Directory
          </a>
        }
      />

      {/* Candidate Notice */}
      <div
        style={{
          padding: '12px 18px',
          backgroundColor: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: 'var(--radius-md)',
          marginBottom: '24px',
          fontSize: '0.85rem',
          color: 'var(--text-secondary)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
        }}
      >
        <span style={{ fontSize: '1.1rem' }}>ℹ️</span>
        <div>
          Job seekers are <strong>never</strong> required to provide employer API credentials or third-party passwords. Automated applications to official ATS boards (such as Greenhouse) are unlocked once the employer organization authorizes our service. Visit the{' '}
          <a href="/integrations/coverage" style={{ color: 'var(--primary-dark)', fontWeight: 600 }}>
            Coverage & Employer Authorization Dashboard
          </a>{' '}
          to view authorized organizations or onboard employer partners.
        </div>
      </div>

      {/* SECTION: CANDIDATE JOB PLATFORM CONNECTIONS (LinkedIn & Naukri) */}
      <div className="card" style={{ marginBottom: '28px', borderLeft: '4px solid var(--primary)' }}>
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <PlugZap size={20} color="var(--primary)" />
              Candidate Job Platform Profiles (LinkedIn & Naukri.com)
            </div>
            <div className="card-subtitle">
              Connect your verified candidate profile URLs for cross-referencing and identity association.
            </div>
          </div>
        </div>

        {/* Security / Compliance Advisory */}
        <div
          style={{
            padding: '12px 16px',
            backgroundColor: '#eff6ff',
            border: '1px solid #bfdbfe',
            borderRadius: 'var(--radius-md)',
            marginBottom: '16px',
            fontSize: '0.82rem',
            color: '#1e40af',
            lineHeight: 1.5,
          }}
        >
          <strong>Platform Integration Transparency:</strong> Saving a public profile URL allows JobPilot AI to associate your verified professional links with candidate applications. A public URL alone does <em>not</em> grant private account access, feed extraction, or automated submission capabilities on these proprietary platforms. JobPilot AI adheres strictly to platform Terms of Service: we never ask for passwords, never bypass CAPTCHA/MFA, and never employ unauthorized scrapers or bot-based login impersonation.
        </div>

        {loadingPlatforms ? (
          <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)' }}>
            Loading platform connection statuses...
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {platformConnections.map((item) => (
              <div
                key={item.platformKey}
                style={{
                  padding: '16px',
                  border: '1px solid var(--border-light)',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: '#ffffff',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                  <div style={{ flex: '1 1 350px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <h4 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0 }}>{item.platformName}</h4>

                      {/* Accurate Account Connection Status Badge */}
                      {item.platformKey === 'linkedin' && connectingOAuth ? (
                        <span className="badge badge-warning" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <span className="spinner-border spinner-border-sm" role="status" style={{ width: '10px', height: '10px', border: '2px solid currentColor', borderRightColor: 'transparent', borderRadius: '50%', display: 'inline-block', animation: 'spin 1s linear infinite' }} />
                          Connecting...
                        </span>
                      ) : item.connectionStatus === 'connected' ? (
                        <span className="badge badge-success" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <CheckCircle2 size={12} /> Connected (OAuth 2.0 Verified)
                        </span>
                      ) : item.connectionStatus === 'connecting' ? (
                        <span className="badge badge-warning" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          Connecting...
                        </span>
                      ) : item.connectionStatus === 'connection_failed' ? (
                        <span className="badge badge-danger" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <AlertTriangle size={12} /> Connection Failed
                        </span>
                      ) : (
                        <span className="badge badge-neutral">Not Connected</span>
                      )}

                      {/* Profile URL Saved indicator (kept strictly distinct from Authenticated Connection) */}
                      {item.isProfileUrlSaved && (
                        <span className="badge" style={{ backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', fontSize: '0.72rem' }}>
                          Profile URL Saved (Reference Only)
                        </span>
                      )}

                      <span className="badge badge-warning" style={{ fontSize: '0.7rem' }}>
                        API Gated (Enterprise Authorization Required)
                      </span>
                    </div>

                    <div style={{ marginTop: '8px', fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                      {item.isProfileUrlSaved ? (
                        <div style={{ wordBreak: 'break-all' }}>
                          <strong>Saved Profile:</strong>{' '}
                          <a href={item.profileUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--primary-dark)', textDecoration: 'underline' }}>
                            {item.profileUrl}
                          </a>
                        </div>
                      ) : (
                        <div>No profile URL saved. Click below to connect your profile URL.</div>
                      )}
                    </div>

                    {/* Status Notice & Setup Requirement Explanation */}
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '6px', lineHeight: 1.4 }}>
                      {item.statusNotice}
                    </div>

                    <details style={{ marginTop: '8px', fontSize: '0.76rem', color: '#475569', cursor: 'pointer' }}>
                      <summary style={{ fontWeight: 600, color: 'var(--primary-dark)' }}>
                        Official Integration & API Requirements
                      </summary>
                      <p style={{ marginTop: '4px', paddingLeft: '8px', borderLeft: '2px solid #cbd5e1' }}>
                        {item.officialApiRequirements}
                      </p>
                    </details>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {item.platformKey === 'naukri' && (
                      naukriAgentStatus?.isConnected ? (
                        <>
                          <button
                            onClick={() => setShowNaukriModal(true)}
                            className="btn btn-secondary btn-sm"
                          >
                            Update Credentials
                          </button>
                          <button
                            onClick={handleDisconnectNaukri}
                            className="btn btn-danger btn-sm"
                          >
                            Disconnect
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => setShowNaukriModal(true)}
                          className="btn btn-primary btn-sm"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        >
                          <Key size={14} /> Connect Naukri Account
                        </button>
                      )
                    )}
                    {item.platformKey === 'linkedin' && (
                      <button
                        onClick={async () => {
                          try {
                            const res = await api.get('/integrations/platforms/linkedin/oauth/initiate');
                            if (res.data?.authUrl) {
                              window.location.href = res.data.authUrl;
                            }
                          } catch (err) {
                            addToast(err.response?.data?.message || 'LinkedIn OAuth credentials required in server environment.', 'error');
                          }
                        }}
                        className="btn btn-secondary btn-sm"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        <ExternalLink size={14} /> Connect LinkedIn (OAuth 2.0)
                      </button>
                    )}
                    {item.isProfileUrlSaved ? (
                      <>
                        <button
                          onClick={() => {
                            setEditingPlatform(item);
                            setProfileUrlInput(item.profileUrl);
                          }}
                          className="btn btn-secondary btn-sm"
                        >
                          Edit URL
                        </button>
                        <button
                          onClick={() => handleDisconnectPlatform(item.platformKey)}
                          className="btn btn-danger btn-sm"
                        >
                          Disconnect
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => {
                          setEditingPlatform(item);
                          setProfileUrlInput('');
                        }}
                        className="btn btn-primary btn-sm"
                      >
                        Connect Profile URL
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '14px', color: 'var(--text-main)' }}>
        Authorized ATS Job Boards & Career Feed Providers
      </h3>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {integrations.map((item) => {
          const isGreenhouse = item.providerKey === 'greenhouse';
          const isDiscoveryActive = isGreenhouse && (item.isDiscoveryConnected || item.boardToken);

          return (
            <div key={item.providerKey} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
                <div style={{ flex: '1 1 450px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0 }}>{item.providerName}</h3>

                    {isGreenhouse ? (
                      <>
                        <span className={`badge ${isDiscoveryActive ? 'badge-success' : 'badge-neutral'}`}>
                          {isDiscoveryActive ? `Public Discovery: Active (${item.boardToken})` : 'Discovery: Not Configured'}
                        </span>
                        <span className={`badge ${item.submissionStatus === 'connected' ? 'badge-success' : 'badge-warning'}`}>
                          {item.submissionStatus === 'connected' ? 'Direct Apply: Authorized' : 'Direct Apply: Employer Key Required'}
                        </span>
                      </>
                    ) : (
                      <span className={`badge ${item.isConnected ? 'badge-success' : 'badge-neutral'}`}>
                        {item.isConnected ? 'Connected & Verified' : 'Not Connected'}
                      </span>
                    )}
                  </div>

                  {/* Capabilities List */}
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
                    {(item.capabilities || []).map((cap, idx) => (
                      <span key={idx} className="badge badge-neutral" style={{ fontSize: '0.72rem' }}>
                        {cap}
                      </span>
                    ))}
                  </div>

                  {/* Separation of Concerns Description for Greenhouse */}
                  {isGreenhouse && (
                    <div
                      style={{
                        marginTop: '10px',
                        padding: '10px 14px',
                        backgroundColor: '#f8fafc',
                        border: '1px solid var(--border-light)',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '0.78rem',
                        lineHeight: 1.45,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <div>
                        <strong>1. Public Job Discovery:</strong> Fetches published openings directly from Greenhouse Job Board API using the public board token (e.g. <code>stripe</code>, <code>mongodb</code>). <em>No API key is required.</em>
                      </div>
                      <div style={{ marginTop: '4px' }}>
                        <strong>2. Direct Candidate Submission:</strong> Strictly locked unless an employer explicitly configures authorized Job Board API keys. Public board tokens never grant submission authority.
                      </div>
                    </div>
                  )}

                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '8px' }}>
                    {item.isConnected || isDiscoveryActive ? (
                      <span>Last synchronized: {item.lastSyncAt ? new Date(item.lastSyncAt).toLocaleString() : 'Just now'}</span>
                    ) : (
                      <span>Configure a public board token (or credentials) to enable live synchronization.</span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {(item.isConnected || isDiscoveryActive) && (
                    <button
                      onClick={() => handleTriggerSync(item.providerKey)}
                      className="btn btn-secondary btn-sm"
                      title="Sync jobs from this provider immediately"
                    >
                      Sync Now
                    </button>
                  )}
                  {item.isConnected || isDiscoveryActive ? (
                    <>
                      <button
                        onClick={() => {
                          setSelectedProvider(item);
                          setBoardTokenInput(item.boardToken || '');
                          setApiKeyInput('');
                        }}
                        className="btn btn-secondary btn-sm"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDisconnect(item.providerKey)}
                        className="btn btn-danger btn-sm"
                      >
                        Disconnect
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => {
                        setSelectedProvider(item);
                        setBoardTokenInput(item.providerKey === 'greenhouse' ? 'stripe' : '');
                        setApiKeyInput('');
                      }}
                      className="btn btn-primary btn-sm"
                    >
                      <Key size={14} /> Configure & Connect
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Naukri Connect & Credentials Modal */}
      {showNaukriModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowNaukriModal(false)}
        >
          <div
            className="card"
            style={{
              maxWidth: '520px',
              width: '100%',
              backgroundColor: 'var(--bg-card)',
              boxShadow: 'var(--shadow-floating)',
              maxHeight: '90vh',
              overflowY: 'auto'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                Connect Your Naukri.com Account
              </h3>
              <button
                onClick={() => setShowNaukriModal(false)}
                className="btn btn-secondary btn-sm"
                style={{ padding: '4px 8px' }}
                aria-label="Close dialog"
              >
                ✕
              </button>
            </div>

            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '16px', lineHeight: 1.5 }}>
              Your credentials are encrypted with <strong>AES-256-GCM</strong> on the backend and used exclusively to authenticate your isolated job application agent. They are never shared, logged, or exposed in API responses.
            </div>

            <form onSubmit={handleSaveNaukriCredentials}>
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}>
                  Naukri User ID / Email Address <span style={{ color: 'var(--danger)' }}>*</span>
                </label>
                <input
                  type="text"
                  required
                  value={naukriUsername}
                  onChange={(e) => setNaukriUsername(e.target.value)}
                  placeholder="e.g. your.email@example.com"
                  className="input-field"
                  style={{ width: '100%' }}
                />
              </div>

              <div style={{ marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 600, margin: 0 }}>
                    Naukri Password <span style={{ color: 'var(--danger)' }}>*</span>
                  </label>
                  <a
                    href="https://www.naukri.com/nlogin/forgot-password"
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: '0.78rem', color: 'var(--primary)', textDecoration: 'underline' }}
                  >
                    Forgot Password? (Official Naukri Recovery)
                  </a>
                </div>
                <input
                  type="password"
                  required
                  value={naukriPassword}
                  onChange={(e) => setNaukriPassword(e.target.value)}
                  placeholder="Enter your Naukri password"
                  className="input-field"
                  style={{ width: '100%' }}
                />
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Forgot password uses Naukri's official password recovery portal. Reconnect your account here after resetting.
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setShowNaukriModal(false)}
                  className="btn btn-secondary btn-sm"
                  disabled={savingNaukri}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={savingNaukri}
                >
                  {savingNaukri ? 'Encrypting & Connecting...' : 'Save & Connect Credential'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Connect Modal */}
      {selectedProvider && (
        <div
          className="modal-overlay"
          onClick={() => {
            setSelectedProvider(null);
            setBoardTokenInput('');
            setApiKeyInput('');
          }}
        >
          <div className="card" style={{ width: '100%', maxWidth: '500px', maxHeight: '90vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <div>
                <div className="card-title">Configure {selectedProvider.providerName}</div>
                <div className="card-subtitle">
                  {selectedProvider.providerKey === 'greenhouse'
                    ? 'Configure public board token for job discovery (no API key needed)'
                    : 'Enter your official API credentials'}
                </div>
              </div>
            </div>

            <form onSubmit={handleConnect} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {selectedProvider.providerKey === 'greenhouse' ? (
                <>
                  <div className="form-group">
                    <label className="form-label">Greenhouse Public Board Token / Slug</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. stripe, mongodb, datadog, figma"
                      value={boardTokenInput}
                      onChange={(e) => setBoardTokenInput(e.target.value)}
                      autoFocus
                    />
                    <div className="form-hint" style={{ marginTop: '4px', lineHeight: 1.4 }}>
                      <strong>Public Job Discovery:</strong> This slug allows JobPilot AI to fetch real, live published vacancies from Greenhouse's public read-only API. <em>No API key required.</em>
                    </div>
                  </div>

                  <div className="form-group" style={{ paddingTop: '8px', borderTop: '1px dashed var(--border-light)' }}>
                    <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Employer Job Board API Key</span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>(Optional - Employers Only)</span>
                    </label>
                    <input
                      type="password"
                      className="form-input"
                      placeholder="Leave blank for public discovery only..."
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                    />
                    <div className="form-hint" style={{ marginTop: '4px', lineHeight: 1.4 }}>
                      Only employer organizations with a Greenhouse Dev Center partner agreement possess this key. Leaving this blank leaves direct submission disabled.
                    </div>
                  </div>
                </>
              ) : (
                <div className="form-group">
                  <label className="form-label">API Key or Token</label>
                  <input
                    type="password"
                    className="form-input"
                    placeholder="Paste provider API key..."
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    autoFocus
                  />
                  <div className="form-hint">
                    JobPilot AI keeps credentials securely encrypted on the backend and never exposes raw secrets to the browser.
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProvider(null);
                    setBoardTokenInput('');
                    setApiKeyInput('');
                  }}
                  className="btn btn-secondary btn-sm"
                >
                  Cancel
                </button>
                <button type="submit" disabled={connecting} className="btn btn-primary btn-sm">
                  {connecting ? 'Verifying & Connecting...' : (selectedProvider.providerKey === 'greenhouse' ? 'Connect Public Board' : 'Save & Verify')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Connect Platform Profile URL Modal */}
      {editingPlatform && (
        <div
          className="modal-overlay"
          onClick={() => setEditingPlatform(null)}
        >
          <div className="card" style={{ width: '100%', maxWidth: '520px', maxHeight: '90vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <div>
                <div className="card-title">Connect {editingPlatform.platformName}</div>
                <div className="card-subtitle">
                  Associate your public candidate profile with your JobPilot account
                </div>
              </div>
            </div>

            <form onSubmit={handleSavePlatform} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">Profile Public URL</label>
                <input
                  type="url"
                  className="form-input"
                  placeholder={`e.g. ${editingPlatform.exampleUrl}`}
                  value={profileUrlInput}
                  onChange={(e) => setProfileUrlInput(e.target.value)}
                  autoFocus
                  required
                />
                <div className="form-hint" style={{ marginTop: '6px', lineHeight: 1.4 }}>
                  <strong>Important Security & Ethics Notice:</strong> Enter your public profile URL only. Never enter your password or login credentials. Saving a profile URL does <em>not</em> authorize private account scraping or automatic submissions on {editingPlatform.platformName}.
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => {
                    setEditingPlatform(null);
                    setProfileUrlInput('');
                  }}
                  className="btn btn-secondary btn-sm"
                >
                  Cancel
                </button>
                <button type="submit" disabled={savingPlatform} className="btn btn-primary btn-sm">
                  {savingPlatform ? 'Validating & Saving...' : 'Save Profile URL'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Integrations;

