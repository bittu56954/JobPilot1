import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchResumesRequest } from '../redux/slices/resumesSlice';
import {
  FileText,
  Upload,
  CheckCircle,
  Trash2,
  Star,
  AlertTriangle,
  User,
  Briefcase,
  GraduationCap,
  Award,
  Edit3,
  Download
} from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const Resumes = () => {
  const { addToast } = useToast();
  const dispatch = useDispatch();
  const { items: reduxResumes } = useSelector((state) => state.resumes);
  const [localResumes, setLocalResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedResume, setSelectedResume] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  const resumes = reduxResumes.length > 0 ? reduxResumes : localResumes;

  // Edit fields
  const [editSkills, setEditSkills] = useState('');
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editExperienceYears, setEditExperienceYears] = useState(0);

  const fetchResumes = async () => {
    setLoading(true);
    dispatch(fetchResumesRequest());
    try {
      const res = await api.get('/resumes');
      if (res.data.success) {
        setLocalResumes(res.data.resumes);
        if (res.data.resumes.length > 0 && !selectedResume) {
          const defaultRes = res.data.resumes.find((r) => r.isDefault) || res.data.resumes[0];
          setSelectedResume(defaultRes);
          populateEditFields(defaultRes);
        }
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const populateEditFields = (res) => {
    if (!res || !res.parsedData) return;
    setEditName(res.parsedData.fullName || '');
    setEditEmail(res.parsedData.email || '');
    setEditSkills((res.parsedData.skills || []).join(', '));
    setEditExperienceYears(res.parsedData.experienceYears || 0);
  };

  useEffect(() => {
    fetchResumes();
  }, []);

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.name.match(/\.(pdf|docx|doc)$/i)) {
      addToast('Only PDF and DOCX files are supported.', 'error');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      addToast('File size must be 5MB or smaller.', 'error');
      return;
    }

    const formData = new FormData();
    formData.append('resume', file);

    setUploading(true);
    try {
      const res = await api.post('/resumes/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data.success) {
        addToast('Resume uploaded and structured skills parsed!', 'success');
        fetchResumes();
        setSelectedResume(res.data.resume);
        populateEditFields(res.data.resume);
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSetDefault = async (id) => {
    try {
      const res = await api.post(`/resumes/${id}/set-default`);
      if (res.data.success) {
        addToast('Default resume updated', 'success');
        fetchResumes();
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to permanently delete this resume?')) return;
    try {
      const res = await api.delete(`/resumes/${id}`);
      if (res.data.success) {
        addToast('Resume file permanently removed', 'success');
        setSelectedResume(null);
        fetchResumes();
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleSaveParsedData = async () => {
    if (!selectedResume) return;
    try {
      const skillsArray = editSkills
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);

      const updatedParsedData = {
        ...selectedResume.parsedData,
        fullName: editName,
        email: editEmail,
        skills: skillsArray,
        experienceYears: Number(editExperienceYears) || 0,
      };

      const res = await api.patch(`/resumes/${selectedResume._id}`, {
        parsedData: updatedParsedData,
      });

      if (res.data.success) {
        addToast('Resume parsed information successfully updated!', 'success');
        setIsEditing(false);
        setSelectedResume(res.data.resume);
        fetchResumes();
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDownloadFile = async (resumeId, filename) => {
    try {
      const response = await api.get(`/resumes/${resumeId}/download`, {
        responseType: 'blob',
      });
      const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', filename || 'resume.pdf');
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      addToast(err.message || 'Failed to download resume file', 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="My Resumes"
        description="Upload PDF/DOCX resumes, inspect extracted skills and education, and edit parsed details for AI scoring."
        actions={
          <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={15} /> {uploading ? 'Parsing File...' : 'Upload New Resume'}
            <input
              type="file"
              accept=".pdf,.docx,.doc"
              onChange={handleFileUpload}
              style={{ display: 'none' }}
              disabled={uploading}
            />
          </label>
        }
      />

      <div className="grid-cols-3">
        {/* Left Col: Uploaded Resume Versions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="card">
            <div className="card-title" style={{ marginBottom: '14px' }}>Resume Versions ({resumes.length})</div>

            {loading ? (
              <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)' }}>Loading resumes...</div>
            ) : resumes.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 10px', color: 'var(--text-muted)' }}>
                <FileText size={36} color="var(--border-subtle)" style={{ marginBottom: '8px' }} />
                <p style={{ fontSize: '0.85rem' }}>No resumes uploaded yet.</p>
                <p style={{ fontSize: '0.75rem', marginTop: '4px' }}>Upload a PDF or DOCX file to enable AI matching.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {resumes.map((res) => {
                  const isSel = selectedResume?._id === res._id;
                  return (
                    <div
                      key={res._id}
                      onClick={() => {
                        setSelectedResume(res);
                        populateEditFields(res);
                        setIsEditing(false);
                      }}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-md)',
                        border: isSel ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                        backgroundColor: isSel ? 'var(--primary-light)' : '#ffffff',
                        cursor: 'pointer',
                        transition: 'var(--transition)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text-main)', wordBreak: 'break-all' }}>
                          {res.originalName}
                        </div>
                        {res.isDefault && (
                          <span className="badge badge-success" style={{ fontSize: '0.7rem' }}>
                            Default
                          </span>
                        )}
                      </div>

                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                        Version {res.version} • {(res.fileSize / 1024).toFixed(0)} KB •{' '}
                        {new Date(res.createdAt).toLocaleDateString()}
                      </div>

                      <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                        {!res.isDefault && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSetDefault(res._id);
                            }}
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: '0.72rem', padding: '3px 8px' }}
                          >
                            <Star size={12} /> Set Default
                          </button>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(res._id);
                          }}
                          className="btn btn-danger btn-sm"
                          style={{ fontSize: '0.72rem', padding: '3px 8px' }}
                        >
                          <Trash2 size={12} /> Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Col: Extracted Resume Details & Correction Editor */}
        <div className="resume-details-col" style={{ gridColumn: 'span 2' }}>
          {selectedResume ? (
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    Extracted Resume Profile: {selectedResume.originalName}
                  </div>
                  <div className="card-subtitle">
                    Parsing Status: <span className="badge badge-success">{selectedResume.parsingStatus}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    onClick={() => handleDownloadFile(selectedResume._id, selectedResume.originalName)}
                    className="btn btn-secondary btn-sm"
                    title="Download original file safely via authenticated API"
                  >
                    <Download size={14} /> Download File
                  </button>
                  <button
                    onClick={() => setIsEditing(!isEditing)}
                    className="btn btn-secondary btn-sm"
                  >
                    <Edit3 size={14} /> {isEditing ? 'Cancel Edit' : 'Correct Extracted Info'}
                  </button>
                </div>
              </div>

              {isEditing ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div className="form-group">
                    <label className="form-label">Full Name</label>
                    <input
                      className="form-input"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Email Address</label>
                    <input
                      className="form-input"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Years of Experience</label>
                    <input
                      type="number"
                      className="form-input"
                      value={editExperienceYears}
                      onChange={(e) => setEditExperienceYears(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Skills (Comma-separated)</label>
                    <textarea
                      className="form-textarea"
                      rows={4}
                      value={editSkills}
                      onChange={(e) => setEditSkills(e.target.value)}
                    />
                    <div className="form-hint">
                      Add all technical proficiencies, frameworks, and programming languages here.
                    </div>
                  </div>

                  <button onClick={handleSaveParsedData} className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
                    Save & Recalculate Matches
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  {/* Basic Info */}
                  <div className="resume-info-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
                    <div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>CANDIDATE NAME</div>
                      <div style={{ fontWeight: 700, fontSize: '0.95rem', marginTop: '2px', wordBreak: 'break-word' }}>
                        {selectedResume.parsedData?.fullName || 'Not extracted'}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>CONTACT EMAIL</div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem', marginTop: '2px', wordBreak: 'break-all' }}>
                        {selectedResume.parsedData?.email || 'Not extracted'}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>EXPERIENCE YEARS</div>
                      <div style={{ fontWeight: 700, fontSize: '0.95rem', marginTop: '2px' }}>
                        {selectedResume.parsedData?.experienceYears || 0} Years
                      </div>
                    </div>
                  </div>

                  {/* Skills Cloud */}
                  <div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px' }}>
                      PARSED SKILLS ({selectedResume.parsedData?.skills?.length || 0})
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {(selectedResume.parsedData?.skills || []).map((skill, idx) => (
                        <span key={idx} className="badge badge-neutral" style={{ textTransform: 'capitalize' }}>
                          {skill}
                        </span>
                      ))}
                      {(!selectedResume.parsedData?.skills || selectedResume.parsedData.skills.length === 0) && (
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No skills extracted yet. Click "Correct Extracted Info" to add.</span>
                      )}
                    </div>
                  </div>

                  {/* Work Experience */}
                  <div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px' }}>
                      DERIVED WORK EXPERIENCE
                    </div>
                    {(selectedResume.parsedData?.workExperience || []).map((exp, idx) => (
                      <div key={idx} style={{ padding: '12px', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', marginBottom: '8px' }}>
                        <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>{exp.title}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{exp.company} • {exp.duration}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>{exp.description}</div>
                      </div>
                    ))}
                  </div>

                  {/* Education */}
                  <div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px' }}>
                      EDUCATION
                    </div>
                    {(selectedResume.parsedData?.education || []).map((edu, idx) => (
                      <div key={idx} style={{ padding: '10px 12px', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
                        <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{edu.degree}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{edu.institution}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
              <FileText size={42} color="var(--border-subtle)" style={{ marginBottom: '12px' }} />
              <div style={{ fontWeight: 700 }}>Select or Upload a Resume</div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                Upload your resume in PDF or DOCX format to parse skills and start automatic job scoring.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Resumes;
