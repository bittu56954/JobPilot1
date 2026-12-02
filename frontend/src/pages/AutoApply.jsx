import React, { useState, useEffect } from 'react';
import {
  Zap,
  ShieldAlert,
  Play,
  Pause,
  AlertTriangle,
  CheckCircle2,
  Sliders,
  Clock,
  Layers,
  FileCheck,
  Key,
  Calendar,
  Power,
  Eye,
  EyeOff,
  ExternalLink
} from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const AutoApply = () => {
  const { addToast } = useToast();
  const [settings, setSettings] = useState(null);
  const [runs, setRuns] = useState([]);
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [runningCycle, setRunningCycle] = useState(false);

  // Form fields
  const [connectorStatus, setConnectorStatus] = useState(null);
  const [mode, setMode] = useState('approval');
  const [preferredJobTitles, setPreferredJobTitles] = useState('');
  const [allowedSources, setAllowedSources] = useState([]);
  const [minMatchScore, setMinMatchScore] = useState(65);
  const [dailyLimit, setDailyLimit] = useState(10);
  const [maxPerCompany, setMaxPerCompany] = useState(2);

  // Candidate Profile (Notice period, salaries, work authorization for screening questions)
  const [candidateProfile, setCandidateProfile] = useState({
    noticePeriodText: '30 Days',
    currentSalary: 600000,
    expectedSalary: 1200000,
    currency: 'INR',
    currentLocation: 'Bangalore, India',
    willingToRelocate: true,
    workAuthorization: 'Authorized to work indefinitely in India',
    totalExperienceYears: 3,
  });
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Naukri Dynamic Credentials & Scheduling Controls
  const [naukriAgentStatus, setNaukriAgentStatus] = useState(null);
  const [showNaukriCredModal, setShowNaukriCredModal] = useState(false);
  const [naukriUsername, setNaukriUsername] = useState('');
  const [naukriPassword, setNaukriPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [savingNaukriCred, setSavingNaukriCred] = useState(false);
  const [naukriCredError, setNaukriCredError] = useState(null);
  const [naukriChallengeActive, setNaukriChallengeActive] = useState(false);
  const [challengeImage, setChallengeImage] = useState(null);
  const [challengeSize, setChallengeSize] = useState({ width: 1280, height: 850 });
  const [challengeOtpInput, setChallengeOtpInput] = useState('');
  const [sendingChallengeAction, setSendingChallengeAction] = useState(false);
  const [togglingNaukri, setTogglingNaukri] = useState(false);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const [res, queueRes, profileRes, naukriRes] = await Promise.all([
        api.get('/automation/settings'),
        api.get('/automation/queue'),
        api.get('/naukri/candidate-profile').catch(() => ({ data: { success: false } })),
        api.get('/naukri/status').catch(() => ({ data: { success: false } }))
      ]);

      if (res.data.success) {
        setSettings(res.data.settings);
        setRuns(res.data.runs);
        setConnectorStatus(res.data.connectorStatus || null);
        setMode(res.data.settings.mode || 'approval');
        setMinMatchScore(res.data.settings.minMatchScore || 65);
        setDailyLimit(res.data.settings.dailyLimit || 10);
        setMaxPerCompany(res.data.settings.maxPerCompany || 2);
        setPreferredJobTitles((res.data.settings.preferredJobTitles || []).join(', '));
        setAllowedSources(res.data.settings.allowedSources || []);
      }
      if (queueRes.data.success) {
        setQueue(queueRes.data.queue);
      }
      if (profileRes?.data?.success && profileRes.data.profile) {
        setCandidateProfile((prev) => ({ ...prev, ...profileRes.data.profile }));
      }
      if (naukriRes?.data?.success && naukriRes.data.status) {
        setNaukriAgentStatus(naukriRes.data.status);
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  // Live status polling: Keep Agent Status and Connection state synchronized in real-time
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const naukriRes = await api.get('/naukri/status');
        if (naukriRes?.data?.success && naukriRes.data.status) {
          const newStatus = naukriRes.data.status;
          setNaukriAgentStatus(newStatus);

          // If currently waiting for modal verification to complete:
          if (savingNaukriCred || showNaukriCredModal) {
            if (newStatus.authorizationStatus === 'connected' || newStatus.isConnected) {
              if (savingNaukriCred || naukriChallengeActive) {
                setSavingNaukriCred(false);
                setNaukriChallengeActive(false);
                setChallengeImage(null);
                setChallengeOtpInput('');
                setShowNaukriCredModal(false);
                setNaukriCredError(null);
                setNaukriUsername('');
                setNaukriPassword('');
                addToast('Naukri Account Connected Successfully', 'success');
                fetchSettings();
              }
            } else if (newStatus.authorizationStatus === 'challenge_required' || newStatus.isChallengeActive) {
              setNaukriChallengeActive(true);
              setNaukriCredError(null);
            } else if (newStatus.authorizationStatus === 'connection_failed' && savingNaukriCred) {
              setSavingNaukriCred(false);
              setNaukriChallengeActive(false);
              setChallengeImage(null);
              const errMsg = newStatus.statusNotice || 'Invalid credential, pls try again';
              setNaukriCredError(errMsg);
              addToast(errMsg, 'error');
            }
          }

          // If status transitioned to connected, refresh settings to activate Start Auto-Apply button
          if (newStatus.isConnected && !naukriAgentStatus?.isConnected) {
            fetchSettings();
          }
        }
      } catch (_) { }
    }, savingNaukriCred ? 1200 : 2500);

    return () => clearInterval(interval);
  }, [savingNaukriCred, showNaukriCredModal, naukriChallengeActive, naukriAgentStatus?.isConnected]);

  // Live Browser Viewport Relay when CAPTCHA / OTP challenge is active in cloud headless session
  useEffect(() => {
    if (!showNaukriCredModal || !naukriChallengeActive) return;

    let cancelled = false;
    const fetchFrame = async () => {
      try {
        const res = await api.get('/naukri/challenge-screen');
        if (!cancelled && res.data?.success && res.data.image) {
          setChallengeImage(res.data.image);
          if (res.data.width && res.data.height) {
            setChallengeSize({ width: res.data.width, height: res.data.height });
          }
        }
      } catch (_) { }
    };

    fetchFrame();
    const frameInterval = setInterval(fetchFrame, 1000);
    return () => {
      cancelled = true;
      clearInterval(frameInterval);
    };
  }, [showNaukriCredModal, naukriChallengeActive]);

  const handleToggleMaster = async () => {
    if (!settings) return;
    const nextState = !settings.isEnabled;

    if (nextState) {
      const confirmed = window.confirm(
        'Confirm Consent: Enable JobPilot Auto-Apply? Applications will be submitted according to your configured mode and strict safety boundaries.'
      );
      if (!confirmed) return;
    }

    try {
      const res = await api.post('/automation/toggle', { isEnabled: nextState });
      if (res.data.success) {
        setSettings(res.data.settings);
        addToast(res.data.message, nextState ? 'success' : 'info');
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    try {
      const titlesArray = preferredJobTitles
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const res = await api.put('/automation/settings', {
        mode,
        minMatchScore: Number(minMatchScore),
        dailyLimit: Number(dailyLimit),
        maxPerCompany: Number(maxPerCompany),
        preferredJobTitles: titlesArray,
      });

      if (res.data.success) {
        setSettings(res.data.settings);
        addToast('Automation configuration updated successfully!', 'success');
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleTriggerCycle = async () => {
    setRunningCycle(true);
    try {
      const res = await api.post('/automation/run-cycle');
      if (res.data.success) {
        addToast(res.data.message, 'success');
        fetchSettings();
      }
    } catch (err) {
      addToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setRunningCycle(false);
    }
  };

  const handleApprove = async (id) => {
    try {
      const res = await api.post(`/automation/queue/${id}/approve`);
      if (res.data.success) {
        addToast(res.data.message, 'success');
        fetchSettings();
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleReject = async (id) => {
    try {
      const res = await api.post(`/automation/queue/${id}/reject`);
      if (res.data.success) {
        addToast(res.data.message, 'info');
        fetchSettings();
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleBulkApprove = async () => {
    try {
      const res = await api.post('/automation/queue/bulk-approve');
      if (res.data.success) {
        addToast(res.data.message, 'success');
        fetchSettings();
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleCancelNaukriModal = async () => {
    if (savingNaukriCred || naukriChallengeActive) {
      try {
        await api.post('/naukri/cancel-connect');
      } catch (_) { }
    }
    setSavingNaukriCred(false);
    setNaukriChallengeActive(false);
    setChallengeImage(null);
    setChallengeOtpInput('');
    setShowNaukriCredModal(false);
  };

  const handleChallengeViewportClick = async (e) => {
    if (sendingChallengeAction || !challengeImage) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const scaleX = challengeSize.width / rect.width;
    const scaleY = challengeSize.height / rect.height;
    const x = Math.round((e.clientX - rect.left) * scaleX);
    const y = Math.round((e.clientY - rect.top) * scaleY);

    setSendingChallengeAction(true);
    try {
      const res = await api.post('/naukri/challenge-action', { type: 'click', x, y });
      if (res.data?.success && res.data.image) {
        setChallengeImage(res.data.image);
      }
    } catch (_) {
    } finally {
      setSendingChallengeAction(false);
    }
  };

  const handleChallengeSendText = async () => {
    if (!challengeOtpInput.trim() || sendingChallengeAction) return;
    setSendingChallengeAction(true);
    try {
      const res = await api.post('/naukri/challenge-action', { type: 'type', text: challengeOtpInput.trim() });
      setChallengeOtpInput('');
      if (res.data?.success && res.data.image) {
        setChallengeImage(res.data.image);
      }
    } catch (_) {
    } finally {
      setSendingChallengeAction(false);
    }
  };

  const handleSaveNaukriCredentials = async (e) => {
    e.preventDefault();
    if (savingNaukriCred) return; // Prevent duplicate clicks

    if (!naukriUsername.trim() || !naukriPassword) {
      addToast('Please provide both your Naukri User ID / Email and Password.', 'error');
      return;
    }

    setNaukriCredError(null);
    setNaukriChallengeActive(false);
    setChallengeImage(null);
    setSavingNaukriCred(true);
    addToast('Connecting to Naukri.com... Please complete CAPTCHA/OTP in Chrome if prompted.', 'info');

    try {
      // Backend validates input, stores encrypted credentials, launches visible Chrome,
      // and begins the authentication process asynchronously without timing out.
      const res = await api.post('/naukri/credentials', {
        username: naukriUsername.trim(),
        password: naukriPassword,
      });

      if (res.data?.success) {
        if (res.data.status === 'connecting') {
          // Keep modal in Connecting state while live polling monitors background progress
          setNaukriCredError(null);
        } else {
          addToast(res.data.message || 'Naukri Account Connected Successfully', 'success');
          setNaukriCredError(null);
          setShowNaukriCredModal(false);
          setNaukriUsername('');
          setNaukriPassword('');
          setSavingNaukriCred(false);
          fetchSettings();
        }
      } else {
        const errorData = res.data;
        const errorMsg = errorData?.isInvalidCredentials
          ? 'Invalid credential, pls try again'
          : (errorData?.message || 'Invalid credential, pls try again');
        setNaukriCredError(errorMsg);
        addToast(errorMsg, 'error');
        setSavingNaukriCred(false);
      }
    } catch (err) {
      console.error('Save credentials error:', err);
      const data = err.response?.data;
      const isInvalid = data?.isInvalidCredentials || /invalid/i.test(data?.message || '');
      const errorMsg = isInvalid
        ? 'Invalid credential, pls try again'
        : (data?.message || err.message || 'Invalid credential, pls try again');
      setNaukriCredError(errorMsg);
      addToast(errorMsg, 'error');
      setSavingNaukriCred(false);
    }
  };

  const handleDisconnectNaukri = async () => {
    if (!window.confirm('Disconnect your Naukri.com account? Your saved credentials will be permanently erased.')) return;
    try {
      const res = await api.post('/naukri/disconnect');
      if (res.data?.success) {
        addToast('Naukri account disconnected successfully.', 'info');
        fetchSettings();
      }
    } catch (err) {
      addToast(err.response?.data?.message || err.message, 'error');
    }
  };

  const handleToggleNaukriAutomation = async (enabled) => {
    setTogglingNaukri(true);
    try {
      if (!enabled) {
        // Optimistically update UI so button immediately changes to "Start Auto-Apply"
        setSettings((prev) => (prev ? { ...prev, naukriEnabled: false, automationStatus: 'Stopped' } : prev));
        // Explicitly halt active Chrome agent session
        try {
          await api.post('/naukri/stop');
        } catch (_) { }
      } else {
        setSettings((prev) => (prev ? { ...prev, naukriEnabled: true, automationStatus: 'Running' } : prev));
      }

      const res = await api.post('/naukri/toggle', {
        naukriEnabled: enabled,
        naukriScheduleEnabled: false,
      });
      if (res.data?.success) {
        addToast(enabled ? 'Naukri Auto-Apply started (5-Hour Session Active).' : 'Naukri Auto-Apply stopped immediately.', 'success');
        fetchSettings();
      }
    } catch (err) {
      addToast(err.response?.data?.message || err.message, 'error');
      fetchSettings();
    } finally {
      setTogglingNaukri(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Auto-Apply Automation"
        description="Configure safe and controlled automated job submissions with deterministic eligibility verification and rate limits."
        actions={
          <button
            onClick={handleTriggerCycle}
            disabled={runningCycle || !settings?.isEnabled}
            className="btn btn-primary btn-sm"
            title={!settings?.isEnabled ? 'Turn Master Switch ON first' : ''}
          >
            <Play size={14} /> {runningCycle ? 'Executing Cycle...' : 'Run Automation Cycle Now'}
          </button>
        }
      />

      {/* Safety Notice & Master Switch Banner */}
      <div
        className="card"
        style={{
          marginBottom: '24px',
          borderLeft: `4px solid ${settings?.isEnabled ? 'var(--primary)' : 'var(--border-subtle)'}`,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800 }}>Master Automation Switch</h3>
              <span className={`badge ${settings?.isEnabled ? 'badge-success' : 'badge-neutral'}`}>
                {settings?.isEnabled ? 'ACTIVE / RUNNING' : 'SYSTEM OFF (SAFE)'}
              </span>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '4px', maxWidth: '650px' }}>
              {settings?.isEnabled
                ? 'Automation engine is active. Submissions will be executed or queued according to your configured thresholds.'
                : 'Auto-Apply is turned OFF by default for compliance and user control. No automated applications will be submitted.'}
            </p>
          </div>

          <div>
            <button
              onClick={handleToggleMaster}
              className={`btn ${settings?.isEnabled ? 'btn-danger' : 'btn-primary'}`}
              style={{ minWidth: '160px' }}
            >
              {settings?.isEnabled ? <Pause size={16} /> : <Play size={16} />}
              {settings?.isEnabled ? 'Disable Automation' : 'Turn Auto-Apply ON'}
            </button>
          </div>
        </div>
      </div>

      <div className="grid-cols-3">
        {/* Left Column: Automation Rules & Settings */}
        <div style={{ gridColumn: 'span 2' }}>
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Automation Control Rules</div>
                <div className="card-subtitle">Define mode, match requirements, and safety throttles</div>
              </div>
            </div>

            <form onSubmit={handleSaveConfig} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Mode Selection */}
              <div>
                <label className="form-label">Application Review Mode</label>
                <div className="autoapply-mode-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px' }}>
                  <div
                    onClick={() => setMode('approval')}
                    style={{
                      padding: '14px',
                      borderRadius: 'var(--radius-md)',
                      border: mode === 'approval' ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                      backgroundColor: mode === 'approval' ? 'var(--primary-light)' : '#ffffff',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)' }}>
                      Approval Mode (Recommended)
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                      Eligible matching jobs are verified and placed in the Approval queue for your 1-click confirmation.
                    </div>
                  </div>

                  <div
                    onClick={() => setMode('automatic')}
                    style={{
                      padding: '14px',
                      borderRadius: 'var(--radius-md)',
                      border: mode === 'automatic' ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                      backgroundColor: mode === 'automatic' ? 'var(--primary-light)' : '#ffffff',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)' }}>
                      Direct Automatic Mode
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                      Automatically submits to verified jobs that exceed the minimum score and satisfy all hard requirements.
                    </div>
                  </div>
                </div>
              </div>

              {/* Connector Validation Card - Distinct Discovery vs Submission Capabilities */}
              {connectorStatus && (
                <div
                  style={{
                    padding: '14px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: '#f8fafc',
                    border: '1px solid var(--border-light)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-main)' }}>
                      Active ATS Connector: {connectorStatus.providerName}
                    </div>
                    <span className={`badge ${connectorStatus.isTestMode ? 'badge-info' : 'badge-neutral'}`}>
                      {connectorStatus.isTestMode ? 'Sandbox / Test Mode Active' : 'Official Greenhouse API'}
                    </span>
                  </div>

                  {/* Capability 1: Public Job Discovery */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 'var(--radius-sm)' }}>
                    <div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#166534' }}>
                        Public Job Discovery: {connectorStatus.isDiscoveryReady || connectorStatus.boardToken ? 'Operational (Active)' : 'Board Slug Needed'}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#15803d' }}>
                        {connectorStatus.boardToken ? `Configured Board: "${connectorStatus.boardToken}" • Official Read-Only GET (No API Key Required)` : 'Uses public company board token (e.g. stripe, mongodb) to discover live jobs.'}
                      </div>
                    </div>
                    <span className="badge badge-success" style={{ fontSize: '0.72rem' }}>
                      {connectorStatus.isDiscoveryReady || connectorStatus.boardToken ? 'Ready' : 'Public'}
                    </span>
                  </div>

                  {/* Capability 2: Automated Application Submission */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', backgroundColor: connectorStatus.isSubmissionReady ? '#f0fdf4' : '#fffbeb', border: `1px solid ${connectorStatus.isSubmissionReady ? '#bbf7d0' : '#fef3c7'}`, borderRadius: 'var(--radius-sm)' }}>
                    <div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 600, color: connectorStatus.isSubmissionReady ? '#166534' : '#92400e' }}>
                        Automated Direct Submission: {connectorStatus.isSubmissionReady ? 'Active' : 'Locked (Employer Authorization Required)'}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: connectorStatus.isSubmissionReady ? '#15803d' : '#b45309' }}>
                        {connectorStatus.isSubmissionReady
                          ? 'Authorized Job Board API credentials configured for direct candidate dispatch.'
                          : 'Candidate automatic application dispatch is safely disabled until an employer provides authorized Job Board API keys. Jobs can be reviewed and manually applied.'}
                      </div>
                    </div>
                    <span className={`badge ${connectorStatus.isSubmissionReady ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: '0.72rem' }}>
                      {connectorStatus.isSubmissionReady ? 'Authorized' : 'Employer Key Required'}
                    </span>
                  </div>
                </div>
              )}

              {/* Thresholds */}
              <div className="autoapply-thresholds-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Min Match Score (%)</label>
                  <input
                    type="number"
                    min="50"
                    max="100"
                    className="form-input"
                    value={minMatchScore}
                    onChange={(e) => setMinMatchScore(e.target.value)}
                  />
                  <div className="form-hint">Default is 65% for high-relevance matches.</div>
                </div>

                <div className="form-group">
                  <label className="form-label">Daily Limit</label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    className="form-input"
                    value={dailyLimit}
                    onChange={(e) => setDailyLimit(e.target.value)}
                  />
                  <div className="form-hint">Max submissions allowed per day.</div>
                </div>

                <div className="form-group">
                  <label className="form-label">Max Apps Per Company</label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    className="form-input"
                    value={maxPerCompany}
                    onChange={(e) => setMaxPerCompany(e.target.value)}
                  />
                  <div className="form-hint">Prevents spamming single employers.</div>
                </div>
              </div>

              {/* Preferred Job Titles */}
              <div className="form-group">
                <label className="form-label">Target Job Titles (Optional Filter)</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Software Engineer, Full Stack Developer, Frontend React Developer"
                  value={preferredJobTitles}
                  onChange={(e) => setPreferredJobTitles(e.target.value)}
                />
                <div className="form-hint">Comma-separated job titles you want the auto-apply engine to focus on.</div>
              </div>

              <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
                Save Configuration
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Execution History & Approval Queue */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Pending Approval Queue Card */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <div className="card-title">Approval Queue ({queue.length})</div>
              {queue.length > 0 && (
                <button onClick={handleBulkApprove} className="btn btn-primary btn-sm" style={{ fontSize: '0.75rem', padding: '3px 8px' }}>
                  Bulk Approve All
                </button>
              )}
            </div>

            {queue.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '16px', color: 'var(--text-muted)', fontSize: '0.825rem' }}>
                No applications currently waiting for manual approval.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {queue.map((item) => (
                  <div
                    key={item._id}
                    style={{
                      padding: '12px',
                      backgroundColor: 'var(--bg-secondary)',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '0.8rem',
                      borderLeft: '3px solid var(--primary)',
                    }}
                  >
                    <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{item.jobId?.title}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      {item.jobId?.company} • Match: <span style={{ fontWeight: 700, color: 'var(--primary)' }}>{item.matchScore}%</span>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                      <button
                        onClick={() => handleApprove(item._id)}
                        className="btn btn-primary btn-sm"
                        style={{ fontSize: '0.72rem', padding: '2px 8px' }}
                      >
                        Approve & Apply
                      </button>
                      <button
                        onClick={() => handleReject(item._id)}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.72rem', padding: '2px 8px' }}
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Naukri.com Dynamic Automation & Credentials Card */}
          <div className="card" style={{ borderLeft: `4px solid ${naukriAgentStatus?.isConnected ? 'var(--primary)' : 'var(--warning-border)'}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Zap size={16} color="var(--primary)" /> Naukri Automation Agent
              </div>
              <span className={`badge ${naukriAgentStatus?.isConnected ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: '0.72rem' }}>
                {naukriAgentStatus?.isConnected ? `Connected (${naukriAgentStatus.accountIdentifier})` : 'Credentials Needed'}
              </span>
            </div>

            {/* Manual On-Demand Notice */}
            <div
              style={{
                backgroundColor: 'var(--bg-secondary)',
                border: '1px solid var(--border-light)',
                borderRadius: 'var(--radius-sm)',
                padding: '10px 12px',
                marginBottom: '12px',
                fontSize: '0.78rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '4px' }}>
                <Power size={14} color="var(--primary)" /> Manual Start Automation Controlled
              </div>
              <p style={{ color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
                Connecting credentials opens and verifies your live visible Chrome session. Job discovery, $\ge$65% matching, and applications only execute when you explicitly click <strong>Start Auto-Apply</strong>.
              </p>
            </div>

            <div style={{ marginBottom: '14px', fontSize: '0.8rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Automation Status:</span>
                <span className={`badge ${settings?.naukriEnabled ? 'badge-success' : 'badge-neutral'}`} style={{ fontSize: '0.72rem' }}>
                  {settings?.naukriEnabled ? 'AUTOMATION RUNNING' : 'STOPPED'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Target Role:</span>
                <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{naukriAgentStatus?.searchKeywords || 'React Developer'}</span>
              </div>
              {naukriAgentStatus?.statusNotice && (
                <div style={{ padding: '6px 10px', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)', marginBottom: '8px', fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                  <span style={{ fontWeight: 600 }}>Agent Status:</span> {naukriAgentStatus.statusNotice}
                </div>
              )}
              {naukriAgentStatus?.isConnected && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', padding: '10px 12px', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-light)' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 700 }}>
                      Logged in account
                    </span>
                    <strong style={{ color: 'var(--text-main)', fontSize: '0.85rem' }}>{naukriAgentStatus.accountIdentifier}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={handleDisconnectNaukri}
                    className="btn btn-danger btn-sm"
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      padding: '6px 12px',
                      minHeight: 'auto',
                      borderRadius: 'var(--radius-sm)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                    title="Logout and disconnect your Naukri account"
                  >
                    <Power size={13} />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>

            {/* Start / Stop and Manage Credentials Actions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                {settings?.naukriEnabled ? (
                  <button
                    type="button"
                    onClick={() => handleToggleNaukriAutomation(false)}
                    disabled={togglingNaukri}
                    className="btn btn-danger"
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      padding: '8px 14px'
                    }}
                  >
                    <Power size={16} /> Stop Auto-Apply
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (!naukriAgentStatus?.isConnected) {
                        setShowNaukriCredModal(true);
                        addToast('Please enter your Naukri credentials to log in and start auto-apply.', 'info');
                      } else {
                        handleToggleNaukriAutomation(true);
                      }
                    }}
                    disabled={togglingNaukri}
                    className="btn btn-primary"
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      padding: '8px 14px'
                    }}
                  >
                    <Play size={16} /> Start Auto-Apply
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowNaukriCredModal(true)}
                  className="btn btn-secondary"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    padding: '8px 14px'
                  }}
                  title="Configure your Naukri email and password"
                >
                  <Key size={15} /> Credential
                </button>
              </div>

              {!naukriAgentStatus?.isConnected && (
                <div style={{ fontSize: '0.75rem', color: 'var(--danger)', fontWeight: 600 }}>
                  * Please click "Credentials" to log in to your Naukri account before clicking Start Auto-Apply.
                </div>
              )}

              <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                <button
                  type="button"
                  onClick={() => setShowProfileModal(true)}
                  className="btn btn-secondary btn-sm"
                  style={{ flex: 1, fontSize: '0.72rem' }}
                >
                  <Sliders size={12} /> Screening Answers
                </button>
                <button
                  type="button"
                  disabled={!naukriAgentStatus?.isConnected}
                  onClick={async () => {
                    try {
                      addToast('Initiating 5-Hour Continuous Auto-Apply session...', 'info');
                      const res = await api.post('/naukri/toggle', {
                        naukriEnabled: true,
                      });
                      if (res.data.success) {
                        addToast(res.data.message || '5-Hour Continuous Auto-Apply started!', 'success');
                        fetchSettings();
                      }
                    } catch (err) {
                      addToast(err.response?.data?.message || err.message, 'error');
                    }
                  }}
                  className="btn btn-secondary btn-sm"
                  style={{ flex: 1, fontSize: '0.72rem' }}
                  title={!naukriAgentStatus?.isConnected ? 'Enter credentials first' : 'Start 5-Hour continuous background applications'}
                >
                  <Play size={12} /> Start 5-Hour Run
                </button>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-title" style={{ marginBottom: '14px' }}>Execution History</div>

            {loading ? (
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Loading history...</div>
            ) : runs.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                No automated cycles run yet.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {runs.map((run) => (
                  <div
                    key={run._id}
                    style={{
                      padding: '12px',
                      backgroundColor: 'var(--bg-secondary)',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '0.8rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                      <span>Run ID: {run._id.slice(-6)}</span>
                      <span className="badge badge-success" style={{ fontSize: '0.7rem' }}>
                        {run.status}
                      </span>
                    </div>
                    <div style={{ marginTop: '4px', color: 'var(--text-secondary)' }}>
                      {run.summary}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                      {new Date(run.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Candidate Profile Modal */}
      {showProfileModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowProfileModal(false)}
        >
          <div
            className="card"
            style={{ width: '100%', maxWidth: '540px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header">
              <div>
                <div className="card-title">Verified Candidate Profile Information</div>
                <div className="card-subtitle">
                  Configure facts that cannot reliably be inferred from a resume for dynamic question answering
                </div>
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingProfile(true);
                try {
                  const res = await api.put('/naukri/candidate-profile', candidateProfile);
                  if (res.data.success) {
                    addToast('Verified candidate profile updated successfully!', 'success');
                    setShowProfileModal(false);
                  }
                } catch (err) {
                  addToast(err.response?.data?.message || err.message, 'error');
                } finally {
                  setSavingProfile(false);
                }
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              <div className="form-group">
                <label className="form-label">Notice Period (e.g. 15 Days, 30 Days, Immediate)</label>
                <input
                  type="text"
                  className="form-input"
                  value={candidateProfile.noticePeriodText || ''}
                  onChange={(e) => setCandidateProfile({ ...candidateProfile, noticePeriodText: e.target.value })}
                  placeholder="e.g. 30 Days"
                />
              </div>

              <div className="responsive-two-col">
                <div className="form-group">
                  <label className="form-label">Current Salary (Annual INR)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={candidateProfile.currentSalary || 0}
                    onChange={(e) => setCandidateProfile({ ...candidateProfile, currentSalary: Number(e.target.value) })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Expected Salary (Annual INR)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={candidateProfile.expectedSalary || 0}
                    onChange={(e) => setCandidateProfile({ ...candidateProfile, expectedSalary: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Current Location</label>
                <input
                  type="text"
                  className="form-input"
                  value={candidateProfile.currentLocation || ''}
                  onChange={(e) => setCandidateProfile({ ...candidateProfile, currentLocation: e.target.value })}
                  placeholder="e.g. Bangalore, India"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Work Authorization Status</label>
                <input
                  type="text"
                  className="form-input"
                  value={candidateProfile.workAuthorization || ''}
                  onChange={(e) => setCandidateProfile({ ...candidateProfile, workAuthorization: e.target.value })}
                  placeholder="Authorized to work indefinitely in India"
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  id="relocateCheck"
                  checked={Boolean(candidateProfile.willingToRelocate)}
                  onChange={(e) => setCandidateProfile({ ...candidateProfile, willingToRelocate: e.target.checked })}
                />
                <label htmlFor="relocateCheck" style={{ fontSize: '0.85rem', cursor: 'pointer' }}>
                  Willing to relocate for relevant job openings
                </label>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  id="consentCheck"
                  checked={Boolean(candidateProfile.authorizedDeclarations)}
                  onChange={(e) => setCandidateProfile({ ...candidateProfile, authorizedDeclarations: e.target.checked })}
                />
                <label htmlFor="consentCheck" style={{ fontSize: '0.85rem', cursor: 'pointer' }}>
                  Pre-authorize truthful standard screening declarations (Yes/No questions)
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="btn btn-secondary btn-sm"
                >
                  Cancel
                </button>
                <button type="submit" disabled={savingProfile} className="btn btn-primary btn-sm">
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Naukri Connect & Credentials Modal */}
      {showNaukriCredModal && (
        <div
          className="modal-overlay"
          onClick={handleCancelNaukriModal}
        >
          <div
            className="card"
            style={{ width: '100%', maxWidth: naukriChallengeActive ? '740px' : '480px', maxHeight: '92vh', overflowY: 'auto', transition: 'max-width 0.2s ease' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div className="card-title">Connect Your Naukri.com Account</div>
                <div className="card-subtitle">
                  Enable automated job discovery & submission from your own Naukri profile
                </div>
              </div>
              <button
                onClick={handleCancelNaukriModal}
                className="btn btn-secondary btn-sm"
                style={{ padding: '4px 8px' }}
                aria-label="Close dialog"
              >
                ✕
              </button>
            </div>

            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '16px', lineHeight: 1.5 }}>
              Your credentials are AES-256-GCM encrypted on the backend. Each user runs inside an isolated browser session with their own credentials.
            </div>

            <div style={{ marginBottom: '14px', padding: '8px 12px', background: 'rgba(59, 130, 246, 0.08)', borderRadius: '6px', border: '1px solid rgba(59, 130, 246, 0.2)', fontSize: '0.82rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Official Portal:</span>
              <a
                href="https://www.naukri.com/nlogin/login"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'var(--primary)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'none' }}
              >
                Go to Naukri.com Login <ExternalLink size={13} />
              </a>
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
                    Forgot Password?
                  </a>
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={naukriPassword}
                    onChange={(e) => setNaukriPassword(e.target.value)}
                    placeholder="Enter your Naukri password"
                    className="input-field"
                    style={{ width: '100%', paddingRight: '40px' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: 'var(--text-muted)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '4px',
                    }}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {naukriChallengeActive && (
                <div
                  style={{
                    backgroundColor: 'rgba(245, 158, 11, 0.08)',
                    border: '1px solid rgba(245, 158, 11, 0.45)',
                    borderRadius: '8px',
                    padding: '12px',
                    marginBottom: '14px',
                  }}
                >
                  <div style={{ fontWeight: 600, fontSize: '0.86rem', color: '#f59e0b', marginBottom: '6px' }}>
                    Naukri Verification Required — Click directly on the CAPTCHA / browser screen below:
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                    {naukriAgentStatus?.statusNotice || 'Please complete the CAPTCHA or OTP shown on Naukri.com to finish connecting.'}
                  </div>
                  {challengeImage ? (
                    <div>
                      <div style={{ position: 'relative', borderRadius: '6px', overflow: 'hidden', border: '1px solid var(--border-color)', background: '#fff' }}>
                        <img
                          src={challengeImage}
                          alt="Live Naukri Verification Screen"
                          onClick={handleChallengeViewportClick}
                          style={{ width: '100%', height: 'auto', display: 'block', cursor: sendingChallengeAction ? 'wait' : 'pointer', userSelect: 'none' }}
                        />
                      </div>
                      <div style={{ display: 'flex', gap: '8px', marginTop: '8px', alignItems: 'center' }}>
                        <input
                          type="text"
                          className="input-field"
                          value={challengeOtpInput}
                          onChange={(e) => setChallengeOtpInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleChallengeSendText();
                            }
                          }}
                          placeholder="If OTP/text input is focused, type here..."
                          style={{ flex: 1, fontSize: '0.82rem', padding: '6px 10px' }}
                        />
                        <button
                          type="button"
                          onClick={handleChallengeSendText}
                          disabled={sendingChallengeAction || !challengeOtpInput.trim()}
                          className="btn btn-secondary btn-sm"
                        >
                          Send Text
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ padding: '24px', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      Loading live Naukri verification view...
                    </div>
                  )}
                </div>
              )}

              {savingNaukriCred && !naukriChallengeActive && (
                <div
                  style={{
                    backgroundColor: 'rgba(59, 130, 246, 0.08)',
                    border: '1px solid rgba(59, 130, 246, 0.3)',
                    borderRadius: '6px',
                    padding: '10px 12px',
                    marginBottom: '14px',
                    fontSize: '0.82rem',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.4,
                  }}
                >
                  <div style={{ fontWeight: 600, color: 'var(--primary)', marginBottom: '2px' }}>Live Verification Status:</div>
                  {naukriAgentStatus?.statusNotice || 'Opening Naukri.com login portal & verifying your credentials...'}
                </div>
              )}

              {naukriCredError && (
                <div
                  style={{
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid var(--danger)',
                    borderRadius: '6px',
                    padding: '10px 12px',
                    marginBottom: '14px',
                    fontSize: '0.82rem',
                    color: 'var(--danger)',
                    lineHeight: 1.4,
                  }}
                >
                  <div style={{ fontWeight: 600, marginBottom: '2px' }}>Connection Error:</div>
                  {naukriCredError}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px' }}>
                {naukriAgentStatus?.isConnected ? (
                  <button
                    type="button"
                    onClick={handleDisconnectNaukri}
                    className="btn btn-danger btn-sm"
                  >
                    Disconnect Account
                  </button>
                ) : <span />}

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={handleCancelNaukriModal}
                    className="btn btn-secondary btn-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={savingNaukriCred}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Play size={14} />
                    {savingNaukriCred ? 'Connecting & Verifying...' : 'Start Auto-Apply'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AutoApply;
