import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchJobsRequest, setSelectedJob as setReduxSelectedJob } from '../redux/slices/jobsSlice';
import {
  Search,
  Filter,
  Bookmark,
  ExternalLink,
  DollarSign,
  Building,
  MapPin,
  Clock,
  Sparkles,
  CheckCircle,
  X,
  Send
} from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const Jobs = () => {
  const { addToast } = useToast();
  const dispatch = useDispatch();
  const { items: reduxJobs } = useSelector((state) => state.jobs);
  const [localJobs, setLocalJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const jobs = reduxJobs.length > 0 ? reduxJobs : localJobs;

  // Filters
  const [search, setSearch] = useState('');
  const [location, setLocation] = useState('');
  const [workplaceType, setWorkplaceType] = useState('all');
  const [employmentType, setEmploymentType] = useState('all');

  // Selected job for detail modal/drawer
  const [selectedJob, setSelectedJob] = useState(null);
  const [applying, setApplying] = useState(false);

  const fetchJobs = async () => {
    setLoading(true);
    setError(null);
    dispatch(fetchJobsRequest({ search, location, workplaceType, employmentType }));
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (location) params.append('location', location);
      if (workplaceType !== 'all') params.append('workplaceType', workplaceType);
      if (employmentType !== 'all') params.append('employmentType', employmentType);

      const res = await api.get(`/jobs?${params.toString()}`);
      if (res.data.success) {
        setLocalJobs(res.data.items);
      }
    } catch (err) {
      setError(err.message || 'Failed to load jobs from verified feeds');
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, [workplaceType, employmentType]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchJobs();
  };

  const handleToggleSave = async (jobId) => {
    try {
      const res = await api.post(`/jobs/${jobId}/save`);
      if (res.data.success) {
        addToast(res.data.message, 'success');
        setJobs((prev) =>
          prev.map((j) => (j._id === jobId ? { ...j, isSaved: res.data.isSaved } : j))
        );
        if (selectedJob?._id === jobId) {
          setSelectedJob((prev) => ({ ...prev, isSaved: res.data.isSaved }));
        }
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleCalculateMatch = async (jobId) => {
    try {
      const res = await api.post(`/jobs/${jobId}/match`);
      if (res.data.success) {
        addToast('Match calculated successfully!', 'success');
        fetchJobs();
        if (selectedJob?._id === jobId) {
          setSelectedJob((prev) => ({ ...prev, match: res.data.match }));
        }
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleApply = async (jobId) => {
    setApplying(true);
    try {
      const res = await api.post('/applications/submit', {
        jobId,
        submissionMethod: 'manual',
      });
      if (res.data.success) {
        addToast(res.data.message, 'success');
        setSelectedJob(null);
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setApplying(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Find Jobs"
        description="Discover verified job vacancies from official sources, check AI skill matches, and bookmark or submit applications."
        actions={
          <button onClick={fetchJobs} className="btn btn-secondary btn-sm">
            Refresh Openings
          </button>
        }
      />

      {/* Filter / Search Bar */}
      <div className="card" style={{ marginBottom: '24px', padding: '16px 20px' }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
          <div style={{ flex: '2 1 200px', display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', padding: '8px 12px', border: '1px solid var(--border-light)' }}>
            <Search size={16} color="var(--text-muted)" style={{ marginRight: '8px' }} />
            <input
              type="text"
              placeholder="Search title, skills, or company..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '0.875rem' }}
            />
          </div>

          <div style={{ flex: '1 1 150px', display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', padding: '8px 12px', border: '1px solid var(--border-light)' }}>
            <MapPin size={16} color="var(--text-muted)" style={{ marginRight: '8px' }} />
            <input
              type="text"
              placeholder="Location..."
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '0.875rem' }}
            />
          </div>

          <select
            value={workplaceType}
            onChange={(e) => setWorkplaceType(e.target.value)}
            className="form-select"
            style={{ width: 'auto', flex: '1 1 120px' }}
          >
            <option value="all">Workplace: All</option>
            <option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
            <option value="on-site">On-Site</option>
          </select>

          <select
            value={employmentType}
            onChange={(e) => setEmploymentType(e.target.value)}
            className="form-select"
            style={{ width: 'auto', flex: '1 1 120px' }}
          >
            <option value="all">Type: All</option>
            <option value="full-time">Full-Time</option>
            <option value="contract">Contract</option>
            <option value="part-time">Part-Time</option>
          </select>

          <button type="submit" className="btn btn-primary" style={{ padding: '9px 18px' }}>
            Filter Jobs
          </button>
        </form>
      </div>

      {/* Jobs Listing */}
      {loading ? (
        <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <div style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '8px' }}>Loading verified vacancies...</div>
          <div style={{ fontSize: '0.85rem' }}>Fetching live openings from authorized enterprise ATS and career feeds.</div>
        </div>
      ) : error ? (
        <div className="card" style={{ textAlign: 'center', padding: '40px', borderLeft: '4px solid var(--danger)' }}>
          <div style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--danger)', marginBottom: '6px' }}>
            Failed to Discover Jobs
          </div>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
            {error}
          </p>
          <button onClick={fetchJobs} className="btn btn-primary btn-sm">
            Retry Job Discovery
          </button>
        </div>
      ) : jobs.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
          <Building size={40} color="var(--border-subtle)" style={{ marginBottom: '10px' }} />
          <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>No Jobs Found</div>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px', marginBottom: '16px' }}>
            No verified job postings matched your search criteria. Try expanding filters or resetting keywords.
          </p>
          <button
            onClick={() => {
              setSearch('');
              setLocation('');
              setWorkplaceType('all');
              setEmploymentType('all');
              fetchJobs();
            }}
            className="btn btn-secondary btn-sm"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {jobs.map((job) => {
            const hasMatch = job.matchData;
            return (
              <div
                key={job._id}
                className="card"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  flexWrap: 'wrap',
                  gap: '16px',
                  padding: '20px 24px',
                }}
              >
                <div style={{ flex: '1 1 500px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                      {job.title}
                    </h3>
                    <span className="badge badge-neutral" style={{ textTransform: 'capitalize' }}>
                      {job.workplaceType}
                    </span>
                    <span className="badge badge-neutral" style={{ textTransform: 'capitalize' }}>
                      {job.employmentType}
                    </span>
                    {job.experienceLevel && (
                      <span className="badge badge-neutral" style={{ textTransform: 'capitalize' }}>
                        {job.experienceLevel} Level
                      </span>
                    )}
                    {hasMatch && (
                      <span className="badge badge-success">
                        {hasMatch.score}% Resume Match
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '6px', fontSize: '0.875rem', color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, color: 'var(--primary-dark)', display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.95rem' }}>
                      <Building size={16} color="var(--primary)" />
                      {job.company || 'Company Confidential'}
                    </span>
                    <span>•</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <MapPin size={14} color="var(--text-muted)" />
                      {job.location || 'Location Unspecified'}
                    </span>
                    {job.salaryMin && (
                      <>
                        <span>•</span>
                        <span style={{ fontWeight: 600, color: 'var(--primary-dark)' }}>
                          ${job.salaryMin.toLocaleString()} - ${job.salaryMax.toLocaleString()} {job.currency}
                        </span>
                      </>
                    )}
                    <span>•</span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Source: <strong>{job.source}</strong>
                    </span>
                  </div>

                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '10px', lineClamp: 2, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {job.description}
                  </p>

                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '12px' }}>
                    {(job.requiredSkills || []).map((skill, idx) => (
                      <span key={idx} className="badge badge-neutral" style={{ fontSize: '0.72rem' }}>
                        {skill}
                      </span>
                    ))}
                  </div>

                  {/* Submission capability & source info */}
                  <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <span className="badge badge-success" style={{ fontSize: '0.73rem', display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: '#ecfdf5', color: '#065f46', border: '1px solid #a7f3d0' }}>
                      ⚡ Automated Agent Apply Ready
                    </span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      Source: <strong>{job.source || 'Verified Portal'}</strong>
                    </span>
                    {job.sourceUrl && (
                      <a
                        href={job.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          fontSize: '0.75rem',
                          color: 'var(--primary-dark)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          textDecoration: 'underline',
                        }}
                      >
                        <ExternalLink size={12} /> Official Listing
                      </a>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <button
                    onClick={() => handleToggleSave(job._id)}
                    className="btn btn-secondary btn-icon"
                    title={job.isSaved ? 'Remove bookmark' : 'Bookmark job'}
                  >
                    <Bookmark size={18} fill={job.isSaved ? 'var(--primary)' : 'none'} color={job.isSaved ? 'var(--primary)' : 'currentColor'} />
                  </button>
                  <button
                    onClick={() => handleCalculateMatch(job._id)}
                    className="btn btn-secondary btn-sm"
                    title="Calculate AI match score against default resume"
                  >
                    <Sparkles size={14} /> Calculate Match
                  </button>
                  <button
                    onClick={() => setSelectedJob(job)}
                    className="btn btn-primary btn-sm"
                  >
                    View Details
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Job Details Modal */}
      {selectedJob && (
        <div
          className="modal-overlay"
          onClick={() => setSelectedJob(null)}
        >
          <div
            className="card"
            style={{
              width: '100%',
              maxWidth: '680px',
              maxHeight: '90vh',
              overflowY: 'auto',
              position: 'relative',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedJob(null)}
              className="btn-icon"
              style={{ position: 'absolute', top: '16px', right: '16px', color: 'var(--text-muted)' }}
              aria-label="Close dialog"
            >
              <X size={20} />
            </button>

            <div style={{ marginBottom: '16px' }}>
              <span className="badge badge-neutral" style={{ marginBottom: '8px' }}>
                {selectedJob.source}
              </span>
              <h2 style={{ fontSize: '1.4rem', fontWeight: 800 }}>{selectedJob.title}</h2>
              <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                {selectedJob.company} • {selectedJob.location}
              </div>
            </div>

            {selectedJob.match && (
              <div
                style={{
                  padding: '14px',
                  backgroundColor: 'var(--primary-light)',
                  borderRadius: 'var(--radius-md)',
                  marginBottom: '18px',
                  border: '1px solid var(--primary-border)',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--primary-dark)' }}>
                  Overall Match Score: {selectedJob.match.overallScore}%
                </div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  {selectedJob.match.explanation}
                </p>
              </div>
            )}

            <div style={{ marginBottom: '18px' }}>
              <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '6px' }}>Description</h4>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
                {selectedJob.description}
              </p>
            </div>

            <div style={{ marginBottom: '20px' }}>
              <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '8px' }}>Required Skills</h4>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {(selectedJob.requiredSkills || []).map((skill, idx) => (
                  <span key={idx} className="badge badge-neutral">
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', borderTop: '1px solid var(--border-light)', paddingTop: '16px' }}>
              <a
                href={selectedJob.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-secondary btn-sm"
              >
                <ExternalLink size={14} /> View on Official Site
              </a>

              <div style={{ display: 'flex', gap: '10px' }}>
                <a
                  href={selectedJob.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => handleApply(selectedJob._id)}
                  className="btn btn-primary"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Send size={15} /> Apply Directly to Company
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Jobs;
