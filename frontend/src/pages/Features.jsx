import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FileText,
  Cpu,
  Search,
  Target,
  Activity,
  Workflow,
  Zap,
  Clock,
  LayoutDashboard,
  ShieldCheck,
  Users,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Sliders,
  ExternalLink
} from 'lucide-react';
import PublicNavbar from '../components/PublicNavbar';
import PublicFooter from '../components/PublicFooter';
import { useAuth } from '../context/AuthContext';

const Features = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleGetStarted = () => {
    if (user) {
      navigate('/dashboard');
    } else {
      navigate('/register');
    }
  };

  const featureList = [
    {
      title: 'Resume Upload & Parsing',
      category: 'Profile & Documents',
      icon: FileText,
      description: 'Upload PDF or DOCX resumes with automated extraction of professional skills, experience history, and contact information.',
      benefits: 'Eliminates repetitive manual profile data entry and establishes structured candidate data for matching.',
      route: '/resumes',
      status: 'Implemented & Active'
    },
    {
      title: 'Intelligent Resume-Job Matching',
      category: 'AI Scoring Engine',
      icon: Cpu,
      description: 'Transparent multi-factor algorithm calculating a weighted alignment score based on skills, experience, responsibilities, and education.',
      benefits: 'Provides clear visibility into candidate compatibility and surfaces critical missing keywords.',
      route: '/matching',
      status: 'Implemented & Active'
    },
    {
      title: 'Job Discovery Engine',
      category: 'Search & Filters',
      icon: Search,
      description: 'Search and filter jobs across leading portals and direct ATS sources with keyword, title, company, and location filtering.',
      benefits: 'Consolidates job search activities into one centralized portal with uniform formatting.',
      route: '/jobs',
      status: 'Implemented & Active'
    },
    {
      title: 'Match Percentage Analysis',
      category: 'Analytics & Insights',
      icon: Target,
      description: 'Inspect detailed percentage breakdowns showing exactly how candidate skills and experience align with job prerequisites.',
      benefits: 'Helps candidates target opportunities where their qualifications demonstrate the highest relevance.',
      route: '/matching',
      status: 'Implemented & Active'
    },
    {
      title: 'High-Match Job Filtering',
      category: 'Precision Search',
      icon: Sliders,
      description: 'Filter search results using a configurable match threshold (75% default) to isolate top-tier matching roles.',
      benefits: 'Saves candidate review time by surfacing high-compatibility jobs immediately.',
      route: '/jobs',
      status: 'Implemented & Active'
    },
    {
      title: 'Application Tracking Pipeline',
      category: 'Pipeline Management',
      icon: Activity,
      description: 'End-to-end status tracking from initial discovery and queueing to verification, employer review, and interviews.',
      benefits: 'Maintains an auditable, timestamped history of all job applications without messy spreadsheets.',
      route: '/applications',
      status: 'Implemented & Active'
    },
    {
      title: 'Supported ATS Integrations',
      category: 'Integrations & Connectors',
      icon: Workflow,
      description: 'Integration support for industry applicant tracking systems including Greenhouse, Lever, and job boards like Naukri & LinkedIn.',
      benefits: 'Standardizes submission payloads across diverse employer recruitment platforms.',
      route: '/integrations',
      status: 'Implemented & Active'
    },
    {
      title: 'Automated Application Assistance',
      category: 'Automation Queue',
      icon: Zap,
      description: 'Autonomous worker queue that processes eligible job applications with intelligent form field mapping and user review gates.',
      benefits: 'Accelerates submission of routine job applications while maintaining candidate oversight for custom questions.',
      route: '/auto-apply',
      status: 'Implemented & Active'
    },
    {
      title: 'Application Status Monitoring',
      category: 'Verification Engine',
      icon: Clock,
      description: 'Automated monitoring that distinguishes between queued submissions, external errors, and verified employer confirmations.',
      benefits: 'Guarantees reliable visibility into application outcomes without false confirmations.',
      route: '/applications',
      status: 'Implemented & Active'
    },
    {
      title: 'Personalized Candidate Dashboard',
      category: 'Control Center',
      icon: LayoutDashboard,
      description: 'Comprehensive portal providing overview statistics, recent application status changes, quick actions, and resume controls.',
      benefits: 'Single unified screen for managing all daily job-search tasks efficiently.',
      route: '/dashboard',
      status: 'Implemented & Active'
    },
    {
      title: 'Secure Authentication & Sessions',
      category: 'Security Architecture',
      icon: ShieldCheck,
      description: 'Enterprise-grade password hashing with bcrypt, JSON Web Tokens stored in secure HTTP-only cookies, and route guard protection.',
      benefits: 'Guarantees safe account access and protects candidate sessions against cross-site threats.',
      route: '/login',
      status: 'Implemented & Active'
    },
    {
      title: 'Multi-User Tenant Data Isolation',
      category: 'Privacy & Isolation',
      icon: Users,
      description: 'Strict database document filtering enforcing complete user boundary isolation for resumes, preferences, and submission logs.',
      benefits: 'Guarantees your personal career documents and submission records remain completely confidential.',
      route: '/preferences',
      status: 'Implemented & Active'
    }
  ];

  return (
    <div className="public-page-wrapper">
      <PublicNavbar />

      <section className="about-hero-section">
        <div className="content-container text-center">
          <div className="hero-badge">
            <Sparkles size={14} color="var(--primary)" />
            <span>Production Capabilities</span>
          </div>
          <h1 className="section-title">Powerful Features. One Intelligent Platform.</h1>
          <p className="section-subtitle">
            Explore the complete suite of capabilities built directly into JobPilot AI. Every feature listed here is backed by working code.
          </p>
        </div>
      </section>

      <section className="section-padding">
        <div className="content-container">
          <div className="features-showcase-grid">
            {featureList.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <div key={idx} className="feature-showcase-card">
                  <div className="feature-card-header">
                    <div className="feature-icon-box">
                      <Icon size={22} color="var(--primary)" />
                    </div>
                    <span className="feature-tag">{feat.category}</span>
                  </div>

                  <h3 className="feature-title">{feat.title}</h3>
                  <p className="feature-desc" style={{ marginBottom: '16px' }}>{feat.description}</p>

                  <div className="feature-benefit-box">
                    <strong className="benefit-label">Core Benefit:</strong>
                    <p className="benefit-text-sm">{feat.benefits}</p>
                  </div>

                  <div className="feature-card-footer">
                    <span className="feature-status-badge">
                      <span className="status-dot"></span>
                      {feat.status}
                    </span>

                    {user ? (
                      <Link to={feat.route} className="feature-link-btn">
                        <span>Open in Dashboard</span>
                        <ArrowRight size={14} />
                      </Link>
                    ) : (
                      <Link to="/login" className="feature-link-btn">
                        <span>Login to Access</span>
                        <ArrowRight size={14} />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Matching Algorithm Spotlight */}
      <section className="section-padding bg-subtle">
        <div className="content-container">
          <div className="feature-spotlight-card">
            <div className="spotlight-content">
              <span className="section-eyebrow">Explainable AI</span>
              <h2 className="spotlight-title">How Our 5-Factor Scoring Works</h2>
              <p className="spotlight-desc">
                Unlike black-box algorithms, JobPilot AI uses a deterministic scoring model with transparent factor weightings so candidates always understand how scores are derived.
              </p>

              <div className="scoring-weights-list">
                <div className="weight-item">
                  <div className="weight-header">
                    <span className="weight-name">Technical Skills Match</span>
                    <span className="weight-percent">40%</span>
                  </div>
                  <div className="weight-bar"><div className="weight-fill" style={{ width: '40%' }}></div></div>
                </div>

                <div className="weight-item">
                  <div className="weight-header">
                    <span className="weight-name">Experience & Seniority Tier</span>
                    <span className="weight-percent">25%</span>
                  </div>
                  <div className="weight-bar"><div className="weight-fill" style={{ width: '25%' }}></div></div>
                </div>

                <div className="weight-item">
                  <div className="weight-header">
                    <span className="weight-name">Role Responsibilities Alignment</span>
                    <span className="weight-percent">15%</span>
                  </div>
                  <div className="weight-bar"><div className="weight-fill" style={{ width: '15%' }}></div></div>
                </div>

                <div className="weight-item">
                  <div className="weight-header">
                    <span className="weight-name">Education & Certifications</span>
                    <span className="weight-percent">10%</span>
                  </div>
                  <div className="weight-bar"><div className="weight-fill" style={{ width: '10%' }}></div></div>
                </div>

                <div className="weight-item">
                  <div className="weight-header">
                    <span className="weight-name">Location & Remote Fit</span>
                    <span className="weight-percent">10%</span>
                  </div>
                  <div className="weight-bar"><div className="weight-fill" style={{ width: '10%' }}></div></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="cta-section">
        <div className="cta-container">
          <div className="cta-box">
            <h2 className="cta-title">Put JobPilot AI Features to Work</h2>
            <p className="cta-desc">
              Get started with resume matching, job discovery, and application tracking today.
            </p>
            <div className="cta-buttons">
              <button onClick={handleGetStarted} className="btn btn-primary btn-hero">
                <span>Get Started</span>
                <ArrowRight size={18} />
              </button>
              <Link to="/about" className="btn btn-secondary btn-hero">
                <span>Learn About the Platform</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
};

export default Features;

