import React, { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Briefcase,
  Cpu,
  FileText,
  Send,
  Zap,
  BarChart2,
  Sliders,
  PlugZap,
  Settings,
  HelpCircle,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  X
} from 'lucide-react';
import indiaLogo from '../../assets/india-logo.png';

const Sidebar = ({ isCollapsed, onToggleCollapse, isMobileOpen, onCloseMobile }) => {
  // Prevent background scrolling when mobile sidebar drawer is open
  useEffect(() => {
    if (isMobileOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isMobileOpen]);

  const navSections = [
    {
      title: 'OVERVIEW',
      items: [
        { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      ],
    },
    {
      title: 'JOB SEARCH',
      items: [
        { path: '/jobs', label: 'Find Jobs', icon: Briefcase },
        { path: '/matching', label: 'AI Job Matching', icon: Cpu },
        { path: '/resumes', label: 'My Resumes', icon: FileText },
      ],
    },
    {
      title: 'APPLICATION MGMT',
      items: [
        { path: '/applications', label: 'Applications', icon: Send },
        { path: '/auto-apply', label: 'Auto-Apply', icon: Zap },
      ],
    },
    {
      title: 'INSIGHTS',
      items: [
        { path: '/analytics', label: 'Analytics', icon: BarChart2 },
      ],
    },
    {
      title: 'PREFERENCES',
      items: [
        { path: '/preferences', label: 'Job Preferences', icon: Sliders },
        { path: '/billing', label: 'Subscription & Plans', icon: ShieldCheck },
        { path: '/integrations', label: 'Integrations', icon: PlugZap },
        { path: '/integrations/coverage', label: 'Coverage & Auth', icon: ShieldCheck },
        { path: '/settings', label: 'Settings', icon: Settings },
      ],
    },
  ];

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isMobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-label="Close navigation overlay"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.6)',
            backdropFilter: 'blur(3px)',
            WebkitBackdropFilter: 'blur(3px)',
            zIndex: 1040,
            cursor: 'pointer',
          }}
        />
      )}

      <aside
        className={`app-sidebar ${isMobileOpen ? 'mobile-open' : ''} ${isCollapsed ? 'collapsed' : ''}`}
        aria-label="Main Navigation"
        style={{
          width: isCollapsed ? 'var(--sidebar-collapsed-width)' : 'var(--sidebar-width)',
          backgroundColor: 'var(--bg-card)',
          borderRight: '1px solid var(--border-light)',
          height: '100vh',
          height: '100dvh',
          position: 'sticky',
          top: 0,
          display: 'flex',
          flexDirection: 'column',
          transition: 'width 0.22s ease-in-out, transform 0.22s ease-in-out',
          zIndex: 1050,
          boxSizing: 'border-box'
        }}
      >
        {/* Mobile Header with Brand & Close Button */}
        <div
          className="sidebar-mobile-header"
          style={{
            display: 'none',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 16px',
            borderBottom: '1px solid var(--border-light)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '50%',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1.5px solid var(--border-light)',
                backgroundColor: '#ffffff',
                boxShadow: '0 1px 2px rgba(0,0,0,0.1)'
              }}
            >
              <img
                src={indiaLogo}
                alt="JobPilot AI Logo - India"
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            </div>
            <span style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text-main)' }}>
              JobPilot <span style={{ color: 'var(--primary)' }}>AI</span>
            </span>
          </div>

          <button
            onClick={onCloseMobile}
            className="btn-icon"
            aria-label="Close sidebar navigation"
            style={{
              padding: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 'var(--radius-sm)',
              color: 'var(--text-muted)'
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation Section */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 12px' }}>
          {navSections.map((section, idx) => (
            <div key={idx} style={{ marginBottom: '20px' }}>
              {!isCollapsed && (
                <div
                  style={{
                    fontSize: '0.6875rem',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    color: 'var(--text-muted)',
                    padding: '4px 12px 8px',
                  }}
                >
                  {section.title}
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={onCloseMobile}
                      title={isCollapsed ? item.label : undefined}
                      aria-label={item.label}
                      style={({ isActive }) => ({
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        padding: isCollapsed ? '10px 0' : '9px 14px',
                        justifyContent: isCollapsed ? 'center' : 'flex-start',
                        borderRadius: 'var(--radius-md)',
                        fontSize: '0.875rem',
                        fontWeight: isActive ? 600 : 500,
                        color: isActive ? 'var(--primary-dark)' : 'var(--text-secondary)',
                        backgroundColor: isActive ? 'var(--primary-light)' : 'transparent',
                        borderLeft: isActive && !isCollapsed ? '3px solid var(--primary)' : '3px solid transparent',
                        transition: 'var(--transition)',
                      })}
                    >
                      <Icon size={19} color="currentColor" />
                      {!isCollapsed && <span>{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Sidebar Footer */}
        <div
          style={{
            padding: isCollapsed ? '12px 0' : '14px 16px',
            borderTop: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-secondary)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          {/* Worker Status Indicator */}
          {!isCollapsed && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '6px 10px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-light)',
                fontSize: '0.75rem',
                color: 'var(--text-secondary)',
              }}
            >
              <div
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--primary)',
                  boxShadow: '0 0 6px var(--primary)',
                }}
              />
              <span style={{ fontWeight: 600 }}>Worker Engine Online</span>
            </div>
          )}

          {/* Collapse/Expand Toggle (Desktop/Laptop) */}
          <button
            onClick={onToggleCollapse}
            className="sidebar-collapse-btn"
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'space-between',
              width: '100%',
              padding: '6px 10px',
              borderRadius: 'var(--radius-sm)',
              color: 'var(--text-muted)',
              fontSize: '0.8rem',
              cursor: 'pointer',
              border: '1px solid transparent',
              background: 'transparent'
            }}
          >
            {!isCollapsed && <span>Collapse Sidebar</span>}
            {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
