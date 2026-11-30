import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchApplicationsRequest } from '../redux/slices/applicationsSlice';
import { APPLICATION_COLUMNS } from '../constants/tableColumns';
import {
  Send,
  Download,
  Filter,
  CheckCircle,
  Clock,
  AlertCircle,
  ExternalLink,
  Calendar,
  MessageSquare
} from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'applied', label: 'Applied' },
  { id: 'in_process', label: 'In Process' },
  { id: 'submitted', label: 'Submitted' },
  { id: 'match_eligible', label: 'Match Eligible' },
  { id: 'failed', label: 'Failed' },
  { id: 'skipped', label: 'Skipped' },
];

const Applications = () => {
  const { addToast } = useToast();
  const dispatch = useDispatch();
  const { items: reduxApplications, loading: reduxLoading } = useSelector((state) => state.applications);
  const [localApplications, setLocalApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');

  const applications = reduxApplications.length > 0 ? reduxApplications : localApplications;

  // Status update modal / form
  const [selectedApp, setSelectedApp] = useState(null);
  const [newStatus, setNewStatus] = useState('');
  const [statusNotes, setStatusNotes] = useState('');

  const fetchApplications = async (isBackground = false) => {
    if (!isBackground) setLoading(true);
    dispatch(fetchApplicationsRequest(statusFilter === 'all' ? undefined : statusFilter));
    try {
      const url = statusFilter === 'all' ? '/applications' : `/applications?status=${statusFilter}`;
      const res = await api.get(url);
      if (res.data.success) {
        setLocalApplications(res.data.applications);
      }
    } catch (err) {
      if (!isBackground) {
        addToast(err.message, 'error');
      }
    } finally {
      if (!isBackground) setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications(false);
    // Real-time 2-second background refresh so new applications appear instantly
    const interval = setInterval(() => {
      fetchApplications(true);
    }, 2000);
    return () => clearInterval(interval);
  }, [statusFilter]);

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!selectedApp) return;

    try {
      const res = await api.patch(`/applications/${selectedApp._id}/status`, {
        status: newStatus,
        notes: statusNotes,
      });

      if (res.data.success) {
        addToast('Application status successfully updated!', 'success');
        setSelectedApp(null);
        fetchApplications();
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleExportCsv = () => {
    window.open('/api/applications/export/csv', '_blank');
  };

  return (
    <div>
      <PageHeader
        title="Applications"
        description="Track all submitted and queued applications with lifecycle stage transitions and audit histories."
        actions={
          <>
            <button onClick={handleExportCsv} className="btn btn-secondary btn-sm">
              <Download size={15} /> Export CSV
            </button>
            <button onClick={fetchApplications} className="btn btn-primary btn-sm">
              Refresh
            </button>
          </>
        }
      />

      {/* Filter Tabs - Strictly the required 7 tabs */}
      <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', marginBottom: '20px', paddingBottom: '4px' }}>
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setStatusFilter(tab.id)}
            style={{
              padding: '8px 16px',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.82rem',
              fontWeight: 700,
              backgroundColor: statusFilter === tab.id ? 'var(--primary)' : 'var(--bg-secondary)',
              color: statusFilter === tab.id ? '#ffffff' : 'var(--text-secondary)',
              border: statusFilter === tab.id ? '1px solid var(--primary)' : '1px solid var(--border-light)',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'var(--transition)'
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading application records...
        </div>
      ) : applications.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
          <Send size={40} color="var(--border-subtle)" style={{ marginBottom: '10px' }} />
          <div style={{ fontWeight: 700 }}>No Applications Found</div>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            No records match this status category. Browse jobs or check the Auto-Apply tab to submit applications.
          </p>
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-light)' }}>
                {APPLICATION_COLUMNS.map((col) => (
                  <th
                    key={col.key}
                    style={{
                      padding: '14px 18px',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      fontSize: '0.75rem',
                      minWidth: col.minWidth,
                      textAlign: col.align || 'left'
                    }}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {applications.map((app) => {
                const isSuccess = app.status === 'Applied — Verified' || app.status === 'Submitted' || app.status === 'Applied';
                const isFailed = app.status === 'Submission Failed' || app.status === 'Application Failed' || app.status === 'Rejected' || app.status === 'Access Restricted';
                const isSkipped = app.status === 'Skipped' || app.status === 'Below Match Threshold' || app.status === 'Already Applied';
                const isInProcess = app.status === 'In Process — OTP Required' || app.status === 'In Process' || app.status === 'Requires User Action';

                return (
                  <tr
                    key={app._id}
                    style={{
                      borderBottom: '1px solid var(--border-light)',
                      backgroundColor: isSuccess ? 'rgba(34, 197, 94, 0.08)' : isFailed ? 'rgba(239, 68, 68, 0.1)' : '#ffffff',
                      transition: 'background-color 0.15s ease'
                    }}
                  >
                    <td style={{ padding: '14px 18px' }}>
                      <div style={{ fontWeight: 700, color: isSuccess ? 'var(--primary)' : isFailed ? 'var(--danger)' : 'var(--text-main)' }}>
                        {app.jobId?.title || 'Job Position'}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                        <strong>{app.jobId?.company || 'Company'}</strong> • {app.jobId?.location || 'India'}
                      </div>
                      {app.jobId?.sourceUrl && (
                        <a
                          href={app.jobId.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            fontSize: '0.73rem',
                            color: 'var(--primary)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            marginTop: '3px',
                            textDecoration: 'underline',
                          }}
                        >
                          <ExternalLink size={11} /> View Official Naukri Listing
                        </a>
                      )}
                    </td>
                    <td style={{ padding: '14px 18px' }}>
                      <span className={`badge ${
                        isSuccess ? 'badge-success' :
                        isFailed ? 'badge-danger' :
                        isInProcess ? 'badge-warning' :
                        isSkipped ? 'badge-neutral' :
                        'badge-info'
                      }`} style={{ fontWeight: 700, fontSize: '0.74rem' }}>
                        {app.status}
                      </span>
                    </td>
                    <td style={{ padding: '14px 18px', fontWeight: 700 }}>
                      <span style={{ color: app.matchScore >= 75 ? 'var(--primary)' : 'var(--danger)', fontSize: '0.88rem' }}>
                        {app.matchScore}%
                      </span>
                      <div style={{ fontSize: '0.68rem', color: app.matchScore >= 75 ? 'var(--primary)' : 'var(--text-muted)' }}>
                        {app.matchScore >= 75 ? '≥75% Eligible' : '<75% Excluded'}
                      </div>
                    </td>
                    <td style={{ padding: '14px 18px', maxWidth: '320px' }}>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                        {app.notes || (isSuccess ? 'Genuinely submitted and confirmed via Naukri.com' : 'Processed by AI Auto-Apply Agent')}
                      </div>
                      {app.externalReferenceId && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                          Ref ID: {app.externalReferenceId}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '14px 18px', color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                      {app.submissionTimestamp
                        ? new Date(app.submissionTimestamp).toLocaleString()
                        : (app.createdAt ? new Date(app.createdAt).toLocaleDateString() : 'N/A')}
                    </td>
                    <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                      <button
                        onClick={() => {
                          setSelectedApp(app);
                          setNewStatus(app.status);
                          setStatusNotes(app.notes || '');
                        }}
                        className="btn btn-secondary btn-sm"
                      >
                        Update Status
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {/* Update Status Modal */}
      {selectedApp && (
        <div
          className="modal-overlay"
          onClick={() => setSelectedApp(null)}
        >
          <div className="card" style={{ width: '100%', maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <div>
                <div className="card-title">Update Application Status</div>
                <div className="card-subtitle">{selectedApp.jobId?.title} at {selectedApp.jobId?.company}</div>
              </div>
            </div>

            <form onSubmit={handleUpdateStatus} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">Lifecycle Stage</label>
                <select
                  className="form-select"
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                >
                  <option value="Awaiting Approval">Awaiting Approval</option>
                  <option value="Ready to Apply">Ready to Apply</option>
                  <option value="Applied">Applied</option>
                  <option value="Under Review">Under Review</option>
                  <option value="Interview">Interview</option>
                  <option value="Offer">Offer</option>
                  <option value="Rejected">Rejected</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Notes & Interview Details</label>
                <textarea
                  className="form-textarea"
                  rows={3}
                  placeholder="e.g. Recruiter phone screen scheduled for next Tuesday..."
                  value={statusNotes}
                  onChange={(e) => setStatusNotes(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  className="btn btn-secondary btn-sm"
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Applications;
