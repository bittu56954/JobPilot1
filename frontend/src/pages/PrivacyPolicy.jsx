import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowLeft, FileText, AlertCircle } from 'lucide-react';
import PublicNavbar from '../components/PublicNavbar';
import PublicFooter from '../components/PublicFooter';

const PrivacyPolicy = () => {
  return (
    <div className="public-page-wrapper">
      <PublicNavbar />

      <section className="legal-header-section">
        <div className="content-container">
          <div className="draft-notice-banner">
            <AlertCircle size={18} />
            <span>Draft Policy Document — Subject to final legal review prior to production publication.</span>
          </div>
          <h1 className="legal-title">Privacy Policy (Draft)</h1>
          <p className="legal-subtitle">Effective Date: November 2026 | Version 1.0 (Draft)</p>
        </div>
      </section>

      <section className="section-padding">
        <div className="content-container legal-content-card">
          <div className="legal-section">
            <h3>1. Introduction</h3>
            <p>
              JobPilot AI ("we", "our", or "platform") respects the privacy and confidentiality of job seekers. This Privacy Policy describes how we collect, process, and safeguard information when you use our autonomous job application assistant platform.
            </p>
          </div>

          <div className="legal-section">
            <h3>2. Information We Collect</h3>
            <p>
              To provide personalized job matching and application assistance, JobPilot AI collects:
            </p>
            <ul>
              <li><strong>Account Credentials:</strong> Full name, email address, salted and hashed passwords.</li>
              <li><strong>Professional Profiles:</strong> Job headline, career preferences, target roles, and location preferences.</li>
              <li><strong>Resume Content:</strong> PDF and DOCX documents uploaded by the user, including parsed skills, work experience, and educational background.</li>
              <li><strong>Application Records:</strong> Logs of job applications, statuses, timestamps, and employer links.</li>
            </ul>
          </div>

          <div className="legal-section">
            <h3>3. How We Use Your Information</h3>
            <p>
              Information is used exclusively to:
            </p>
            <ul>
              <li>Calculate compatibility match scores against indexed job opportunities.</li>
              <li>Populate authorized job application forms on your behalf.</li>
              <li>Present real-time analytics and tracking updates in your personal dashboard.</li>
              <li>Authenticate your identity and prevent unauthorized access to your account.</li>
            </ul>
          </div>

          <div className="legal-section">
            <h3>4. Strict Multi-User Data Isolation</h3>
            <p>
              We implement architectural tenant isolation. All resume documents and application histories are strictly scoped to the authenticated candidate ID. No candidate's resume or credentials are ever made visible or accessible to other platform users.
            </p>
          </div>

          <div className="legal-section">
            <h3>5. Data Security</h3>
            <p>
              We utilize industry standard security measures:
            </p>
            <ul>
              <li>All web traffic is transmitted via HTTPS/TLS.</li>
              <li>Authentication tokens use secure HTTP-only cookies.</li>
              <li>Stored credentials and connection secrets are encrypted using AES-256-CBC.</li>
              <li>Direct public static web access to uploaded resumes is disabled.</li>
            </ul>
          </div>

          <div className="legal-section">
            <h3>6. Your Rights & Data Deletion</h3>
            <p>
              You maintain ownership of your resume and application data. You can delete uploaded resumes or request account termination at any time through your Account Settings.
            </p>
          </div>

          <div className="legal-section">
            <h3>7. Contact Information</h3>
            <p>
              For questions regarding this draft policy, contact the JobPilot AI administration team through your account settings panel.
            </p>
          </div>

          <div style={{ marginTop: '32px' }}>
            <Link to="/" className="btn btn-secondary">
              <ArrowLeft size={16} /> Back to Home
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
};

export default PrivacyPolicy;

