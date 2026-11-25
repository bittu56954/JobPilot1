import React, { useState, useEffect } from 'react';
import { Sliders, Save, CheckCircle } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const Preferences = () => {
  const { addToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form State
  const [preferredJobTitles, setPreferredJobTitles] = useState('');
  const [targetSkills, setTargetSkills] = useState('');
  const [preferredLocations, setPreferredLocations] = useState('');
  const [workplaceType, setWorkplaceType] = useState('any');
  const [salaryMin, setSalaryMin] = useState(0);
  const [currency, setCurrency] = useState('USD');
  const [experienceLevel, setExperienceLevel] = useState('any');
  const [minMatchPercentage, setMinMatchPercentage] = useState(80);
  const [dailyApplicationLimit, setDailyApplicationLimit] = useState(10);
  const [excludedCompanies, setExcludedCompanies] = useState('');

  const fetchPreferences = async () => {
    setLoading(true);
    try {
      const res = await api.get('/preferences');
      if (res.data.success && res.data.preferences) {
        const p = res.data.preferences;
        setPreferredJobTitles((p.preferredJobTitles || []).join(', '));
        setTargetSkills((p.targetSkills || []).join(', '));
        setPreferredLocations((p.preferredLocations || []).join(', '));
        setWorkplaceType(p.workplaceType || 'any');
        setSalaryMin(p.salaryMin || 0);
        setCurrency(p.currency || 'USD');
        setExperienceLevel(p.experienceLevel || 'any');
        setMinMatchPercentage(p.minMatchPercentage || 80);
        setDailyApplicationLimit(p.dailyApplicationLimit || 10);
        setExcludedCompanies((p.excludedCompanies || []).join(', '));
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPreferences();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        preferredJobTitles: preferredJobTitles.split(',').map((s) => s.trim()).filter(Boolean),
        targetSkills: targetSkills.split(',').map((s) => s.trim()).filter(Boolean),
        preferredLocations: preferredLocations.split(',').map((s) => s.trim()).filter(Boolean),
        workplaceType,
        salaryMin: Number(salaryMin),
        currency,
        experienceLevel,
        minMatchPercentage: Number(minMatchPercentage),
        dailyApplicationLimit: Number(dailyApplicationLimit),
        excludedCompanies: excludedCompanies.split(',').map((s) => s.trim()).filter(Boolean),
      };

      const res = await api.put('/preferences', payload);
      if (res.data.success) {
        addToast('Job preferences saved successfully!', 'success');
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Job Preferences"
        description="Fine-tune your job-hunting filters, target skills, compensation requirements, and excluded companies."
      />

      <div className="card" style={{ maxWidth: '800px' }}>
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="form-group">
            <label className="form-label">Preferred Job Titles (Comma-separated)</label>
            <input
              className="form-input"
              value={preferredJobTitles}
              onChange={(e) => setPreferredJobTitles(e.target.value)}
              placeholder="e.g. Full Stack Developer, Frontend Engineer, React Architect"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Target Technical Skills</label>
            <input
              className="form-input"
              value={targetSkills}
              onChange={(e) => setTargetSkills(e.target.value)}
              placeholder="e.g. JavaScript, React, Node.js, MongoDB, TypeScript, Docker"
            />
          </div>

          <div className="preferences-2col-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
            <div className="form-group">
              <label className="form-label">Workplace Preference</label>
              <select
                className="form-select"
                value={workplaceType}
                onChange={(e) => setWorkplaceType(e.target.value)}
              >
                <option value="any">Any (Remote, Hybrid, On-Site)</option>
                <option value="remote">Remote Only</option>
                <option value="hybrid">Hybrid</option>
                <option value="on-site">On-Site Only</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Experience Level</label>
              <select
                className="form-select"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
              >
                <option value="any">Any Level</option>
                <option value="entry">Entry Level (0-2 yrs)</option>
                <option value="mid">Mid Level (2-5 yrs)</option>
                <option value="senior">Senior (5+ yrs)</option>
                <option value="lead">Lead / Staff</option>
              </select>
            </div>
          </div>

          <div className="preferences-2col-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
            <div className="form-group">
              <label className="form-label">Minimum Desired Salary ({currency})</label>
              <input
                type="number"
                className="form-input"
                value={salaryMin}
                onChange={(e) => setSalaryMin(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Minimum Match Percentage Threshold (%)</label>
              <input
                type="number"
                min="50"
                max="100"
                className="form-input"
                value={minMatchPercentage}
                onChange={(e) => setMinMatchPercentage(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Preferred Locations (Comma-separated)</label>
            <input
              className="form-input"
              value={preferredLocations}
              onChange={(e) => setPreferredLocations(e.target.value)}
              placeholder="e.g. Remote, San Francisco, New York, Austin"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Excluded Companies</label>
            <input
              className="form-input"
              value={excludedCompanies}
              onChange={(e) => setExcludedCompanies(e.target.value)}
              placeholder="Companies you don't want to match with or apply to"
            />
            <div className="form-hint">
              Jobs from excluded companies will fail hard eligibility checks and will never be auto-applied.
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="btn btn-primary"
            style={{ alignSelf: 'flex-start' }}
          >
            <Save size={16} /> {saving ? 'Saving Preferences...' : 'Save Job Preferences'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Preferences;
