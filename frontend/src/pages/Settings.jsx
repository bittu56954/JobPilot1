import React, { useState } from 'react';
import { Settings as SettingsIcon, Shield, User, Lock, Download, Trash2, CheckCircle2 } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const Settings = () => {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [emailNotifications, setEmailNotifications] = useState(true);
  const [matchAlerts, setMatchAlerts] = useState(true);
  const [interviewAlerts, setInterviewAlerts] = useState(true);

  const handleSavePreferences = (e) => {
    e.preventDefault();
    addToast('Account settings updated successfully!', 'success');
  };

  const handleDownloadPersonalData = () => {
    const data = {
      profile: user,
      exportDate: new Date().toISOString(),
      platform: 'JobPilot AI Personal Data Export',
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jobpilot_profile_${user?._id || 'data'}.json`;
    a.click();
    addToast('Personal profile archive exported.', 'success');
  };

  return (
    <div>
      <PageHeader
        title="Settings & Privacy"
        description="Manage your account security, notification alerts, data retention, and privacy choices."
        actions={
          <a href="/billing" className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <Lock size={14} /> Subscription & Billing Portal
          </a>
        }
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '800px' }}>
        {/* Profile Card */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">User Account Profile</div>
              <div className="card-subtitle">Personal credentials and access role</div>
            </div>
          </div>

          <div className="settings-profile-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>FULL NAME</div>
              <div style={{ fontWeight: 600, fontSize: '0.95rem', marginTop: '2px' }}>{user?.name}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>EMAIL ADDRESS</div>
              <div style={{ fontWeight: 600, fontSize: '0.95rem', marginTop: '2px' }}>{user?.email}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>HEADLINE</div>
              <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                {user?.headline || 'Full Stack Engineer'}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>SYSTEM ROLE</div>
              <div style={{ marginTop: '2px' }}>
                <span className="badge badge-neutral" style={{ textTransform: 'uppercase' }}>
                  {user?.role || 'User'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Notifications & Communications */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Notification Channels</div>
              <div className="card-subtitle">Choose which events trigger real-time alerts</div>
            </div>
          </div>

          <form onSubmit={handleSavePreferences} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.875rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={emailNotifications}
                onChange={(e) => setEmailNotifications(e.target.checked)}
              />
              <span>Send daily summary digests for eligible job opportunities</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.875rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={matchAlerts}
                onChange={(e) => setMatchAlerts(e.target.checked)}
              />
              <span>In-app notifications when high-match jobs (≥ 85%) are discovered</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.875rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={interviewAlerts}
                onChange={(e) => setInterviewAlerts(e.target.checked)}
              />
              <span>Immediate alert on interview invitations and status changes</span>
            </label>

            <button type="submit" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start', marginTop: '10px' }}>
              Update Alert Preferences
            </button>
          </form>
        </div>

        {/* Privacy & Data Retention */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Privacy & GDPR Data Rights</div>
              <div className="card-subtitle">Download your records or manage resume storage compliance</div>
            </div>
          </div>

          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
            JobPilot AI securely stores resume files in private isolated storage. Files are never publicly exposed or used for third-party commercial training.
          </p>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <button onClick={handleDownloadPersonalData} className="btn btn-secondary btn-sm">
              <Download size={15} /> Download My Personal Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
