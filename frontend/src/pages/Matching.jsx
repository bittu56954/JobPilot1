import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Cpu,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Award,
  Layers,
  Send,
  ExternalLink,
  ShieldCheck,
  Star
} from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const Matching = () => {
  const { addToast } = useToast();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);
  const [filterMode, setFilterMode] = useState('shortlist'); // 'shortlist' (>= 80%) or 'all'

  const fetchMatches = async () => {
    setLoading(true);
    try {
      const res = await api.get('/matches');
      if (res.data.success) {
        setMatches(res.data.matches);
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatches();
  }, []);

  const handleRecalculate = async () => {
    setRecalculating(true);
    try {
      const res = await api.post('/matches/recalculate');
      if (res.data.success) {
        addToast(res.data.message, 'success');
        fetchMatches();
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setRecalculating(false);
    }
  };

  const handleApply = async (jobId) => {
    try {
      const res = await api.post('/applications/submit', {
        jobId,
        submissionMethod: 'manual',
      });
      if (res.data.success) {
        addToast(res.data.message, 'success');
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const displayedMatches = filterMode === 'shortlist'
    ? matches.filter((m) => m.overallScore >= 65)
    : matches;

  return (
    <div>
      <PageHeader
        title="AI Job Matching"
        description="Explainable resume-to-job matching engine with quantitative skill alignment and 65%+ shortlist ranking."
        actions={
          <button
            onClick={handleRecalculate}
            disabled={recalculating}
            className="btn btn-primary btn-sm"
          >
            <RefreshCw size={15} /> {recalculating ? 'Analyzing Vacancies...' : 'Recalculate All Matches'}
          </button>
        }
      />

      {/* Accuracy & Scoring Disclaimer Notice */}
      <div
        style={{
          padding: '12px 16px',
          backgroundColor: 'var(--bg-secondary)',
          border: '1px solid var(--border-light)',
          borderRadius: 'var(--radius-md)',
          marginBottom: '20px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          fontSize: '0.8rem',
          color: 'var(--text-secondary)',
        }}
      >
        <ShieldCheck size={18} color="var(--primary)" style={{ flexShrink: 0 }} />
        <div>
          <strong>Scoring Disclosure:</strong> Match scores represent semantic alignment between your resume and official job requirements. 
          <em> Match scores do not guarantee an interview or employment offer.</em>
        </div>
      </div>

      {/* Shortlist Filter Tabs */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
        <button
          onClick={() => setFilterMode('shortlist')}
          style={{
            padding: '8px 16px',
            borderRadius: 'var(--radius-full)',
            fontSize: '0.85rem',
            fontWeight: 700,
            cursor: 'pointer',
            backgroundColor: filterMode === 'shortlist' ? 'var(--primary)' : '#ffffff',
            color: filterMode === 'shortlist' ? '#ffffff' : 'var(--text-secondary)',
            border: '1px solid var(--border-light)',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            transition: 'var(--transition)',
          }}
        >
          <Star size={14} fill={filterMode === 'shortlist' ? '#ffffff' : 'none'} />
          65%+ High Match Shortlist ({matches.filter((m) => m.overallScore >= 65).length})
        </button>

        <button
          onClick={() => setFilterMode('all')}
          style={{
            padding: '8px 16px',
            borderRadius: 'var(--radius-full)',
            fontSize: '0.85rem',
            fontWeight: 700,
            cursor: 'pointer',
            backgroundColor: filterMode === 'all' ? 'var(--primary)' : '#ffffff',
            color: filterMode === 'all' ? '#ffffff' : 'var(--text-secondary)',
            border: '1px solid var(--border-light)',
            transition: 'var(--transition)',
          }}
        >
          All Matches ({matches.length})
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
          Computing semantic alignment and skill scores...
        </div>
      ) : matches.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
          <Cpu size={40} color="var(--border-subtle)" style={{ marginBottom: '10px' }} />
          <div style={{ fontWeight: 700 }}>No Match Analysis Found</div>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Upload a resume or trigger calculation to run the matching engine against all open positions.
          </p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', marginTop: '16px' }}>
            <Link to="/resumes" className="btn btn-secondary btn-sm">
              Upload Resume
            </Link>
            <button onClick={handleRecalculate} className="btn btn-primary btn-sm">
              Recalculate All Matches
            </button>
          </div>
        </div>
      ) : displayedMatches.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
          <Star size={40} color="var(--border-subtle)" style={{ marginBottom: '10px' }} />
          <div style={{ fontWeight: 700 }}>No Shortlisted Jobs at 80%+ Match</div>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Currently no verified openings scored 80% or higher with your active resume. Switch to "All Matches" to see all scored openings or refine your resume.
          </p>
          <div style={{ marginTop: '14px' }}>
            <button onClick={() => setFilterMode('all')} className="btn btn-secondary btn-sm">
              View All Matches ({matches.length})
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {displayedMatches.map((item) => {
            const job = item.jobId;
            if (!job) return null;

            return (
              <div key={item._id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
                  <div style={{ flex: '1 1 500px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>{job.title}</h3>
                      <span className="badge badge-neutral">{job.company}</span>
                      <span className="badge badge-neutral">{job.location}</span>
                      <span className="badge badge-neutral" style={{ fontSize: '0.72rem' }}>
                        Source: {job.source}
                      </span>
                      {item.overallScore >= 80 && (
                        <span className="badge badge-success" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <Star size={11} fill="currentColor" /> Shortlisted (80%+)
                        </span>
                      )}
                    </div>

                    <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '8px' }}>
                      {item.explanation}
                    </p>

                    {/* Breakdown bars */}
                    <div className="matching-breakdown-grid" style={{ marginTop: '14px', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
                      <div style={{ padding: '8px', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)' }}>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>SKILLS (MAX 40)</div>
                        <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--primary)' }}>
                          {item.breakdown?.skillsScore ?? 0} pts
                        </div>
                      </div>
                      <div style={{ padding: '8px', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)' }}>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>EXP (MAX 25)</div>
                        <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--primary)' }}>
                          {item.breakdown?.experienceScore ?? 0} pts
                        </div>
                      </div>
                      <div style={{ padding: '8px', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)' }}>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>RESPONSIBILITIES (MAX 15)</div>
                        <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--primary)' }}>
                          {item.breakdown?.responsibilitiesScore ?? 0} pts
                        </div>
                      </div>
                      <div style={{ padding: '8px', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)' }}>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>PREFERENCES (MAX 10)</div>
                        <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--primary)' }}>
                          {item.breakdown?.preferencesScore ?? 0} pts
                        </div>
                      </div>
                    </div>

                    {/* Matched vs Missing Skills */}
                    <div style={{ marginTop: '14px', display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
                      <div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)', marginBottom: '4px' }}>
                          MATCHED SKILLS ({item.matchedSkills?.length || 0})
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                          {(item.matchedSkills || []).map((s, idx) => (
                            <span key={idx} className="badge badge-success" style={{ fontSize: '0.72rem' }}>
                              ✓ {s}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--danger)', marginBottom: '4px' }}>
                          UNCONFIRMED / MISSING ({item.missingSkills?.length || 0})
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                          {(item.missingSkills || []).map((s, idx) => (
                            <span key={idx} className="badge badge-danger" style={{ fontSize: '0.72rem' }}>
                              ✗ {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Official Source & Method Info */}
                    <div style={{ marginTop: '14px', display: 'flex', alignItems: 'center', gap: '16px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      <span>Application Method: <strong>{job.isDirectApplySupported ? 'Direct Permitted API / Official Portal' : 'Official Portal'}</strong></span>
                      {job.sourceUrl && (
                        <a
                          href={job.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: 'var(--primary)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}
                        >
                          <ExternalLink size={12} /> Official Job Posting
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Right Score Column */}
                  <div className="matching-score-col" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '130px', padding: '12px', borderLeft: '1px solid var(--border-light)' }}>
                    <div style={{ fontSize: '2rem', fontWeight: 800, color: item.overallScore >= 80 ? 'var(--primary)' : 'var(--text-main)' }}>
                      {item.overallScore}%
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
                      Match Quality
                    </div>

                    <button
                      onClick={() => handleApply(job._id)}
                      className="btn btn-primary btn-sm"
                      style={{ width: '100%' }}
                    >
                      <Send size={13} /> Apply via JobPilot
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Matching;
