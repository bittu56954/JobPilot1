import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  FileText,
  Search,
  Cpu,
  Sliders,
  Send,
  Activity,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Workflow,
  Sparkles,
  HelpCircle,
  Clock,
  ExternalLink
} from 'lucide-react';
import PublicNavbar from '../components/PublicNavbar';
import PublicFooter from '../components/PublicFooter';
import { useAuth } from '../context/AuthContext';

const HowItWorks = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleGetStarted = () => {
    if (user) {
      navigate('/dashboard');
    } else {
      navigate('/register');
    }
  };

  const steps = [
    {
      step: '01',
      title: 'Create Your Account',
      summary: 'Register your secure JobPilot AI profile with multi-user tenant isolation.',
      expectedAction: 'Provide your name, valid email, and secure password (minimum 6 characters). Headline is optional.',
      verificationNote: 'Passwords are cryptographically hashed with bcrypt. User sessions use HTTP-only authentication cookies.',
      icon: Users
    },
    {
      step: '02',
      title: 'Upload Your Resume',
      summary: 'Upload your standard PDF or DOCX resume for automated information extraction.',
      expectedAction: 'Upload a resume file (up to 5MB). The system automatically parses your profile, core technical skills, and experience.',
      verificationNote: 'Document parser extracts work history, job titles, and recognized technical skills into your structured candidate profile.',
      icon: FileText
    },
    {
      step: '03',
      title: 'Discover Jobs',
      summary: 'Explore aggregated job listings from supported platforms and verified ATS boards.',
      expectedAction: 'Filter jobs by title, department, company name, location, and remote eligibility.',
      verificationNote: 'Listings reflect genuine indexed opportunities from LinkedIn, Naukri, Greenhouse, and Lever integrations.',
      icon: Search
    },
    {
      step: '04',
      title: 'Analyze Your Match',
      summary: 'Inspect explainable compatibility scores generated across multiple relevance factors.',
      expectedAction: 'View individual job match breakdowns to discover aligned qualifications and identify missing keywords.',
      verificationNote: 'Scoring engine weights: Skills (40%), Experience (25%), Responsibilities (15%), Education (10%), and Location (10%).',
      icon: Cpu
    },
    {
      step: '05',
      title: 'Review Opportunities',
      summary: 'Examine detailed role requirements, compensation ranges (when provided), and required actions.',
      expectedAction: 'Carefully review the employer’s job description and confirm your interest before initiating any application step.',
      verificationNote: 'High-match threshold is configurable (75% default) to maintain high relevance and prevent spray-and-pray submissions.',
      icon: Sliders
    },
    {
      step: '06',
      title: 'Apply (Assisted or Connector-Driven)',
      summary: 'Submit through verified ATS connectors or proceed with candidate approval for complex application forms.',
      expectedAction: 'Click Apply or configure queue rules. When forms present CAPTCHA or custom questionnaires, user approval is requested.',
      verificationNote: 'Applications are initiated in the automation queue. Clicking Apply submits data to the queue—it is not considered verified until external confirmation is received.',
      icon: Send
    },
    {
      step: '07',
      title: 'Track Applications',
      summary: 'Monitor every stage of your job applications from your centralized candidate dashboard.',
      expectedAction: 'Review live statuses, application history logs, submission timestamps, and external reference IDs.',
      verificationNote: 'Rigorous lifecycle state tracking separates initiated jobs from verified submissions and required user actions.',
      icon: Activity
    }
  ];

  const statusStates = [
    {
      title: 'Job Discovered',
      badge: 'Discovered',
      badgeClass: 'badge-neutral',
      desc: 'Job opportunity has been scraped or indexed from supported sources into the central directory. No application has yet been initiated.'
    },
    {
      title: 'Application Initiated',
      badge: 'Initiated',
      badgeClass: 'badge-info',
      desc: 'Submission payload has been prepared and queued by the candidate or auto-apply worker. Awaiting connector delivery.'
    },
    {
      title: 'Awaiting Approval',
      badge: 'Awaiting Approval',
      badgeClass: 'badge-warning',
      desc: 'Application process identified non-standard questions or customized employer prerequisites requiring explicit candidate sign-off before submission.'
    },
    {
      title: 'Requires User Action',
      badge: 'User Action Required',
      badgeClass: 'badge-warning',
      desc: 'Third-party portal presented a challenge requiring human interaction, such as a multi-factor OTP verification or anti-bot challenge.'
    },
    {
      title: 'Submission Failed',
      badge: 'Failed',
      badgeClass: 'badge-danger',
      desc: 'The remote portal rejected the payload, the position was closed by the employer, or a network timeout occurred. Exact audit error is recorded.'
    },
    {
      title: 'Applied — Verified',
      badge: 'Applied — Verified',
      badgeClass: 'badge-success',
      desc: 'Genuine external confirmation was received directly from the employer ATS or portal (such as confirmation email or unique application ID).',
      highlight: true
    }
  ];

  return (
    <div className="public-page-wrapper">
      <PublicNavbar />

      <section className="about-hero-section">
        <div className="content-container text-center">
          <div className="hero-badge">
            <Sparkles size={14} color="var(--primary)" />
            <span>Complete Architecture Walkthrough</span>
          </div>
          <h1 className="section-title">How JobPilot AI Works</h1>
          <p className="section-subtitle">
            An explainable, user-first journey from resume parsing to verified employer confirmation.
          </p>
        </div>
      </section>

      {/* Step by Step Detail */}
      <section className="section-padding">
        <div className="content-container">
          <div className="section-header">
            <span className="section-eyebrow">The 7-Step Pipeline</span>
            <h2 className="section-title">Your Job Search Journey, Simplified</h2>
            <p className="section-subtitle">
              Every step is engineered to maximize candidate control, transparency, and data privacy.
            </p>
          </div>

          <div className="how-steps-container">
            {steps.map((st, idx) => {
              const Icon = st.icon;
              return (
                <div key={idx} className="how-step-card">
                  <div className="how-step-badge-col">
                    <span className="how-step-number">{st.step}</span>
                    <div className="how-step-icon-box">
                      <Icon size={24} color="var(--primary)" />
                    </div>
                  </div>

                  <div className="how-step-content-col">
                    <h3 className="how-step-title">{st.title}</h3>
                    <p className="how-step-summary">{st.summary}</p>

                    <div className="how-step-actions-box">
                      <div className="how-action-row">
                        <strong className="action-tag">Candidate Action:</strong>
                        <span>{st.expectedAction}</span>
                      </div>
                      <div className="how-action-row">
                        <strong className="system-tag">Platform Logic:</strong>
                        <span>{st.verificationNote}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Status Definitions: Honest Application Verification */}
      <section className="section-padding bg-subtle">
        <div className="content-container">
          <div className="section-header">
            <span className="section-eyebrow">Lifecycle & Integrity</span>
            <h2 className="section-title">Understanding Application Statuses</h2>
            <p className="section-subtitle">
              JobPilot AI never assumes an application was delivered until objective external proof is obtained.
            </p>
          </div>

          <div className="status-definitions-grid">
            {statusStates.map((st, idx) => (
              <div
                key={idx}
                className={`status-def-card ${st.highlight ? 'status-def-highlight' : ''}`}
              >
                <div className="status-def-header">
                  <h4 className="status-def-title">{st.title}</h4>
                  <span className={`badge ${st.badgeClass}`}>{st.badge}</span>
                </div>
                <p className="status-def-desc">{st.desc}</p>
              </div>
            ))}
          </div>

          <div className="verification-truth-banner">
            <ShieldCheck size={24} color="var(--primary)" className="banner-icon" />
            <div>
              <h4 className="truth-title">Our Transparency Standard</h4>
              <p className="truth-text">
                Simply clicking "Apply" or submitting an automated payload will never mark an application as <strong>Applied — Verified</strong>. That designation is reserved strictly for cases where a valid ATS confirmation token, confirmation URL, or employer acknowledgment email is verified.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="cta-section">
        <div className="cta-container">
          <div className="cta-box">
            <h2 className="cta-title">Ready to Experience the Workflow?</h2>
            <p className="cta-desc">
              Create your account, upload your resume, and discover how our structured process keeps your job search organized.
            </p>
            <div className="cta-buttons">
              <button onClick={handleGetStarted} className="btn btn-primary btn-hero">
                <span>Get Started</span>
                <ArrowRight size={18} />
              </button>
              <Link to="/features" className="btn btn-secondary btn-hero">
                <span>Explore All Features</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
};

export default HowItWorks;

