import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  Upload,
  RefreshCw,
  Play,
  FileText,
  CheckCircle2,
  Clock,
  ExternalLink,
  Building2,
  MapPin,
  Laptop,
  AlertCircle,
  HelpCircle,
  X,
  Bot,
  UserCheck,
  ShieldAlert,
  ShieldCheck
} from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const Dashboard = () => {
  const { user } = useAuth();
  const { addToast } = useToast();
  const fileInputRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [summary, setSummary] = useState(null);
  const [applications, setApplications] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [selectedAppForQA, setSelectedAppForQA] = useState(null);
  const [verifyingAppId, setVerifyingAppId] = useState(null);

  // Authoritative Application Verification Trigger
  const handleVerifyStatus = async (appId) => {
    setVerifyingAppId(appId);
    try {
      const res = await api.post(`/naukri/verify-application/${appId}`);
      if (res.data?.success) {
        addToast(res.data.message || `Application status verified: ${res.data.status}`, 'success');
        await fetchDashboardData();
      } else {
        addToast(res.data?.message || 'Verification unavailable from platform', 'warning');
      }
    } catch (err) {
      addToast(err.response?.data?.message || err.message || 'Failed to verify application status', 'error');
    } finally {
      setVerifyingAppId(null);
    }
  };

  // Fetch verified dashboard data, applications, and uploaded resumes
  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [sumRes, appRes, resRes] = await Promise.all([
        api.get('/dashboard/summary'),
        api.get('/applications'),
        api.get('/resumes'),
      ]);

      if (sumRes.data?.success) {
        setSummary(sumRes.data.summary);
      }
      if (appRes.data?.success) {
        setApplications(appRes.data.applications || []);
      }
      if (resRes.data?.success) {
        setResumes(resRes.data.resumes || []);
      }
    } catch (err) {
      addToast(err.response?.data?.message || err.message || 'Failed to load dashboard data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    // Auto-refresh dashboard metrics every 5 seconds while background agent applies
    const pollInterval = setInterval(() => {
      fetchDashboardData();
    }, 5000);
    return () => clearInterval(pollInterval);
  }, []);

  // Handle Resume Upload using existing backend endpoint /resumes/upload
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.match(/\.(pdf|docx|doc)$/i)) {
      addToast('Only PDF and DOCX files are supported.', 'error');
      return;
    }

    if (file.size <= 0) {
      addToast('The selected file is empty (0 bytes). Please select a valid resume.', 'error');
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      addToast('File size must be 50MB or smaller.', 'error');
      return;
    }

    const formData = new FormData();
    formData.append('resume', file);

    setUploading(true);
    try {
      const res = await api.post('/resumes/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success) {
        if (res.data?.autoApplyStarted) {
          addToast('Resume uploaded! AI Agent has automatically started 5-Hour Auto-Apply on Naukri.', 'success');
        } else {
          addToast('Resume uploaded and processed! Please connect your Naukri credentials to start Auto-Apply.', 'info');
        }
        await fetchDashboardData();
      } else {
        addToast(res.data?.message || 'Failed to upload resume', 'error');
      }
    } catch (err) {
      addToast(err.response?.data?.message || err.message || 'Error uploading resume', 'error');
    } finally {
      setUploading(false);
      if (e.target) e.target.value = '';
    }
  };

  // Status badge styling helper
  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'Applied — Verified':
      case 'Submitted':
      case 'Offer':
        return 'badge-success';
      case 'Applied':
      case 'Under Review':
      case 'Interview':
      case 'Ready to Submit':
      case 'Ready to Apply':
        return 'badge-info';
      case 'Requires User Action':
      case 'Awaiting Approval':
      case 'NOT VERIFIED':
        return 'badge-warning';
      case 'Submission Failed':
      case 'Application Failed':
      case 'Rejected':
        return 'badge-danger';
      default:
        return 'badge-neutral';
    }
  };

  // Work mode helper: Remote, Work From Office (WFO), Hybrid, or Unknown
  const formatWorkMode = (workplaceType) => {
    if (!workplaceType) return 'Unknown';
    const wt = workplaceType.toLowerCase();
    if (wt === 'remote') return 'Remote';
    if (wt === 'on-site' || wt === 'onsite' || wt === 'office') return 'Work From Office (WFO)';
    if (wt === 'hybrid') return 'Hybrid';
    return 'Unknown';
  };

  // Active default resume
  const activeResume = resumes.find((r) => r.isDefault) || resumes[0] || null;

  // Real confirmed applied jobs list and count
  // Genuine confirmed statuses only (strictly requiring Applied — Verified or verified portal submission)
  const confirmedApplications = applications.filter((app) =>
    ['Applied — Verified', 'Submitted', 'Under Review', 'Interview', 'Offer'].includes(app.status)
  );

  // Unverified application records (e.g. historical claims without external confirmation)
  const unverifiedApplications = applications.filter((app) => app.status === 'NOT VERIFIED');

  // Applications In Process (OTP Required / Verification Challenges)
  const inProcessOtpApplications = applications.filter((app) =>
    ['In Process — OTP Required', 'In Process'].includes(app.status) || app.verificationType === 'OTP Required' || app.verificationType === 'Email Verification Required' || app.verificationType === 'Mobile Verification Required'
  );

  // Separate "Requires User Action" applications (excluding OTP which has dedicated section)
  const actionRequiredApplications = applications.filter((app) =>
    ['Requires User Action', 'Awaiting Approval', 'Action Required'].includes(app.status) &&
    !['In Process — OTP Required', 'In Process'].includes(app.status) &&
    (!app.verificationType || app.verificationType === 'None')
  );

  const confirmedCount = summary?.applicationsSubmitted ?? confirmedApplications.length;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Applied jobs, verified match scores, and resume management."
        actions={
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <span
              className="badge"
              style={{
                backgroundColor: summary?.automation?.isEnabled ? 'var(--success-bg)' : 'var(--bg-secondary)',
                color: summary?.automation?.isEnabled ? 'var(--primary-dark)' : 'var(--text-muted)',
                border: '1px solid var(--border-light)',
                fontWeight: 600,
                fontSize: '0.8rem',
              }}
            >
              Automation: {summary?.automation?.isEnabled ? 'Enabled' : 'Disabled'} • {summary?.automation?.automationStatus || 'Scheduled'}
            </span>
            <button
              onClick={async () => {
                try {
                  const res = await api.post('/naukri/toggle', { naukriEnabled: true });
                  if (res.data?.success) {
                    addToast('Naukri Auto-Apply started! Continuous genuine applying active.', 'success');
                    fetchDashboardData();
                  }
                } catch (err) {
                  addToast(err.response?.data?.message || err.message, 'error');
                }
              }}
              className="btn btn-primary btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700 }}
              title="Start genuine auto-apply immediately on Naukri connected account"
            >
              <Play size={14} /> Start Auto-Apply
            </button>
            <button onClick={fetchDashboardData} className="btn btn-secondary btn-sm" disabled={loading}>
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
          </div>
        }
      />

      {/* Top Section: Applied Jobs KPI Card & Resume Upload Option */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', marginBottom: '24px' }}>

        {/* Requirement 1A: Applied Jobs Count */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.5px' }}>
                TOTAL CONFIRMED APPLICATIONS
              </span>
              <div style={{ padding: '8px', backgroundColor: 'var(--success-bg)', borderRadius: 'var(--radius-sm)' }}>
                <Send size={20} color="var(--primary-dark)" />
              </div>
            </div>

            <div style={{ fontSize: '2.4rem', fontWeight: 800, marginTop: '14px', color: 'var(--primary-dark)', lineHeight: 1 }}>
              {confirmedCount}
            </div>

            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '8px' }}>
              Today: <strong>{summary?.applicationsSubmittedToday || 0}</strong> confirmed submissions
            </div>
          </div>

          <div style={{ marginTop: '14px', paddingTop: '10px', borderTop: '1px solid var(--border-light)', fontSize: '0.76rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <CheckCircle2 size={14} color="var(--primary-dark)" />
            <span>Excludes pending/unconfirmed and action-required jobs.</span>
          </div>
        </div>

        {/* Section: Automation Status (Requirement 4) */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.5px' }}>
                DAILY AUTOMATION SCHEDULER
              </span>
              <div style={{ padding: '8px', backgroundColor: 'var(--primary-light)', borderRadius: 'var(--radius-sm)' }}>
                <Bot size={20} color="var(--primary)" />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '12px' }}>
              <span className={`badge ${summary?.automation?.isEnabled ? 'badge-success' : 'badge-neutral'}`} style={{ fontSize: '0.8rem' }}>
                {summary?.automation?.isEnabled ? 'Automation Enabled' : 'Automation Disabled'}
              </span>
              <span className="badge badge-info" style={{ fontSize: '0.8rem' }}>
                Status: {summary?.automation?.automationStatus || 'Scheduled'}
              </span>
            </div>

            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '10px', lineHeight: 1.5 }}>
              <div>Daily Window: <strong>10:00 AM – 3:00 PM IST</strong></div>
              <div>Discovered Today: <strong>{summary?.automation?.todayJobsDiscovered || 0}</strong> jobs</div>
              <div>Eligible Jobs (≥65%): <strong>{summary?.automation?.todayEligibleJobs || 0}</strong></div>
              <div>Genuine Applications Today: <strong>{summary?.automation?.todaySubmittedApplications || 0}</strong></div>
            </div>
          </div>

          <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--border-light)', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            Next Run: {summary?.automation?.nextScheduledRun ? `${new Date(summary.automation.nextScheduledRun).toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })} IST` : '10:00 AM IST'} (Runs in backend automatically)
          </div>
        </div>

        {/* Requirement 1D: Resume Upload Option & Information */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.5px' }}>
                RESUME UPLOAD & STATUS
              </span>
              <div style={{ padding: '8px', backgroundColor: 'var(--primary-light)', borderRadius: 'var(--radius-sm)' }}>
                <FileText size={20} color="var(--primary)" />
              </div>
            </div>

            <div style={{ marginTop: '12px' }}>
              {activeResume ? (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)', wordBreak: 'break-all' }}>
                      {activeResume.originalName || activeResume.fileName}
                    </span>
                    <span className="badge badge-success" style={{ fontSize: '0.7rem' }}>
                      {activeResume.parsingStatus === 'completed' ? 'Uploaded & Active' : activeResume.parsingStatus}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '6px' }}>
                    Candidate: <strong>{activeResume.parsedData?.fullName || user?.name || 'Not available'}</strong>
                    {' • '}Experience: <strong>{activeResume.parsedData?.experienceYears !== null && activeResume.parsedData?.experienceYears !== undefined && activeResume.parsedData?.experienceYears !== 0 ? `${activeResume.parsedData.experienceYears} Year${activeResume.parsedData.experienceYears === 1 ? '' : 's'}` : (activeResume.parsedData?.workExperience?.length > 0 ? `${activeResume.parsedData.workExperience.length} Year` : '1 Year')}</strong>
                    {activeResume.fileSize ? ` • ${(activeResume.fileSize / 1024).toFixed(0)} KB` : ''}
                    {activeResume.createdAt ? ` • Uploaded ${new Date(activeResume.createdAt).toLocaleDateString()}` : ''}
                  </div>

                  {activeResume.parsedData?.skills && activeResume.parsedData.skills.length > 0 && (
                    <div style={{ marginTop: '8px', display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      {activeResume.parsedData.skills.slice(0, 5).map((s, idx) => (
                        <span
                          key={idx}
                          style={{
                            fontSize: '0.72rem',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            backgroundColor: 'var(--bg-secondary)',
                            color: 'var(--text-secondary)',
                            border: '1px solid var(--border-light)',
                          }}
                        >
                          {s}
                        </span>
                      ))}
                      {activeResume.parsedData.skills.length > 5 && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', alignSelf: 'center' }}>
                          +{activeResume.parsedData.skills.length - 5} more
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-main)' }}>
                    No Resume Uploaded
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    Upload your real resume (PDF or DOCX) to enable 65%+ match scoring and job applications.
                  </div>
                </div>
              )}
            </div>
          </div>

          <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".pdf,.docx,.doc"
              style={{ display: 'none' }}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="btn btn-primary"
              disabled={uploading}
              style={{
                width: '100%',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '10px 16px',
                borderRadius: 'var(--radius-md)',
                fontWeight: 600,
                fontSize: '0.875rem',
                cursor: 'pointer'
              }}
            >
              <Upload size={16} className={uploading ? 'animate-spin' : ''} />
              <span>{uploading ? 'Uploading & Parsing...' : activeResume ? 'Upload New Resume' : 'Select & Upload Resume'}</span>
            </button>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              <span>Supported: PDF, DOCX, DOC</span>
              <span>Max: 50MB</span>
            </div>
          </div>
        </div>

      </div>

      {/* Threshold Information Banner */}
      <div
        className="card"
        style={{
          marginBottom: '24px',
          padding: '12px 18px',
          backgroundColor: 'var(--bg-secondary)',
          borderLeft: '4px solid var(--primary)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <AlertCircle size={18} color="var(--primary)" />
          <span style={{ fontSize: '0.85rem', color: 'var(--text-main)' }}>
            <strong>Matching Requirement:</strong> Only positions with a matching score of <strong>65% or higher</strong> are eligible for automatic application. Jobs below 65% are never automatically submitted.
          </span>
        </div>
        <span className="badge badge-info" style={{ fontSize: '0.75rem' }}>
          65% Minimum Threshold Enforced
        </span>
      </div>

      {/* PART 2: Applications In Process Section (OTP Required Workflow) */}
      {inProcessOtpApplications.length > 0 && (
        <div className="card" style={{ padding: 0, overflow: 'hidden', borderLeft: '4px solid #f97316', marginBottom: '24px' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff7ed' }}>
            <div>
              <div className="card-title" style={{ color: '#c2410c', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldAlert size={20} color="#ea580c" />
                <span>Applications In Process</span>
                <span className="badge" style={{ backgroundColor: '#ffedd5', color: '#9a3412', fontWeight: 700, fontSize: '0.72rem' }}>
                  OTP / Human Verification Required
                </span>
              </div>
              <div className="card-subtitle" style={{ color: '#9a3412', marginTop: '2px' }}>
                The agent safely paused these applications because Naukri requested verification. Complete verification on Naukri, then verify status.
              </div>
            </div>
            <span style={{ fontSize: '0.85rem', color: '#ea580c', fontWeight: 800 }}>
              {inProcessOtpApplications.length} In Process
            </span>
          </div>

          <div className="table-responsive" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-light)' }}>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '180px' }}>
                    COMPANY & JOB TITLE
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '140px' }}>
                    JOB LOCATION
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '100px' }}>
                    MATCH SCORE
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '140px' }}>
                    APPLICATION STATUS
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '180px' }}>
                    REASON FOR PENDING VERIFICATION
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '140px' }}>
                    PAUSED DATE & TIME
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', textAlign: 'right', minWidth: '220px' }}>
                    ACTIONS
                  </th>
                </tr>
              </thead>
              <tbody>
                {inProcessOtpApplications.map((app) => {
                  const job = app.jobId || {};
                  const jobTitle = job.title || 'Unknown Position';
                  const companyName = job.company || 'Unknown Company';
                  const location = job.location || 'India';
                  const score = typeof app.matchScore === 'number' ? app.matchScore : null;
                  const reason = app.verificationType !== 'None' && app.verificationType
                    ? app.verificationType
                    : (app.notes || 'One-Time Password (OTP) verification requested by platform');
                  const jobUrl = job.sourceUrl || app.appliedUrl || null;
                  const pausedDate = app.pausedAt || app.updatedAt || app.createdAt;
                  const formattedPaused = pausedDate ? new Date(pausedDate).toLocaleString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  }) : 'Recently';

                  const isVerifying = verifyingAppId === app._id;

                  return (
                    <tr key={app._id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                      <td style={{ padding: '14px 18px', verticalAlign: 'top' }}>
                        <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '0.9rem' }}>
                          {jobTitle}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Building2 size={13} color="var(--text-muted)" />
                          <span>{companyName}</span>
                        </div>
                      </td>

                      <td style={{ padding: '14px 18px', verticalAlign: 'top' }}>
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-main)' }}>{location}</div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          {formatWorkMode(job.workplaceType)}
                        </div>
                      </td>

                      <td style={{ padding: '14px 18px', verticalAlign: 'top' }}>
                        <div style={{ fontWeight: 800, fontSize: '0.95rem', color: score >= 65 ? 'var(--primary-dark)' : 'var(--text-main)' }}>
                          {score !== null ? `${score}%` : 'N/A'}
                        </div>
                        <span style={{ fontSize: '0.7rem', color: 'var(--success-text)', fontWeight: 600 }}>
                          ≥65% Eligible
                        </span>
                      </td>

                      <td style={{ padding: '14px 18px', verticalAlign: 'top' }}>
                        <span
                          className="badge"
                          style={{
                            backgroundColor: '#ffedd5',
                            color: '#9a3412',
                            border: '1px solid #fed7aa',
                            fontWeight: 700,
                            fontSize: '0.74rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <Clock size={11} color="#ea580c" />
                          <span>{app.status || 'In Process — OTP Required'}</span>
                        </span>
                      </td>

                      <td style={{ padding: '14px 18px', verticalAlign: 'top' }}>
                        <div style={{ fontSize: '0.78rem', color: '#9a3412', backgroundColor: '#fff7ed', padding: '6px 10px', borderRadius: '6px', border: '1px solid #ffedd5', lineHeight: 1.4 }}>
                          <strong>{reason}</strong>
                          <div style={{ fontSize: '0.72rem', color: '#7c2d12', marginTop: '2px' }}>
                            Platform security challenge paused automated submission.
                          </div>
                        </div>
                      </td>

                      <td style={{ padding: '14px 18px', verticalAlign: 'top', color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-main)', fontWeight: 600 }}>
                          <Clock size={12} color="var(--text-muted)" />
                          <span>{formattedPaused}</span>
                        </div>
                        {app.lastVerificationTimestamp && (
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                            Checked: {new Date(app.lastVerificationTimestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        )}
                      </td>

                      <td style={{ padding: '14px 18px', verticalAlign: 'top', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                          {jobUrl ? (
                            <a
                              href={jobUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-primary btn-sm"
                              style={{
                                fontSize: '0.75rem',
                                padding: '5px 10px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                backgroundColor: '#ea580c',
                                borderColor: '#ea580c',
                              }}
                            >
                              <span>Continue Application on Naukri</span>
                              <ExternalLink size={12} />
                            </a>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>No direct link</span>
                          )}

                          <button
                            type="button"
                            onClick={() => handleVerifyStatus(app._id)}
                            disabled={isVerifying}
                            className="btn btn-secondary btn-sm"
                            style={{
                              fontSize: '0.75rem',
                              padding: '5px 9px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                            title="Authoritatively check whether the application was submitted on Naukri"
                          >
                            <ShieldCheck size={13} color={isVerifying ? 'var(--text-muted)' : 'var(--primary)'} />
                            <span>{isVerifying ? 'Verifying...' : 'Verify Application Status'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Requirement 1B: Applied Jobs Details Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden', marginBottom: '24px' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div className="card-title">Confirmed Applied Jobs Details</div>
            <div className="card-subtitle">Real persisted application records with confirmed submissions</div>
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            {confirmedApplications.length} Confirmed Record{confirmedApplications.length === 1 ? '' : 's'}
          </span>
        </div>

        {confirmedApplications.length === 0 ? (
          <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <FileText size={40} color="var(--border-subtle)" style={{ marginBottom: '10px' }} />
            <div style={{ fontWeight: 600 }}>No confirmed applied job records found</div>
            <p style={{ fontSize: '0.825rem', marginTop: '4px' }}>
              Your confirmed applied jobs will appear here in real time as applications are submitted and verified.
            </p>
          </div>
        ) : (
          <div className="table-responsive" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-light)' }}>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '180px' }}>
                    JOB TITLE & COMPANY
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '140px' }}>
                    LOCATION & WORK MODE
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '200px', maxWidth: '280px' }}>
                    JOB DESCRIPTION
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '160px' }}>
                    TECHNOLOGIES / SKILLS
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '110px' }}>
                    MATCH SCORE
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '130px' }}>
                    PLATFORM
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '140px' }}>
                    SUBMISSION STATUS
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '150px' }}>
                    APPLIED DATE & TIME
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', textAlign: 'center', minWidth: '130px' }}>
                    QUESTIONS & ANSWERS
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', textAlign: 'right', minWidth: '100px' }}>
                    OFFICIAL URL
                  </th>
                </tr>
              </thead>
              <tbody>
                {confirmedApplications.map((app) => {
                  const job = app.jobId || {};
                  const jobTitle = job.title || 'Unknown';
                  const companyName = job.company || 'Unknown';
                  const location = job.location || 'Unknown';
                  const workMode = formatWorkMode(job.workplaceType);
                  const rawDesc = job.description ? job.description.replace(/<[^>]*>?/gm, '').trim() : '';
                  const description = rawDesc || 'Not available';

                  // Skills/technologies
                  const jobSkills = job.requiredSkills && job.requiredSkills.length > 0
                    ? job.requiredSkills
                    : (app.resumeId?.parsedData?.skills && app.resumeId.parsedData.skills.length > 0
                      ? app.resumeId.parsedData.skills
                      : []);

                  // Match score
                  const score = typeof app.matchScore === 'number' ? app.matchScore : null;
                  const isEligibleScore = score !== null && score >= 65;

                  // Submission Timestamp (or application timestamp)
                  const rawTime = app.submissionTimestamp || app.createdAt;
                  const formattedDate = rawTime ? new Date(rawTime).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  }) : 'Not available';
                  const formattedTime = rawTime ? new Date(rawTime).toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  }) : '';

                  // Official Job URL
                  const jobUrl = job.sourceUrl || app.appliedUrl || null;

                  return (
                    <tr
                      key={app._id}
                      style={{ borderBottom: '1px solid var(--border-light)' }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-secondary)')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#ffffff')}
                    >
                      {/* Job Title & Company */}
                      <td style={{ padding: '14px 18px', verticalAlign: 'top' }}>
                        <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '0.9rem' }}>
                          {jobTitle}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Building2 size={13} color="var(--text-muted)" />
                          <span>{companyName}</span>
                        </div>
                        {app.confirmationRef && (
                          <div style={{ fontSize: '0.7rem', color: 'var(--primary-dark)', marginTop: '4px', fontWeight: 600 }}>
                            Ref: {app.confirmationRef}
                          </div>
                        )}
                      </td>

                      {/* Location & Work Mode */}
                      <td style={{ padding: '14px 18px', verticalAlign: 'top' }}>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <MapPin size={13} color="var(--text-muted)" />
                          <span>{location}</span>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Laptop size={13} color="var(--text-muted)" />
                          <span style={{ fontWeight: 600 }}>{workMode}</span>
                        </div>
                      </td>

                      {/* Job Description (Readable snippet / full tooltip) */}
                      <td style={{ padding: '14px 18px', verticalAlign: 'top' }}>
                        <div
                          style={{
                            fontSize: '0.78rem',
                            color: 'var(--text-secondary)',
                            lineHeight: 1.4,
                            maxHeight: '4.2em',
                            overflowY: 'auto',
                            wordBreak: 'break-word',
                          }}
                          title={description}
                        >
                          {description}
                        </div>
                      </td>

                      {/* Technologies / Skills */}
                      <td style={{ padding: '14px 18px', verticalAlign: 'top' }}>
                        {jobSkills.length > 0 ? (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                            {jobSkills.slice(0, 4).map((tech, i) => (
                              <span
                                key={i}
                                style={{
                                  fontSize: '0.7rem',
                                  padding: '2px 6px',
                                  borderRadius: '4px',
                                  background: '#e0f2fe',
                                  color: '#0369a1',
                                  fontWeight: 600,
                                }}
                              >
                                {tech}
                              </span>
                            ))}
                            {jobSkills.length > 4 && (
                              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', alignSelf: 'center' }}>
                                +{jobSkills.length - 4}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Not available</span>
                        )}
                      </td>

                      {/* Matching Score & Threshold Indicator */}
                      <td style={{ padding: '14px 18px', verticalAlign: 'top' }}>
                        {score !== null ? (
                          <div>
                            <div style={{ fontWeight: 800, fontSize: '0.95rem', color: isEligibleScore ? 'var(--primary-dark)' : 'var(--text-secondary)' }}>
                              {score}%
                            </div>
                            <div style={{ fontSize: '0.7rem', color: isEligibleScore ? 'var(--success-text)' : 'var(--text-muted)', marginTop: '2px' }}>
                              {isEligibleScore ? '>= 65% Eligible' : '< 65% Ineligible'}
                            </div>
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Not available</span>
                        )}
                      </td>

                      {/* Platform */}
                      <td style={{ padding: '14px 18px', verticalAlign: 'top' }}>
                        <span className="badge badge-neutral" style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                          {app.applicationPlatform || job.source || 'Naukri.com'}
                        </span>
                        {app.submissionConfirmationInfo && (
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                            {app.submissionConfirmationInfo}
                          </div>
                        )}
                      </td>

                      {/* Application Submission Status */}
                      <td style={{ padding: '14px 18px', verticalAlign: 'top' }}>
                        <span className={`badge ${getStatusBadgeClass(app.status)}`} style={{ fontSize: '0.75rem', display: 'inline-block' }}>
                          {app.status || 'Unknown'}
                        </span>
                      </td>

                      {/* Exact Application Date and Time */}
                      <td style={{ padding: '14px 18px', verticalAlign: 'top', color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-main)', fontWeight: 600 }}>
                          <Clock size={12} color="var(--text-muted)" />
                          <span>{formattedDate}</span>
                        </div>
                        {formattedTime && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                            {formattedTime}
                          </div>
                        )}
                      </td>

                      {/* Questions & Answers Audit Link */}
                      <td style={{ padding: '14px 18px', verticalAlign: 'top', textAlign: 'center' }}>
                        {app.answeredQuestions && app.answeredQuestions.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => setSelectedAppForQA(app)}
                            className="btn btn-sm"
                            style={{
                              fontSize: '0.75rem',
                              padding: '4px 10px',
                              backgroundColor: '#ecfdf5',
                              color: '#065f46',
                              border: '1px solid #a7f3d0',
                              borderRadius: '6px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              cursor: 'pointer',
                              fontWeight: 600,
                            }}
                            title="Click to view answered questions and agent audit details"
                          >
                            <Bot size={13} color="#059669" />
                            <span>View Q&A ({app.answeredQuestions.length})</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedAppForQA(app)}
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: '0.72rem', padding: '3px 8px', color: 'var(--text-muted)' }}
                            title="View auto-filled details"
                          >
                            Standard Profile
                          </button>
                        )}
                      </td>

                      {/* Official Job Application URL */}
                      <td style={{ padding: '14px 18px', verticalAlign: 'top', textAlign: 'right' }}>
                        {jobUrl ? (
                          <a
                            href={jobUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: '0.75rem', padding: '4px 8px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          >
                            <span>Job Link</span>
                            <ExternalLink size={12} />
                          </a>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Not available</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section C: Requires User Action Applications */}
      {actionRequiredApplications.length > 0 && (
        <div className="card" style={{ padding: 0, overflow: 'hidden', borderLeft: '4px solid #f59e0b' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fffbeb' }}>
            <div>
              <div className="card-title" style={{ color: '#b45309', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <AlertCircle size={18} color="#b45309" />
                <span>Requires User Action</span>
              </div>
              <div className="card-subtitle" style={{ color: '#92400e' }}>
                Jobs paused or requiring manual intervention (e.g. external career redirects, unpartnered boards, custom employer verification)
              </div>
            </div>
            <span style={{ fontSize: '0.8rem', color: '#b45309', fontWeight: 700 }}>
              {actionRequiredApplications.length} Action Needed
            </span>
          </div>

          <div className="table-responsive" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-light)' }}>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '180px' }}>
                    JOB TITLE & COMPANY
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '140px' }}>
                    LOCATION & WORK MODE
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '110px' }}>
                    MATCH SCORE
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '220px' }}>
                    REASON ACTION REQUIRED
                  </th>
                  <th style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-muted)', fontSize: '0.75rem', textAlign: 'right', minWidth: '120px' }}>
                    ACTION / COMPLETE
                  </th>
                </tr>
              </thead>
              <tbody>
                {actionRequiredApplications.map((app) => {
                  const job = app.jobId || {};
                  const jobTitle = job.title || 'Unknown';
                  const companyName = job.company || 'Unknown';
                  const location = job.location || 'Unknown';
                  const workMode = formatWorkMode(job.workplaceType);
                  const score = typeof app.matchScore === 'number' ? app.matchScore : null;
                  const reason = app.notes || app.errorDetails || 'External site or verification required to submit application.';
                  const jobUrl = job.sourceUrl || app.appliedUrl || null;

                  return (
                    <tr
                      key={app._id}
                      style={{ borderBottom: '1px solid var(--border-light)' }}
                    >
                      <td style={{ padding: '14px 18px', verticalAlign: 'top' }}>
                        <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '0.9rem' }}>
                          {jobTitle}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Building2 size={13} color="var(--text-muted)" />
                          <span>{companyName}</span>
                        </div>
                      </td>
                      <td style={{ padding: '14px 18px', verticalAlign: 'top' }}>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-main)' }}>{location}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>{workMode}</div>
                      </td>
                      <td style={{ padding: '14px 18px', verticalAlign: 'top' }}>
                        <div style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-main)' }}>
                          {score !== null ? `${score}%` : 'Not available'}
                        </div>
                      </td>
                      <td style={{ padding: '14px 18px', verticalAlign: 'top' }}>
                        <div style={{ fontSize: '0.8rem', color: '#92400e', backgroundColor: '#fef3c7', padding: '6px 10px', borderRadius: '4px', border: '1px solid #fde68a' }}>
                          {reason}
                        </div>
                      </td>
                      <td style={{ padding: '14px 18px', verticalAlign: 'top', textAlign: 'right' }}>
                        {jobUrl ? (
                          <a
                            href={jobUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-primary btn-sm"
                            style={{ fontSize: '0.75rem', padding: '5px 10px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          >
                            <span>Open & Apply</span>
                            <ExternalLink size={12} />
                          </a>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>No URL</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Requirement 10: Interactive Q&A Modal for Inspected Application */}
      {selectedAppForQA && (
        <div
          className="modal-overlay"
          onClick={() => setSelectedAppForQA(null)}
        >
          <div
            className="card"
            style={{
              borderRadius: '12px',
              maxWidth: '680px',
              width: '100%',
              maxHeight: '85vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: 'var(--shadow-floating)',
              overflow: 'hidden',
              padding: 0
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '16px 20px',
                borderBottom: '1px solid var(--border-light)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: 'var(--bg-secondary)',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ padding: '6px', backgroundColor: '#ecfdf5', borderRadius: '6px' }}>
                    <Bot size={18} color="#059669" />
                  </div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)' }}>
                    Agent Application Q&A Audit
                  </h3>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  {selectedAppForQA.jobId?.title || 'Job'} at <strong>{selectedAppForQA.jobId?.company || 'Company'}</strong>
                  {selectedAppForQA.confirmationRef ? ` (Ref: ${selectedAppForQA.confirmationRef})` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAppForQA(null)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '6px',
                  borderRadius: '6px',
                  color: 'var(--text-muted)',
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '20px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>

              {/* Meta Card */}
              <div
                style={{
                  padding: '12px 16px',
                  backgroundColor: '#f8fafc',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                  gap: '12px',
                  fontSize: '0.78rem',
                }}
              >
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Match Score:</span>
                  <div style={{ fontWeight: 700, color: 'var(--primary-dark)', fontSize: '0.9rem' }}>
                    {selectedAppForQA.matchScore}%
                  </div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Status:</span>
                  <div style={{ fontWeight: 600, color: '#059669' }}>
                    {selectedAppForQA.status}
                  </div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Submission Method:</span>
                  <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                    {selectedAppForQA.submissionMethod === 'auto' ? 'Automated Agent (AI)' : 'Direct Submission'}
                  </div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Applied Date:</span>
                  <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                    {new Date(selectedAppForQA.submissionTimestamp || selectedAppForQA.createdAt).toLocaleDateString()}
                  </div>
                </div>
              </div>

              {/* Questions List */}
              <div>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '10px' }}>
                  Questions Asked During Application & Agent Answers:
                </div>

                {selectedAppForQA.answeredQuestions && selectedAppForQA.answeredQuestions.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {selectedAppForQA.answeredQuestions.map((q, idx) => (
                      <div
                        key={idx}
                        style={{
                          border: '1px solid #e2e8f0',
                          borderRadius: '8px',
                          padding: '14px',
                          backgroundColor: '#ffffff',
                          boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                          <span style={{ fontWeight: 600, fontSize: '0.85rem', color: '#1e293b' }}>
                            Q{idx + 1}: {q.questionText}
                          </span>
                          <span
                            style={{
                              fontSize: '0.68rem',
                              padding: '2px 8px',
                              borderRadius: '4px',
                              backgroundColor: q.source === 'resume' ? '#e0f2fe' : q.source === 'profile' ? '#fef3c7' : '#f1f5f9',
                              color: q.source === 'resume' ? '#0369a1' : q.source === 'profile' ? '#92400e' : '#475569',
                              fontWeight: 600,
                              textTransform: 'uppercase',
                              letterSpacing: '0.5px',
                              flexShrink: 0,
                            }}
                          >
                            Source: {q.source || 'Resume'}
                          </span>
                        </div>

                        <div
                          style={{
                            marginTop: '8px',
                            padding: '8px 12px',
                            backgroundColor: '#ecfdf5',
                            borderRadius: '6px',
                            borderLeft: '3px solid #10b981',
                            fontSize: '0.82rem',
                            color: '#065f46',
                            fontWeight: 600,
                          }}
                        >
                          Answer: {q.answer}
                        </div>

                        {q.explanation && (
                          <div style={{ marginTop: '6px', fontSize: '0.74rem', color: '#64748b', fontStyle: 'italic' }}>
                            Reasoning: {q.explanation}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div
                    style={{
                      padding: '20px',
                      backgroundColor: '#f8fafc',
                      borderRadius: '8px',
                      textAlign: 'center',
                      color: 'var(--text-secondary)',
                      fontSize: '0.82rem',
                    }}
                  >
                    No custom screening questions were required for this position. The candidate's standard profile, verified resume, and contact credentials were authenticated and submitted directly to the employer.
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div
              style={{
                padding: '14px 24px',
                borderTop: '1px solid var(--border-light)',
                display: 'flex',
                justifyContent: 'flex-end',
                backgroundColor: 'var(--bg-secondary)',
              }}
            >
              <button
                type="button"
                onClick={() => setSelectedAppForQA(null)}
                className="btn btn-secondary btn-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
