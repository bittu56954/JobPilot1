import React from 'react';
import { Link } from 'react-router-dom';
import { FileText, ArrowLeft, AlertCircle, CheckCircle } from 'lucide-react';
import PublicNavbar from '../components/PublicNavbar';
import PublicFooter from '../components/PublicFooter';

const TermsConditions = () => {
  return (
    <div className="public-page-wrapper">
      <PublicNavbar />

      <section className="legal-header-section">
        <div className="content-container">
          <div className="draft-notice-banner">
            <AlertCircle size={18} />
            <span>Draft Terms Document — Subject to final legal review prior to production publication.</span>
          </div>
          <h1 className="legal-title">Terms and Conditions (Draft)</h1>
          <p className="legal-subtitle">Effective Date: November 2026 | Version 1.0 (Draft)</p>
        </div>
      </section>

      <section className="section-padding">
        <div className="content-container legal-content-card">
          <div className="legal-section">
            <h3>1. Agreement to Terms</h3>
            <p>
              By creating an account or accessing JobPilot AI ("Service"), you agree to be bound by these Terms and Conditions. If you do not agree with any part of these terms, you should discontinue use immediately.
            </p>
          </div>

          <div className="legal-section">
            <h3>2. Nature of Service & No Guarantee</h3>
            <p>
              JobPilot AI provides productivity automation tools to assist candidates with resume parsing, compatibility scoring, and application tracking.
            </p>
            <p>
              <strong>Important Disclaimer:</strong> JobPilot AI does NOT guarantee job offers, interview invitations, hiring callbacks, or employer shortlisting. All employment decisions are made independently and exclusively by prospective employers.
            </p>
          </div>

          <div className="legal-section">
            <h3>3. Candidate Responsibilities</h3>
            <p>
              As a user of the Service, you agree that:
            </p>
            <ul>
              <li>You will provide accurate, truthful personal and work history information in uploaded resumes.</li>
              <li>You authorize JobPilot AI to submit applications on your behalf only for opportunities that you select or approve.</li>
              <li>You are solely responsible for reviewing application questions and verifying submitted answers.</li>
              <li>You will not use the service to submit abusive, fraudulent, or malicious data to employer portals.</li>
            </ul>
          </div>

          <div className="legal-section">
            <h3>4. Automation & Anti-Bot Verification Rules</h3>
            <p>
              JobPilot AI operates within ethical web automation parameters. When an external employer portal requires human verification (such as CAPTCHA challenges or one-time verification passcodes), the system safely pauses automation and prompts you to resolve the verification manually.
            </p>
          </div>

          <div className="legal-section">
            <h3>5. Intellectual Property</h3>
            <p>
              All software, design systems, algorithms, and documentation of JobPilot AI remain the proprietary intellectual property of JobPilot AI. Candidates retain complete ownership of their personal resumes and profiles.
            </p>
          </div>

          <div className="legal-section">
            <h3>6. Modifications to the Service</h3>
            <p>
              We reserve the right to improve, modify, or discontinue features of JobPilot AI to maintain compatibility with external job boards and ATS partners.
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

export default TermsConditions;

