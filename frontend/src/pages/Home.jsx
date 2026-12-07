import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  ArrowRight,
  FileText,
  Cpu,
  Search,
  Sliders,
  Send,
  Workflow,
  Zap,
  Activity,
  LayoutDashboard,
  ShieldCheck,
  Users,
  CheckCircle2,
  Clock,
  ExternalLink,
  Target,
  Sparkles,
  BarChart3,
  Layers,
  Check,
  AlertCircle,
  HelpCircle,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import PublicNavbar from '../components/PublicNavbar';
import PublicFooter from '../components/PublicFooter';
import FounderProfile from '../components/FounderProfile';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const Home = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState(null);

  const toggleFaq = (index) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  // Real backend metrics (fetched dynamically from real endpoints)
  const [platformMetrics, setPlatformMetrics] = useState({
    activeJobsCount: null,
    supportedProvidersCount: 4, // Naukri, LinkedIn, Greenhouse, Lever
    defaultMatchScore: 75,
    apiHealthy: true
  });

  useEffect(() => {
    let isMounted = true;
    const fetchRealData = async () => {
      try {
        const [healthRes, jobsRes] = await Promise.allSettled([
          api.get('/health'),
          api.get('/jobs?limit=1')
        ]);

        if (isMounted) {
          let jobsCount = null;
          if (jobsRes.status === 'fulfilled' && jobsRes.value?.data?.total) {
            jobsCount = jobsRes.value.data.total;
          } else if (jobsRes.status === 'fulfilled' && jobsRes.value?.data?.items) {
            jobsCount = jobsRes.value.data.items.length;
          }

          setPlatformMetrics((prev) => ({
            ...prev,
            activeJobsCount: jobsCount,
            apiHealthy: healthRes.status === 'fulfilled' && healthRes.value?.data?.status === 'healthy'
          }));
        }
      } catch (e) {
        // silent fallback
      }
    };

    fetchRealData();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleGetStarted = () => {
    if (user) {
      navigate('/dashboard');
    } else {
      navigate('/register');
    }
  };

  const scrollToFeatures = () => {
    const elem = document.getElementById('features-section');
    if (elem) {
      elem.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Step-by-step workflow
  const workflowSteps = [
    {
      step: '01',
      title: 'Create Your Account',
      description: 'Create a personal JobPilot AI account with multi-tenant data isolation.',
      icon: Users
    },
    {
      step: '02',
      title: 'Upload Your Resume',
      description: 'Upload your supported PDF or DOCX resume. Automated parsing extracts skills and work history.',
      icon: FileText
    },
    {
      step: '03',
      title: 'Discover Jobs',
      description: 'Explore available opportunities from supported job sources like LinkedIn, Naukri, and ATS portals.',
      icon: Search
    },
    {
      step: '04',
      title: 'Analyze Your Match',
      description: 'Understand how your resume aligns with job requirements through a transparent compatibility breakdown.',
      icon: Cpu
    },
    {
      step: '05',
      title: 'Review Opportunities',
      description: 'Explore job descriptions, company information, and specific application requirements before proceeding.',
      icon: Sliders
    },
    {
      step: '06',
      title: 'Apply',
      description: 'Use supported application integrations or complete actions that require your approval.',
      icon: Zap
    },
    {
      step: '07',
      title: 'Track Applications',
      description: 'Manage application progress, audit logs, and verified confirmation statuses from your personal dashboard.',
      icon: Activity
    }
  ];

  // Implemented Features
  const features = [
    {
      title: 'Resume Upload and Parsing',
      description: 'Upload PDF and DOCX documents with automated extraction of professional skills, work history, and contact details.',
      icon: FileText,
      tag: 'Profile Engine'
    },
    {
      title: 'Intelligent Resume-Job Matching',
      description: 'Deterministic 5-factor scoring engine that calculates granular match scores and highlights missing critical skills.',
      icon: Cpu,
      tag: 'AI Matching'
    },
    {
      title: 'Job Discovery',
      description: 'Explore available opportunities from supported job sources with keyword, title, company, and location filtering.',
      icon: Search,
      tag: 'Discovery'
    },
    {
      title: 'Match Percentage Analysis',
      description: 'Understand how your resume aligns with job requirements through weighted scoring across skills, experience, and education.',
      icon: Target,
      tag: 'Analysis'
    },
    {
      title: 'High-Match Job Filtering',
      description: 'Quickly surface high-compatibility roles with a configurable threshold default of 75% for optimal relevance.',
      icon: Sliders,
      tag: 'Precision'
    },
    {
      title: 'Application Tracking',
      description: 'Comprehensive audit trail tracking every submission step, confirmation timestamp, and employer response note.',
      icon: Activity,
      tag: 'Tracking'
    },
    {
      title: 'Supported ATS Integrations',
      description: 'Direct connector adapters for Greenhouse, Lever, and job boards with automated application payload mapping.',
      icon: Workflow,
      tag: 'Integrations'
    },
    {
      title: 'Automated Application Assistance',
      description: 'Queue and execute job applications with intelligent contextual assistance for supported company application forms.',
      icon: Zap,
      tag: 'Automation'
    },
    {
      title: 'Personal Dashboard',
      description: 'Unified command center featuring live application metrics, recent activities, quick links, and resume controls.',
      icon: LayoutDashboard,
      tag: 'Dashboard'
    },
    {
      title: 'Secure Authentication',
      description: 'Strict JWT session handling, HTTP-only cookie tokens, bcrypt password hashing, and protected route wrappers.',
      icon: ShieldCheck,
      tag: 'Security'
    },
    {
      title: 'Multi-User Data Isolation',
      description: 'Strict database tenant isolation ensuring candidate profiles, credentials, and resumes are completely private.',
      icon: Users,
      tag: 'Privacy'
    },
    {
      title: 'Application Status Monitoring',
      description: 'Real-time lifecycle monitoring distinguishing unconfirmed submissions from verified employer acknowledgments.',
      icon: Clock,
      tag: 'Monitoring'
    }
  ];

  // Common Problems & How JobPilot AI Solves Them
  const problemsAndSolutions = [
    {
      problem: 'Searching across multiple job portals',
      problemDesc: 'Job hunters waste hours navigating disparate websites, fragmented boards, and inconsistent layouts.',
      solution: 'Centralized Discovery Hub',
      solutionDesc: 'JobPilot AI aggregates job opportunities across supported sources into a unified interface with standardized data.'
    },
    {
      problem: 'Finding jobs relevant to your skills',
      problemDesc: 'Keyword searches often return spammy or unrelated positions that waste applicant preparation time.',
      solution: 'Semantic Match Analysis',
      solutionDesc: 'Evaluates required versus preferred competencies against your parsed resume skills before you apply.'
    },
    {
      problem: 'Comparing resumes with job descriptions',
      problemDesc: 'Comparing multi-page job descriptions line-by-line causes mental fatigue and missed qualifications.',
      solution: 'Instant Match Breakdown',
      solutionDesc: 'Highlights matched competencies and flags missing skills directly in an explainable breakdown.'
    },
    {
      problem: 'Repeatedly entering application information',
      problemDesc: 'Retyping work experience, education, and contact details for every new application is tedious and error-prone.',
      solution: 'Automated Profile Mapping',
      solutionDesc: 'Pre-maps parsed candidate profile details into supported ATS forms, saving repetitive typing effort.'
    },
    {
      problem: 'Managing multiple applications',
      problemDesc: 'Spreadsheets quickly become outdated, resulting in lost application links, dates, and requirements.',
      solution: 'Automated Pipeline Dashboard',
      solutionDesc: 'Persists application records, external reference IDs, applied dates, and job descriptions in one place.'
    },
    {
      problem: 'Tracking application progress',
      problemDesc: 'Unclear whether an application was queued, submitted, or confirmed by the employer.',
      solution: 'Verified Lifecycle Tracking',
      solutionDesc: 'Enforces rigorous confirmation distinctions (Applied vs. Applied — Verified) for true transparency.'
    }
  ];

  // FAQs
  const homeFaqs = [
    {
      q: 'What is JobPilot AI?',
      a: 'JobPilot AI is an intelligent SaaS platform designed to help job seekers discover relevant opportunities, understand how their resume matches employer requirements, and manage their job applications in one organized location.'
    },
    {
      q: 'Is JobPilot AI free?',
      a: 'Yes, JobPilot AI offers core free functionality including candidate registration, resume uploading, parsing, job discovery, match scoring, and application tracking.'
    },
    {
      q: 'How do I upload my resume?',
      a: 'After logging into your account, go to the "My Resumes" section in the dashboard and upload your resume in supported PDF or DOCX format (up to 5MB).'
    },
    {
      q: 'How does resume matching work?',
      a: 'JobPilot AI analyzes candidate resume information and compares it against job requirements to calculate a compatibility score across skills, experience, job duties, and education.'
    },
    {
      q: 'Can JobPilot AI automatically apply for jobs?',
      a: 'JobPilot AI can assist with submitting applications through supported ATS integrations (such as Greenhouse and Lever). For positions requiring custom answers or user verification, the system requests your approval.'
    },
    {
      q: 'Does JobPilot AI guarantee interviews?',
      a: 'No. JobPilot AI helps you organize and optimize your job search process, but does not guarantee interviews, shortlisting, or employment offers.'
    },
    {
      q: 'What happens if a job portal requires OTP or CAPTCHA?',
      a: 'JobPilot AI never attempts to bypass security controls or solve CAPTCHAs. When a portal requires human verification, the application status is set to "Requires User Action" so you can complete it securely.'
    },
    {
      q: 'How can I track my applications?',
      a: 'All job applications are logged in your personal dashboard with live statuses, submission dates, company information, and employer links.'
    }
  ];

  return (
    <div className="public-page-wrapper">
      <PublicNavbar />

      {/* SECTION 1: HERO SECTION */}
      <section className="hero-section">
        <div className="hero-container">
          <div className="hero-badge">
            <Sparkles size={14} color="var(--primary)" />
            <span>AI-POWERED JOB SEARCH PLATFORM</span>
            {platformMetrics.apiHealthy && (
              <span className="hero-live-badge">Online</span>
            )}
          </div>

          <h1 className="hero-heading">
            Your Next Career Opportunity <br />
            <span className="hero-highlight">Starts Here.</span>
          </h1>

          <p className="hero-description">
            Discover relevant jobs, understand how your resume matches employer requirements, and manage your job applications with JobPilot AI. Make your job-search journey more organized, efficient, and smarter.
          </p>

          <div className="hero-cta-group">
            <button onClick={handleGetStarted} className="btn btn-primary btn-hero">
              <span>Get Started</span>
              <ArrowRight size={18} />
            </button>

            <button onClick={scrollToFeatures} className="btn btn-secondary btn-hero">
              <span>Explore Features</span>
            </button>
          </div>

          <p className="hero-supporting-tagline">
            One platform. Smarter job discovery. Better application management.
          </p>

          {/* Hero Visual Workflow Mockup / Dashboard Preview */}
          <div className="hero-visual-card">
            <div className="hero-visual-topbar">
              <div className="window-dots">
                <span className="dot dot-red"></span>
                <span className="dot dot-yellow"></span>
                <span className="dot dot-green"></span>
              </div>
              <div className="visual-address-bar">
                <span>jobpilot.ai / candidate / overview</span>
              </div>
            </div>

            <div className="hero-visual-body">
              <div className="visual-pipeline-grid">
                {/* Visual Card 1: Resume Analysis */}
                <div className="visual-subcard">
                  <div className="visual-subcard-header">
                    <FileText size={18} color="var(--primary)" />
                    <span className="subcard-title">Parsed Resume</span>
                    <span className="badge badge-success">Ready</span>
                  </div>
                  <div className="visual-subcard-content">
                    <div className="visual-line line-wide"></div>
                    <div className="visual-tags-row">
                      <span className="visual-tag">React.js</span>
                      <span className="visual-tag">Node.js</span>
                      <span className="visual-tag">MongoDB</span>
                      <span className="visual-tag">REST APIs</span>
                    </div>
                    <span className="visual-microtext">Parsed via pdf-parse / mammoth</span>
                  </div>
                </div>

                {/* Visual Card 2: Job Match Calculation */}
                <div className="visual-subcard highlight-subcard">
                  <div className="visual-subcard-header">
                    <Cpu size={18} color="var(--primary)" />
                    <span className="subcard-title">Score Analysis</span>
                    <span className="badge badge-success">88% Match</span>
                  </div>
                  <div className="visual-subcard-content">
                    <div className="visual-progress-row">
                      <span>Skills Match (40%)</span>
                      <strong className="text-primary">92%</strong>
                    </div>
                    <div className="weight-bar"><div className="weight-fill" style={{ width: '92%' }}></div></div>

                    <div className="visual-progress-row">
                      <span>Experience Alignment (25%)</span>
                      <strong className="text-primary">85%</strong>
                    </div>
                    <div className="weight-bar"><div className="weight-fill" style={{ width: '85%' }}></div></div>
                  </div>
                </div>

                {/* Visual Card 3: Application Tracking */}
                <div className="visual-subcard">
                  <div className="visual-subcard-header">
                    <Activity size={18} color="var(--primary)" />
                    <span className="subcard-title">Pipeline Tracking</span>
                    <span className="badge badge-info">Verified</span>
                  </div>
                  <div className="visual-subcard-content">
                    <div className="visual-status-row">
                      <span className="status-dot"></span>
                      <span className="status-label">Greenhouse ATS Integration</span>
                    </div>
                    <div className="visual-status-pill">
                      <span>Status: Applied — Verified</span>
                    </div>
                    <span className="visual-microtext">External confirmation ID verified</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Metrics Bar */}
          <div className="hero-metrics-bar">
            <div className="hero-metric-item">
              <span className="metric-value">75%</span>
              <span className="metric-label">Default Match Threshold</span>
            </div>
            <div className="hero-metric-divider" />
            <div className="hero-metric-item">
              <span className="metric-value">100%</span>
              <span className="metric-label">Private & Isolated Data</span>
            </div>
            <div className="hero-metric-divider" />
            <div className="hero-metric-item">
              <span className="metric-value">ATS + Boards</span>
              <span className="metric-label">Supported Connectors</span>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: TRUST AND VALUE PROPOSITION */}
      <section className="section-padding bg-subtle">
        <div className="content-container">
          <div className="section-header">
            <span className="section-eyebrow">Centralized Architecture</span>
            <h2 className="section-title">Everything You Need to Organize Your Job Search</h2>
            <p className="section-subtitle">
              JobPilot AI brings multiple job-search activities into one centralized platform. From uploading resumes and discovering indexed listings to analyzing compatibility and tracking every submission stage.
            </p>
          </div>

          <div className="trust-grid-4">
            <div className="trust-card">
              <div className="trust-icon-box">
                <FileText size={22} color="var(--primary)" />
              </div>
              <h4 className="trust-card-title">Structured Resume Extraction</h4>
              <p className="trust-card-desc">
                Automated document parsing for PDF and DOCX files extracts technical skills, education, and experience directly into your candidate profile.
              </p>
            </div>

            <div className="trust-card">
              <div className="trust-icon-box">
                <Search size={22} color="var(--primary)" />
              </div>
              <h4 className="trust-card-title">Unified Job Discovery</h4>
              <p className="trust-card-desc">
                Access curated opportunities aggregated across supported portals including LinkedIn, Naukri, and ATS job feeds in a standardized format.
              </p>
            </div>

            <div className="trust-card">
              <div className="trust-icon-box">
                <Cpu size={22} color="var(--primary)" />
              </div>
              <h4 className="trust-card-title">Explainable Match Engine</h4>
              <p className="trust-card-desc">
                Multi-factor compatibility calculation provides transparent insight into skills overlap, missing qualifications, and overall eligibility.
              </p>
            </div>

            <div className="trust-card">
              <div className="trust-icon-box">
                <ShieldCheck size={22} color="var(--primary)" />
              </div>
              <h4 className="trust-card-title">Auditable Application Logs</h4>
              <p className="trust-card-desc">
                Track every submission with genuine verification checks, timestamped activity logs, and strict multi-user privacy isolation.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FOUNDER & TECHNICAL PRODUCT ARCHITECT */}
      <FounderProfile variant="detailed" />

      {/* SECTION 3: THE PROBLEM WE SOLVE */}
      <section className="section-padding">
        <div className="content-container">
          <div className="section-header">
            <span className="section-eyebrow">Real Challenges & Solutions</span>
            <h2 className="section-title">Job Searching Shouldn't Feel Like a Full-Time Job.</h2>
            <p className="section-subtitle">
              Job seekers face friction at every turn. See how JobPilot AI replaces repetitive manual tasks with structured organization.
            </p>
          </div>

          <div className="comparison-grid">
            {problemsAndSolutions.map((item, idx) => (
              <div key={idx} className="problem-solution-card">
                <div className="problem-block">
                  <div className="ps-badge badge-problem">Common Challenge</div>
                  <h4 className="ps-title">{item.problem}</h4>
                  <p className="ps-desc">{item.problemDesc}</p>
                </div>
                <div className="ps-divider">
                  <div className="ps-arrow">↓</div>
                </div>
                <div className="solution-block">
                  <div className="ps-badge badge-solution">JobPilot AI Solution</div>
                  <h4 className="ps-title text-primary">{item.solution}</h4>
                  <p className="ps-desc">{item.solutionDesc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 4: HOW JOBPILOT AI WORKS */}
      <section className="section-padding bg-subtle" id="how-it-works">
        <div className="content-container">
          <div className="section-header">
            <span className="section-eyebrow">Step-By-Step Workflow</span>
            <h2 className="section-title">Your Job Search Journey, Simplified.</h2>
            <p className="section-subtitle">
              A disciplined 7-step pipeline designed to streamline your search from account creation to confirmed application.
            </p>
          </div>

          <div className="workflow-grid">
            {workflowSteps.map((step, idx) => {
              const Icon = step.icon;
              return (
                <div key={idx} className="workflow-card">
                  <div className="workflow-card-top">
                    <span className="workflow-number">{step.step}</span>
                    <div className="workflow-icon-box">
                      <Icon size={20} color="var(--primary)" />
                    </div>
                  </div>
                  <h3 className="workflow-title">{step.title}</h3>
                  <p className="workflow-desc">{step.description}</p>
                </div>
              );
            })}
          </div>

          <div className="text-center" style={{ marginTop: '36px' }}>
            <Link to="/how-it-works" className="btn btn-secondary">
              <span>View Detailed Workflow & Status Definitions</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 4.5: COMPLETE STEP-BY-STEP USER MANUAL & USAGE GUIDE */}
      <section className="section-padding" style={{ backgroundColor: '#ffffff', borderTop: '1px solid var(--border-light)', borderBottom: '1px solid var(--border-light)' }}>
        <div className="content-container">
          <div className="section-header">
            <span className="section-eyebrow" style={{ color: 'var(--primary)', fontWeight: 700, letterSpacing: '0.05em' }}>
              PRACTICAL STEP-BY-STEP MANUAL
            </span>
            <h2 className="section-title">How To Use JobPilot AI & How The System Works</h2>
            <p className="section-subtitle">
              Follow this comprehensive walkthrough to set up your profile, configure automated job matching, and manage genuine applications safely from start to finish.
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', marginTop: '32px' }}>
            
            {/* Guide Card 1 */}
            <div className="card" style={{ padding: '24px', borderRadius: '12px', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '14px', backgroundColor: 'var(--bg-card)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-dark)', fontWeight: 800 }}>
                  01
                </div>
                <div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>Register & Secure Profile</h3>
                  <span style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 600 }}>Account & Privacy Isolation</span>
                </div>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                Start by registering your account with your full name, email, and a secure password. Each candidate receives a dedicated, multi-tenant isolated environment where resumes and application credentials are never exposed or shared with other candidates.
              </p>
              <div style={{ fontSize: '0.78rem', backgroundColor: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '8px', borderLeft: '3px solid var(--primary)' }}>
                <strong>User Action:</strong> Navigate to <em>Sign Up</em>, enter your details, and verify session access on your dashboard.
              </div>
            </div>

            {/* Guide Card 2 */}
            <div className="card" style={{ padding: '24px', borderRadius: '12px', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '14px', backgroundColor: 'var(--bg-card)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-dark)', fontWeight: 800 }}>
                  02
                </div>
                <div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>Upload PDF / DOCX Resume</h3>
                  <span style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 600 }}>Automated Skill Extraction</span>
                </div>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                Upload your latest resume in PDF or Word (DOCX) format up to 50MB. Our document engine parses technical skills (e.g. React, Node, Python, SQL), total career experience, degree qualifications, and preferred role designations automatically.
              </p>
              <div style={{ fontSize: '0.78rem', backgroundColor: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '8px', borderLeft: '3px solid var(--primary)' }}>
                <strong>User Action:</strong> Click <em>Select & Upload Resume</em> on Dashboard or the <em>My Resumes</em> tab to upload and set your default resume.
              </div>
            </div>

            {/* Guide Card 3 */}
            <div className="card" style={{ padding: '24px', borderRadius: '12px', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '14px', backgroundColor: 'var(--bg-card)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-dark)', fontWeight: 800 }}>
                  03
                </div>
                <div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>Configure Screening Answers</h3>
                  <span style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 600 }}>Auto-Answer Questionnaire</span>
                </div>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                Set your verified candidate profile facts under <em>Screening Answers</em>, including Current CTC, Expected CTC, Notice Period (e.g., 15 Days / Immediate), and preferred locations. The agent uses these exact facts whenever an employer modal asks standard questions.
              </p>
              <div style={{ fontSize: '0.78rem', backgroundColor: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '8px', borderLeft: '3px solid var(--primary)' }}>
                <strong>User Action:</strong> Open <em>Auto-Apply &gt; Screening Answers</em> and save your CTC, notice period, and preferred work mode.
              </div>
            </div>

            {/* Guide Card 4 */}
            <div className="card" style={{ padding: '24px', borderRadius: '12px', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '14px', backgroundColor: 'var(--bg-card)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-dark)', fontWeight: 800 }}>
                  04
                </div>
                <div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>Understand Match Scoring</h3>
                  <span style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 600 }}>Exact Dynamic Percentages</span>
                </div>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                Every position is evaluated using a 5-factor weighted algorithm: Skills Match (40%), Experience (25%), Description Relevance (15%), Education (10%), and Preferences (10%). Rather than a flat percentage, your match score reflects the exact alignment of your tech stack.
              </p>
              <div style={{ fontSize: '0.78rem', backgroundColor: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '8px', borderLeft: '3px solid var(--primary)' }}>
                <strong>Safety Rule:</strong> Only positions with a 75%+ match score are submitted automatically. Non-technical or unrelated roles are rejected.
              </div>
            </div>

            {/* Guide Card 5 */}
            <div className="card" style={{ padding: '24px', borderRadius: '12px', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '14px', backgroundColor: 'var(--bg-card)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-dark)', fontWeight: 800 }}>
                  05
                </div>
                <div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>Start & Stop Continuous Agent</h3>
                  <span style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 600 }}>5-Hour Active Application Session</span>
                </div>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                Clicking <strong>Start Auto-Apply</strong> connects your job platform and launches a continuous 5-hour runner. It paginates through fresh vacancies (Remote, Hybrid, and On-site) and submits genuine applications with natural delays. Clicking <strong>Stop Auto-Apply</strong> closes the run immediately.
              </p>
              <div style={{ fontSize: '0.78rem', backgroundColor: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '8px', borderLeft: '3px solid var(--primary)' }}>
                <strong>User Control:</strong> You have full power to start or stop the agent at any moment directly from the Auto-Apply panel.
              </div>
            </div>

            {/* Guide Card 6 */}
            <div className="card" style={{ padding: '24px', borderRadius: '12px', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '14px', backgroundColor: 'var(--bg-card)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-dark)', fontWeight: 800 }}>
                  06
                </div>
                <div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>Track Genuine Submissions</h3>
                  <span style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 600 }}>Live Audit & Application Proof</span>
                </div>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                Review confirmed submissions in your Dashboard table with official job links, exact match percentages, company names, submission timestamps, and questions answered. If an employer requires OTP or CAPTCHA, it is safely paused for your 1-click continuation.
              </p>
              <div style={{ fontSize: '0.78rem', backgroundColor: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '8px', borderLeft: '3px solid var(--primary)' }}>
                <strong>Verification:</strong> Click <em>Verify Status</em> next to any application or open the <em>Official Job Link</em> to verify on the portal directly.
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* SECTION 5: FEATURES */}
      <section className="section-padding" id="features-section">
        <div className="content-container">
          <div className="section-header">
            <span className="section-eyebrow">Core Capabilities</span>
            <h2 className="section-title">Powerful Features. One Intelligent Platform.</h2>
            <p className="section-subtitle">
              Every feature listed below is powered by actual codebase services and database models.
            </p>
          </div>

          <div className="features-grid">
            {features.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <div key={idx} className="feature-card">
                  <div className="feature-card-header">
                    <div className="feature-icon-box">
                      <Icon size={22} color="var(--primary)" />
                    </div>
                    <span className="feature-tag">{feat.tag}</span>
                  </div>
                  <h3 className="feature-title">{feat.title}</h3>
                  <p className="feature-desc">{feat.description}</p>
                </div>
              );
            })}
          </div>

          <div className="text-center" style={{ marginTop: '36px' }}>
            <Link to="/features" className="btn btn-secondary">
              <span>Explore All Feature Details</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 6: RESUME MATCHING EXPLANATION */}
      <section className="section-padding bg-subtle">
        <div className="content-container">
          <div className="matching-explanation-card">
            <div className="matching-text-col">
              <span className="section-eyebrow">Explainable Compatibility</span>
              <h2 className="section-title" style={{ textAlign: 'left', marginBottom: '16px' }}>
                Find Opportunities That Match Your Skills.
              </h2>
              <p className="section-subtitle" style={{ textAlign: 'left', margin: '0 0 20px 0' }}>
                JobPilot AI analyzes candidate resume information and compares it against job requirements to calculate an objective compatibility score.
              </p>

              <div className="matching-points-list">
                <div className="matching-point">
                  <CheckCircle2 size={18} color="var(--primary)" className="point-icon" />
                  <div>
                    <strong>Skills Matching (40% Weight):</strong>
                    <p>Calculates overlap between your parsed technical proficiencies and employer prerequisite skills.</p>
                  </div>
                </div>

                <div className="matching-point">
                  <CheckCircle2 size={18} color="var(--primary)" className="point-icon" />
                  <div>
                    <strong>Experience Comparison (25% Weight):</strong>
                    <p>Compares candidate career history and seniority against position seniority tiers.</p>
                  </div>
                </div>

                <div className="matching-point">
                  <CheckCircle2 size={18} color="var(--primary)" className="point-icon" />
                  <div>
                    <strong>Job Requirement Alignment (15% Weight):</strong>
                    <p>Evaluates role responsibility relevance and core competencies outlined in the description.</p>
                  </div>
                </div>

                <div className="matching-point">
                  <CheckCircle2 size={18} color="var(--primary)" className="point-icon" />
                  <div>
                    <strong>Configurable Matching Threshold:</strong>
                    <p>Allows candidates to set their desired match sensitivity, defaulting to a high-relevance baseline of 75%.</p>
                  </div>
                </div>
              </div>

              <div className="ethical-disclaimer-box">
                <AlertCircle size={18} color="var(--primary)" />
                <span>
                  <strong>Important Notice:</strong> While a high match percentage indicates strong qualification alignment, JobPilot AI does not claim or guarantee that a high match guarantees an interview or job offer.
                </span>
              </div>
            </div>

            <div className="matching-visual-col">
              <div className="card" style={{ padding: '24px' }}>
                <h4 className="card-title" style={{ marginBottom: '16px' }}>5-Factor Weight Breakdown</h4>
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
                      <span className="weight-name">Experience & Seniority</span>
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
                      <span className="weight-name">Education & Credentials</span>
                      <span className="weight-percent">10%</span>
                    </div>
                    <div className="weight-bar"><div className="weight-fill" style={{ width: '10%' }}></div></div>
                  </div>
                  <div className="weight-item">
                    <div className="weight-header">
                      <span className="weight-name">Location / Remote Fit</span>
                      <span className="weight-percent">10%</span>
                    </div>
                    <div className="weight-bar"><div className="weight-fill" style={{ width: '10%' }}></div></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 7: APPLICATION MANAGEMENT */}
      <section className="section-padding">
        <div className="content-container">
          <div className="section-header">
            <span className="section-eyebrow">Honest Pipeline Tracking</span>
            <h2 className="section-title">Stay Organized Throughout Your Job Search.</h2>
            <p className="section-subtitle">
              Manage your application records, submission timestamps, and employer responses in one structured pipeline with genuine status verification.
            </p>
          </div>

          <div className="status-grid-row">
            <div className="app-status-card">
              <span className="badge badge-success">Applied — Verified</span>
              <h4 className="app-status-title">External Confirmation Received</h4>
              <p className="app-status-desc">
                Verified only when an official confirmation token, employer receipt, or confirmation URL is validated.
              </p>
            </div>

            <div className="app-status-card">
              <span className="badge badge-warning">Awaiting Approval</span>
              <h4 className="app-status-title">Candidate Review Required</h4>
              <p className="app-status-desc">
                Custom employer questions or essay prompts are presented for candidate sign-off prior to submission.
              </p>
            </div>

            <div className="app-status-card">
              <span className="badge badge-warning">Requires User Action</span>
              <h4 className="app-status-title">Security or Portal Gate</h4>
              <p className="app-status-desc">
                Portal requires multi-factor authentication (OTP) or anti-bot verification that must be completed directly by the user.
              </p>
            </div>

            <div className="app-status-card">
              <span className="badge badge-danger">Submission Failed</span>
              <h4 className="app-status-title">Transparent Error Logging</h4>
              <p className="app-status-desc">
                If an application is rejected by the employer's portal or the job has closed, the exact failure reason is recorded.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 8: WHY CHOOSE JOBPILOT AI? */}
      <section className="section-padding bg-subtle">
        <div className="content-container">
          <div className="section-header">
            <span className="section-eyebrow">Practical Advantages</span>
            <h2 className="section-title">Spend Less Time Managing Your Search. More Time Preparing for Your Future.</h2>
            <p className="section-subtitle">
              JobPilot AI helps candidates streamline administrative job-search tasks so they can focus on what matters most.
            </p>
          </div>

          <div className="why-choose-layout">
            <div className="why-choose-card">
              <h3 className="why-choose-heading">Direct Candidate Benefits</h3>
              <p className="why-choose-intro">
                Designed around measurable efficiency, objective compatibility matching, and honest progress tracking.
              </p>

              <div className="benefit-list">
                <div className="benefit-item">
                  <div className="benefit-check"><Check size={16} /></div>
                  <span className="benefit-text">Save time on repetitive job-search activities and form filling.</span>
                </div>
                <div className="benefit-item">
                  <div className="benefit-check"><Check size={16} /></div>
                  <span className="benefit-text">Discover opportunities relevant to your verified technical skills and seniority.</span>
                </div>
                <div className="benefit-item">
                  <div className="benefit-check"><Check size={16} /></div>
                  <span className="benefit-text">Understand resume compatibility through transparent, explainable factor scoring.</span>
                </div>
                <div className="benefit-item">
                  <div className="benefit-check"><Check size={16} /></div>
                  <span className="benefit-text">Organize job applications and eliminate disparate spreadsheet tracking.</span>
                </div>
                <div className="benefit-item">
                  <div className="benefit-check"><Check size={16} /></div>
                  <span className="benefit-text">Reduce manual tracking effort with timestamped audit records.</span>
                </div>
                <div className="benefit-item">
                  <div className="benefit-check"><Check size={16} /></div>
                  <span className="benefit-text">Manage job-search activities in one centralized, distraction-free environment.</span>
                </div>
                <div className="benefit-item">
                  <div className="benefit-check"><Check size={16} /></div>
                  <span className="benefit-text">Maintain better visibility into application progress from submission to review.</span>
                </div>
              </div>

              <div className="benefit-note">
                <AlertCircle size={18} color="var(--primary)" />
                <span>
                  <strong>Ethical Automation:</strong> JobPilot AI respects hiring systems. We never promise guaranteed interviews, job offers, or employer shortlisting.
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 10: FAQ PREVIEW */}
      <section className="section-padding bg-subtle" id="faq">
        <div className="content-container">
          <div className="section-header">
            <span className="section-eyebrow">Frequently Asked Questions</span>
            <h2 className="section-title">Common Questions About JobPilot AI</h2>
            <p className="section-subtitle">
              Clear, transparent answers about how the platform operates.
            </p>
          </div>

          <div className="faq-accordion-container">
            {homeFaqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx} className={`faq-item ${isOpen ? 'open' : ''}`}>
                  <button
                    className="faq-question-btn"
                    onClick={() => toggleFaq(idx)}
                    aria-expanded={isOpen}
                  >
                    <span className="faq-question-text">{faq.q}</span>
                    <span className="faq-toggle-icon">
                      {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="faq-answer-pane">
                      <p>{faq.a}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="text-center" style={{ marginTop: '28px' }}>
            <Link to="/about#faq" className="btn btn-secondary">
              <span>View All FAQs on About Page</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 11: FINAL CALL TO ACTION */}
      <section className="cta-section">
        <div className="cta-container">
          <div className="cta-box">
            <div className="cta-badge">Ready to Make Your Job Search Smarter?</div>
            <h2 className="cta-title">Ready to Make Your Job Search Smarter?</h2>
            <p className="cta-desc">
              Create your account, upload your resume, discover relevant opportunities, and organize your job applications with JobPilot AI.
            </p>
            <div className="cta-buttons">
              <button onClick={handleGetStarted} className="btn btn-primary btn-hero">
                <span>Get Started</span>
                <ArrowRight size={18} />
              </button>
              <Link to="/how-it-works" className="btn btn-secondary btn-hero">
                <span>Explore How It Works</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 12: PROFESSIONAL FOOTER */}
      <PublicFooter />
    </div>
  );
};

export default Home;
