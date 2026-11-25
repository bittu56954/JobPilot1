import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Cpu,
  Layers,
  FileText,
  Search,
  Zap,
  Sliders,
  Clock,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Server,
  Database,
  Lock,
  Workflow,
  Eye,
  AlertTriangle,
  Sparkles,
  Target
} from 'lucide-react';
import PublicNavbar from '../components/PublicNavbar';
import PublicFooter from '../components/PublicFooter';
import FounderProfile from '../components/FounderProfile';
import { useAuth } from '../context/AuthContext';

const About = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState(null);

  const toggleFaq = (index) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  const handleGetStarted = () => {
    if (user) {
      navigate('/dashboard');
    } else {
      navigate('/register');
    }
  };

  // Section 2: Complete User Journey
  const userJourneySteps = [
    {
      step: 'Step 1',
      title: 'Create an Account',
      summary: 'Register using valid credentials and log in securely.',
      details: [
        'Registration requires name, valid email, and secure password (minimum 6 characters).',
        'Optional professional headline helps personalize job discovery matches.',
        'Passwords are cryptographically salted and hashed using bcrypt before database persistence.',
        'Protected JWT tokens are stored in secure HTTP-only cookies to safeguard your session.'
      ]
    },
    {
      step: 'Step 2',
      title: 'Upload Your Resume',
      summary: 'Upload a supported PDF or DOCX resume for automated information extraction.',
      details: [
        'Supports standard industry formats: PDF (via pdf-parse) and DOCX (via mammoth).',
        'File size limit is enforced at 5MB with strict MIME type validation.',
        'The parsing engine extracts professional skills, education history, and estimated work experience.',
        'Resumes are strictly isolated and stored in private directories accessible only by the authenticated owner.'
      ]
    },
    {
      step: 'Step 3',
      title: 'Discover Jobs',
      summary: 'Discover available job opportunities from supported job platforms and ATS engines.',
      details: [
        'Access job listings aggregated from LinkedIn, Naukri, and ATS job feeds.',
        'Search dynamic listings by keywords, target titles, hiring companies, and work locations.',
        'Filter opportunities by remote availability, minimum match score, and posting date.'
      ]
    },
    {
      step: 'Step 4',
      title: 'Resume Matching',
      summary: 'Compare candidate resume skills and experience against job requirements.',
      details: [
        'Deterministic 5-factor scoring engine with explainable weights:',
        '• Skills Match: 40% (direct and synonym overlap)',
        '• Experience Relevance: 25% (years in industry vs. job seniority tier)',
        '• Responsibilities Relevance: 15% (job description keyword semantic overlap)',
        '• Education & Certifications: 10% (degree and credential presence)',
        '• Location & Work Preference: 10% (remote match or geographic proximity)',
        'Configurable eligibility threshold with a confirmed application default of 75%.'
      ]
    },
    {
      step: 'Step 5',
      title: 'Review Job Opportunities',
      summary: 'Inspect comprehensive job details before deciding to apply.',
      details: [
        'Review complete job title, company name, department, location, and full job description.',
        'Examine missing technical skills flagged by the match engine before submitting.',
        'Verify required application questions, compensation tier, and application deadlines.'
      ]
    },
    {
      step: 'Step 6',
      title: 'Submit Application',
      summary: 'Submit through verified platform connectors, direct ATS endpoints, or automated assistance.',
      details: [
        'Leverage automated payload mapping for supported ATS forms (Greenhouse, Lever).',
        'If an application requires custom essay answers or multi-factor credentials, candidate action is flagged.',
        'Clicking Apply submits data into the execution queue; verification requires direct employer confirmation.'
      ]
    },
    {
      step: 'Step 7',
      title: 'Track Applications',
      summary: 'Monitor every stage of your career pipeline from your centralized dashboard.',
      details: [
        'Track statuses: Discovered, Initiated, Awaiting Approval, Requires User Action, Failed, and Applied — Verified.',
        'Review historical application records with exact timestamps, employer links, and response notes.',
        'Eliminates the chaos of managing disparate spreadsheet trackers across multiple job platforms.'
      ]
    }
  ];

  // Comprehensive FAQs
  const faqs = [
    {
      q: 'What is JobPilot AI?',
      a: 'JobPilot AI is an intelligent, user-guided career platform designed to help job seekers discover relevant opportunities, evaluate resume compatibility against job descriptions, and organize their job applications in one centralized dashboard.'
    },
    {
      q: 'Is JobPilot AI free to use?',
      a: 'JobPilot AI provides core free capabilities for candidate registration, resume uploading, parsing, job discovery, match scoring, and manual application tracking. Advanced automation quotas and high-volume scheduling can be managed via subscription plans.'
    },
    {
      q: 'How do I upload and manage my resume?',
      a: 'Once authenticated, navigate to the "My Resumes" section in your dashboard. You can upload files in PDF or DOCX format (up to 5MB). The platform parses your skills and work history automatically and marks your preferred default resume for job matching.'
    },
    {
      q: 'How does the resume matching score work?',
      a: 'Our deterministic matching engine calculates a compatibility percentage across five weighted categories: Technical Skills (40%), Experience Level (25%), Responsibilities (15%), Education & Certifications (10%), and Location Preference (10%). By default, roles scoring 75% or higher are classified as High Match.'
    },
    {
      q: 'Can JobPilot AI automatically apply for jobs on my behalf?',
      a: 'Yes, JobPilot AI features an automated application worker for supported ATS integrations (such as Greenhouse and Lever). However, our system operates under strict ethical guardrails: if an application form contains complex subjective questions, OTP gates, or CAPTCHA challenges, it is flagged as "Requires User Action" for your review.'
    },
    {
      q: 'Does JobPilot AI guarantee interviews or job offers?',
      a: 'No. JobPilot AI is a productivity and workflow management tool. We do not guarantee interviews, test shortlists, or employment offers. Final hiring decisions rest entirely with the prospective employers.'
    },
    {
      q: 'What happens if a job portal requires OTP or CAPTCHA?',
      a: 'JobPilot AI never attempts to bypass security controls, solve CAPTCHAs, or intercept verification codes. When a third-party portal presents a challenge, the application state transitions to "Requires User Action," allowing you to complete the step securely in your browser.'
    },
    {
      q: 'How can I track my applications?',
      a: 'Every application—whether initiated manually or via automated assistance—is tracked in your Applications pipeline. You can view submission timestamps, current status, company details, external reference IDs, and direct employer listing URLs.'
    }
  ];

  return (
    <div className="public-page-wrapper">
      <PublicNavbar />

      {/* Hero Section */}
      <section className="about-hero-section">
        <div className="content-container text-center">
          <div className="hero-badge">
            <Sparkles size={14} color="var(--primary)" />
            <span>Company Mission & Architecture</span>
          </div>
          <h1 className="section-title">About JobPilot AI</h1>
          <p className="section-subtitle">
            An intelligent SaaS platform engineered to eliminate chaos from the modern job search through explainable AI, ethical automation, and disciplined pipeline tracking.
          </p>
        </div>
      </section>

      {/* 1. Purpose & Vision */}
      <section className="section-padding">
        <div className="content-container">
          <div className="about-intro-grid">
            <div className="about-intro-card">
              <h3 className="about-card-title">Our Purpose</h3>
              <p className="about-card-text">
                The modern hiring landscape is fragmented across dozens of disparate job boards, lengthy ATS application portals, and opaque screening algorithms. Our purpose is to give job seekers clear visibility, objective resume feedback, and organized tools to manage their job search journey effectively.
              </p>
            </div>

            <div className="about-intro-card">
              <h3 className="about-card-title">The Problems We Solve</h3>
              <p className="about-card-text">
                Candidates frequently experience search fatigue, submit resumes to mismatched positions, re-enter the same profile information dozens of times, and lose track of submitted applications across different job boards. JobPilot AI centralizes these tasks into one cohesive, automated platform.
              </p>
            </div>

            <div className="about-intro-card">
              <h3 className="about-card-title">Our Vision</h3>
              <p className="about-card-text">
                To build transparent, trustworthy, and user-centric software that empowers candidates to make informed career decisions, spend less time wrestling with repetitive paperwork, and dedicate more energy to career preparation and interviews.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. How the Platform Works */}
      <section className="section-padding bg-subtle" id="workflow">
        <div className="content-container">
          <div className="section-header">
            <span className="section-eyebrow">End-to-End Walkthrough</span>
            <h2 className="section-title">How the Platform Works</h2>
            <p className="section-subtitle">
              A detailed overview of every step in the candidate lifecycle.
            </p>
          </div>

          <div className="journey-timeline">
            {userJourneySteps.map((step, idx) => (
              <div key={idx} className="journey-step-card">
                <div className="journey-step-badge">{step.step}</div>
                <div className="journey-step-content">
                  <h3 className="journey-step-title">{step.title}</h3>
                  <p className="journey-step-summary">{step.summary}</p>
                  <ul className="journey-detail-list">
                    {step.details.map((detail, dIdx) => (
                      <li key={dIdx}>
                        <CheckCircle2 size={15} color="var(--primary)" className="detail-check-icon" />
                        <span>{detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>

          {/* Practical Step-by-Step Usage Guide for Users */}
          <div style={{ marginTop: '48px', padding: '32px', backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid var(--border-light)' }}>
            <div style={{ textAlign: 'center', marginBottom: '28px' }}>
              <span className="badge badge-success" style={{ marginBottom: '8px' }}>USER MANUAL & BEST PRACTICES</span>
              <h3 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-main)', margin: '4px 0' }}>
                How To Use JobPilot AI Effectively: Step-by-Step Instructions
              </h3>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', maxWidth: '640px', margin: '0 auto' }}>
                Follow these exact guidelines to configure your profile, enable continuous 5-hour automation, and ensure only matching jobs receive your resume.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
              <div style={{ padding: '18px', backgroundColor: 'var(--bg-secondary)', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '8px' }}>
                  1. Profile Setup & Resume Upload
                </h4>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  After signing up, go to <strong>Dashboard</strong> or <strong>My Resumes</strong>. Click <em>Select & Upload Resume</em> to submit your PDF/DOCX file. The system automatically reads your technologies and assigns your primary skills.
                </p>
              </div>

              <div style={{ padding: '18px', backgroundColor: 'var(--bg-secondary)', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '8px' }}>
                  2. Screening Questions & CTC Setup
                </h4>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  Go to <strong>Auto-Apply &gt; Screening Answers</strong>. Enter your Current CTC, Expected CTC (e.g. 4-6 LPA for Freshers), Notice Period (e.g. 15 Days), and preferred work modes (Remote, Hybrid, or On-site). This prevents manual form popups.
                </p>
              </div>

              <div style={{ padding: '18px', backgroundColor: 'var(--bg-secondary)', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '8px' }}>
                  3. Connecting Platform Credentials
                </h4>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  In the <strong>Auto-Apply</strong> tab, click the <em>Credential</em> button to enter your job platform email and password. Your credentials are encrypted using industry-standard AES-256-GCM and verified in an isolated browser session.
                </p>
              </div>

              <div style={{ padding: '18px', backgroundColor: 'var(--bg-secondary)', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '8px' }}>
                  4. Starting 5-Hour Continuous Session
                </h4>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  Click <strong>Start Auto-Apply</strong> to begin a continuous 5-hour active application session. The agent searches multi-page listings, checks the exact skill overlap against your resume, and applies automatically to positions meeting the 75%+ threshold.
                </p>
              </div>

              <div style={{ padding: '18px', backgroundColor: 'var(--bg-secondary)', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '8px' }}>
                  5. One-Click Stop Auto-Apply
                </h4>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  You maintain 100% control at all times. Clicking the red <strong>Stop Auto-Apply</strong> button immediately signals the agent to finish its current micro-action and halts all background discovery without delay.
                </p>
              </div>

              <div style={{ padding: '18px', backgroundColor: 'var(--bg-secondary)', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '8px' }}>
                  6. Reviewing Real Confirmed Submissions
                </h4>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  Navigate to <strong>Dashboard &gt; Confirmed Applied Jobs Details</strong>. Every confirmed application displays its company name, direct job URL, technologies required, exact match percentage, and timestamped submission audit trail.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Benefits for Job Seekers */}
      <section className="section-padding">
        <div className="content-container">
          <div className="section-header">
            <span className="section-eyebrow">Measurable Advantages</span>
            <h2 className="section-title">Benefits for Job Seekers</h2>
            <p className="section-subtitle">
              Real advantages designed to make your daily job hunting less repetitive and significantly more organized.
            </p>
          </div>

          <div className="benefits-grid-3">
            <div className="benefit-box">
              <div className="benefit-icon-wrapper">
                <Clock size={20} color="var(--primary)" />
              </div>
              <h4 className="benefit-box-title">Save Time on Repetitive Tasks</h4>
              <p className="benefit-box-text">
                Automated document parsing and structured field mapping minimize the need to manually re-type your profile across multiple job applications.
              </p>
            </div>

            <div className="benefit-box">
              <div className="benefit-icon-wrapper">
                <Target size={20} color="var(--primary)" />
              </div>
              <h4 className="benefit-box-title">Discover Relevant Opportunities</h4>
              <p className="benefit-box-text">
                Target positions that closely align with your actual verified skills, years of experience, and location preferences rather than generic keyword dumps.
              </p>
            </div>

            <div className="benefit-box">
              <div className="benefit-icon-wrapper">
                <Cpu size={20} color="var(--primary)" />
              </div>
              <h4 className="benefit-box-title">Understand Resume Compatibility</h4>
              <p className="benefit-box-text">
                Receive clear factor-by-factor scoring and uncover missing keywords before you apply, helping you tailor your materials effectively.
              </p>
            </div>

            <div className="benefit-box">
              <div className="benefit-icon-wrapper">
                <Layers size={20} color="var(--primary)" />
              </div>
              <h4 className="benefit-box-title">Centralized Application Pipeline</h4>
              <p className="benefit-box-text">
                Keep every application record, submission date, external job reference, and company name structured in a single auditable dashboard.
              </p>
            </div>

            <div className="benefit-box">
              <div className="benefit-icon-wrapper">
                <ShieldCheck size={20} color="var(--primary)" />
              </div>
              <h4 className="benefit-box-title">Ethical & Transparent Automation</h4>
              <p className="benefit-box-text">
                Maintain complete control over your job search with clear user approval gates whenever an application requires custom input or human action.
              </p>
            </div>

            <div className="benefit-box">
              <div className="benefit-icon-wrapper">
                <Eye size={20} color="var(--primary)" />
              </div>
              <h4 className="benefit-box-title">Verified Status Tracking</h4>
              <p className="benefit-box-text">
                Always know the exact status of your submissions with rigorous verification standards that never claim an application is verified without proof.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Technology Behind JobPilot AI */}
      <section className="section-padding bg-subtle" id="tech">
        <div className="content-container">
          <div className="section-header">
            <span className="section-eyebrow">Engineering Architecture</span>
            <h2 className="section-title">Technology Behind JobPilot AI</h2>
            <p className="section-subtitle">
              Built on a modern MERN stack architecture designed for reliability, fast responsiveness, and clean code separation.
            </p>
          </div>

          <div className="tech-stack-grid">
            <div className="tech-card">
              <div className="tech-card-header">
                <div className="tech-icon-box">
                  <Layers size={20} color="var(--primary)" />
                </div>
                <h4 className="tech-card-title">Frontend Architecture</h4>
              </div>
              <div className="tech-card-body">
                <ul className="tech-spec-list">
                  <li><strong>React 19 & Vite:</strong> Ultra-fast component bundling and smooth client-side SPA routing.</li>
                  <li><strong>React Router v7:</strong> Seamless route guards and authenticated transitions.</li>
                  <li><strong>Responsive CSS Design:</strong> Pure CSS design system with custom CSS variables and dark mode support.</li>
                  <li><strong>Lucide React Icons:</strong> Professional, lightweight, consistent icon system.</li>
                </ul>
              </div>
            </div>

            <div className="tech-card">
              <div className="tech-card-header">
                <div className="tech-icon-box">
                  <Server size={20} color="var(--primary)" />
                </div>
                <h4 className="tech-card-title">Backend Architecture</h4>
              </div>
              <div className="tech-card-body">
                <ul className="tech-spec-list">
                  <li><strong>Node.js & Express:</strong> High-performance modular REST API services.</li>
                  <li><strong>Document Parsers:</strong> PDF-Parse and Mammoth for resilient PDF and DOCX text extraction.</li>
                  <li><strong>Deterministic AI Engine:</strong> Rule-based, weighted 5-factor scoring engine.</li>
                  <li><strong>Puppeteer Automation:</strong> Controlled headless browser workers for supported ATS portals.</li>
                </ul>
              </div>
            </div>

            <div className="tech-card">
              <div className="tech-card-header">
                <div className="tech-icon-box">
                  <Database size={20} color="var(--primary)" />
                </div>
                <h4 className="tech-card-title">Data & Security</h4>
              </div>
              <div className="tech-card-body">
                <ul className="tech-spec-list">
                  <li><strong>MongoDB & Mongoose:</strong> Document persistence with strict schemas and indexing.</li>
                  <li><strong>Bcrypt & JWT:</strong> Cryptographic password hashing and secure token-based authorization.</li>
                  <li><strong>Multi-Tenant Isolation:</strong> Enforced user-level data boundaries across all collections.</li>
                  <li><strong>Audit Trails:</strong> Timestamped history logs for every job submission attempt.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Security and Privacy */}
      <section className="section-padding" id="security">
        <div className="content-container">
          <div className="security-highlight-card">
            <div className="security-icon-circle">
              <Lock size={28} color="var(--primary)" />
            </div>
            <div className="security-content">
              <h3 className="security-title">Security & Candidate Data Privacy</h3>
              <p className="security-description">
                JobPilot AI treats candidate privacy as a fundamental engineering requirement. Resumes, credentials, and job application histories are strictly isolated to the authenticated candidate's account. We do not sell user data, train third-party public models on private resumes, or share candidate documents without explicit authorization.
              </p>
              <div className="security-badges-row">
                <span className="badge badge-success">Bcrypt Password Hashing</span>
                <span className="badge badge-success">HTTP-Only Auth Cookies</span>
                <span className="badge badge-success">Tenant Document Isolation</span>
                <span className="badge badge-success">No Data Brokering</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Founder Profile Section */}
      <FounderProfile variant="detailed" />

      {/* 7. Comprehensive FAQ Section */}
      <section className="section-padding bg-subtle" id="faq">
        <div className="content-container">
          <div className="section-header">
            <span className="section-eyebrow">Got Questions?</span>
            <h2 className="section-title">Frequently Asked Questions</h2>
            <p className="section-subtitle">
              Clear, transparent answers about how JobPilot AI operates.
            </p>
          </div>

          <div className="faq-accordion-container">
            {faqs.map((faq, idx) => {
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
        </div>
      </section>

      {/* 8. Call to Action */}
      <section className="cta-section">
        <div className="cta-container">
          <div className="cta-box">
            <h2 className="cta-title">Ready to Take Control of Your Job Search?</h2>
            <p className="cta-desc">
              Create your account, upload your resume, and discover how JobPilot AI brings structure and efficiency to your career journey.
            </p>
            <div className="cta-buttons">
              <button onClick={handleGetStarted} className="btn btn-primary btn-hero">
                <span>Get Started Now</span>
                <ArrowRight size={18} />
              </button>
              <Link to="/features" className="btn btn-secondary btn-hero">
                <span>Explore Features</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
};

export default About;
