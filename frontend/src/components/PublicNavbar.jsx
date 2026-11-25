import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Sun,
  Moon,
  Menu,
  X,
  ArrowRight,
  LogOut,
  LayoutDashboard
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import indiaLogo from '../assets/india-logo.png';

const PublicNavbar = () => {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/' && !location.hash;
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      navigate('/');
      setMobileMenuOpen(false);
    }
  };

  const closeMobile = () => setMobileMenuOpen(false);

  // Smooth scroll handler for anchor links if already on the page or navigate
  const handleNavClick = (e, path) => {
    closeMobile();
    if (path.startsWith('/#')) {
      const hash = path.substring(2);
      if (location.pathname === '/') {
        e.preventDefault();
        const element = document.getElementById(hash);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth' });
        }
      }
    }
  };

  return (
    <header className="public-navbar">
      <div className="public-navbar-container">
        {/* Left Side: Brand Logo & Name */}
        <Link to="/" className="public-brand" onClick={closeMobile} aria-label="JobPilot AI Home">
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

        {/* Desktop Navigation Links */}
        <nav className="public-nav-links" aria-label="Public Navigation">
          <Link
            to="/"
            className={`public-nav-item ${isActive('/') ? 'active' : ''}`}
          >
            Home
          </Link>
          <Link
            to="/about"
            className={`public-nav-item ${isActive('/about') ? 'active' : ''}`}
          >
            About
          </Link>
          <Link
            to="/how-it-works"
            className={`public-nav-item ${isActive('/how-it-works') ? 'active' : ''}`}
          >
            How It Works
          </Link>
          <Link
            to="/features"
            className={`public-nav-item ${isActive('/features') ? 'active' : ''}`}
          >
            Features
          </Link>
          <Link
            to="/contact"
            className={`public-nav-item ${isActive('/contact') ? 'active' : ''}`}
          >
            Contact
          </Link>
          <Link
            to="/dashboard"
            className={`public-nav-item ${isActive('/dashboard') ? 'active' : ''}`}
          >
            Dashboard
          </Link>
        </nav>

        {/* Right Actions: Dark Mode Toggle & Auth Buttons */}
        <div className="public-nav-actions">
          <button
            onClick={toggleTheme}
            className="theme-toggle-btn"
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle theme"
          >
            {isDark ? <Sun size={19} color="#f59e0b" /> : <Moon size={19} color="#64748b" />}
          </button>

          {user ? (
            <div className="auth-action-group">
              <Link to="/dashboard" className="btn btn-secondary btn-sm dashboard-quick-btn">
                <LayoutDashboard size={15} />
                <span>Dashboard</span>
              </Link>
              <button
                onClick={handleLogout}
                className="btn btn-danger btn-sm logout-btn"
                title="Log out from JobPilot AI"
              >
                <LogOut size={15} />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            <div className="auth-action-group">
              <Link to="/login" className="btn btn-secondary btn-sm login-btn">
                Login
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm register-btn">
                <span>Get Started</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          )}

          {/* Mobile Hamburger Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="mobile-hamburger-btn"
            aria-label="Toggle mobile menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="public-mobile-menu">
          <div className="public-mobile-links">
            <Link
              to="/"
              className={`public-mobile-item ${isActive('/') ? 'active' : ''}`}
              onClick={closeMobile}
            >
              Home
            </Link>
            <Link
              to="/about"
              className={`public-mobile-item ${isActive('/about') ? 'active' : ''}`}
              onClick={closeMobile}
            >
              About
            </Link>
            <Link
              to="/how-it-works"
              className={`public-mobile-item ${isActive('/how-it-works') ? 'active' : ''}`}
              onClick={closeMobile}
            >
              How It Works
            </Link>
            <Link
              to="/features"
              className={`public-mobile-item ${isActive('/features') ? 'active' : ''}`}
              onClick={closeMobile}
            >
              Features
            </Link>
            <Link
              to="/contact"
              className={`public-mobile-item ${isActive('/contact') ? 'active' : ''}`}
              onClick={closeMobile}
            >
              Contact
            </Link>
            <Link
              to="/dashboard"
              className={`public-mobile-item ${isActive('/dashboard') ? 'active' : ''}`}
              onClick={closeMobile}
            >
              Dashboard
            </Link>

            <div className="public-mobile-divider" />

            {user ? (
              <div className="public-mobile-auth">
                <div className="user-indicator">
                  <span className="user-name-badge">{user.name || user.email}</span>
                </div>
                <button
                  onClick={handleLogout}
                  className="btn btn-danger"
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  <LogOut size={16} /> Logout
                </button>
              </div>
            ) : (
              <div className="public-mobile-auth">
                <Link
                  to="/login"
                  className="btn btn-secondary"
                  style={{ width: '100%', justifyContent: 'center' }}
                  onClick={closeMobile}
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center' }}
                  onClick={closeMobile}
                >
                  Get Started <ArrowRight size={16} />
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default PublicNavbar;
