import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import indiaLogo from '../assets/india-logo.png';

const PublicFooter = () => {
  const { user } = useAuth();

  return (
    <footer className="public-footer">
      <div className="public-footer-container">
        <div className="public-footer-top">
          {/* Brand Info */}
          <div className="footer-brand-col">
            <Link to="/" className="public-brand">
              <div className="public-logo-box">
                <img
                  src={indiaLogo}
                  alt="JobPilot AI Logo - India"
                  className="public-logo-img"
                />
              </div>
              <span className="public-brand-title">
                JobPilot <span style={{ color: 'var(--primary)' }}>AI</span>
              </span>
            </Link>
            <p className="footer-description">
              An intelligent platform designed to help job seekers discover relevant opportunities, understand resume compatibility, and manage applications efficiently.
            </p>
            <div className="footer-status-pill">
              <span className="status-dot"></span>
              <span>Platform Engine Operational</span>
            </div>
          </div>

          {/* Quick Links */}
          <div className="footer-links-col">
            <h4 className="footer-heading">Quick Links</h4>
            <ul className="footer-nav-list">
              <li><Link to="/">Home</Link></li>
              <li><Link to="/about">About</Link></li>
              <li><Link to="/how-it-works">How It Works</Link></li>
              <li><Link to="/features">Features</Link></li>
              <li><Link to="/contact">Contact</Link></li>
            </ul>
          </div>

          {/* Platform Links (Links to existing routes) */}
          <div className="footer-links-col">
            <h4 className="footer-heading">Platform</h4>
            <ul className="footer-nav-list">
              <li><Link to="/dashboard">Dashboard</Link></li>
              <li><Link to={user ? "/resumes" : "/login"}>Resume Management</Link></li>
              <li><Link to={user ? "/jobs" : "/login"}>Job Discovery</Link></li>
              <li><Link to={user ? "/applications" : "/login"}>Application Tracking</Link></li>
            </ul>
          </div>

          {/* Legal (Clearly identified draft documents) */}
          <div className="footer-links-col">
            <h4 className="footer-heading">Legal</h4>
            <ul className="footer-nav-list">
              <li><Link to="/privacy-policy">Privacy Policy (Draft)</Link></li>
              <li><Link to="/terms-conditions">Terms and Conditions (Draft)</Link></li>
            </ul>
            <div className="footer-security-note">
              <ShieldCheck size={16} color="var(--primary)" />
              <span>Multi-User Isolated Architecture</span>
            </div>
          </div>
        </div>

        {/* Footer Bottom */}
        <div className="public-footer-bottom">
          <p className="copyright-text">
            &copy; 2026 JobPilot AI. All rights reserved.
          </p>
          <div className="footer-disclaimer">
            Notice: JobPilot AI automates candidate workflow submissions and compatibility checks. It does not fabricate applications, bypass verification gates, or guarantee employer shortlists.
          </div>
        </div>
      </div>
    </footer>
  );
};

export default PublicFooter;
