import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Bell,
  User as UserIcon,
  LogOut,
  Settings,
  Briefcase,
  Menu,
  CheckCircle,
  FileText,
  AlertTriangle,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import api from '../../services/api';
import indiaLogo from '../../assets/india-logo.png';

const Navbar = ({ onToggleSidebar, isCollapsed, onToggleCollapse }) => {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);

  const [showProfileDropdown, setShowProfileDropdown] = useState(false);

  const searchRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const knownNotifIdsRef = useRef(new Set());
  const initialLoadRef = useRef(true);

  // Fetch real notifications and trigger toast alert when new application is submitted
  useEffect(() => {
    if (!user) return;
    const fetchNotifications = async () => {
      try {
        const res = await api.get('/notifications');
        if (res.data.success) {
          const fetchedNotifs = res.data.notifications || [];

          if (fetchedNotifs.length > 0) {
            // Check for un-alerted notifications
            for (const notif of fetchedNotifs) {
              if (notif._id && !knownNotifIdsRef.current.has(notif._id)) {
                knownNotifIdsRef.current.add(notif._id);
                // Trigger toast popup if unread or on initial load of unread items
                if (!notif.isRead && notif.type === 'application_submitted') {
                  addToast(notif.message || `${notif.title}`, 'success');
                }
              }
            }
          }

          setNotifications(fetchedNotifs);
          setUnreadCount(res.data.unreadCount);
        }
      } catch (err) {
        // silent fallback
      }
    };

    fetchNotifications();
    const interval = setInterval(fetchNotifications, 3000);
    return () => clearInterval(interval);
  }, [user, addToast]);

  // Handle global search debounce
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await api.get(`/jobs?search=${encodeURIComponent(searchQuery)}`);
        if (res.data.success) {
          setSearchResults(res.data.items.slice(0, 5));
        }
      } catch (err) {
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Click outside listener for dropdowns
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSearchDropdown(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifDropdown(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowProfileDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await api.post('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error(err);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="dashboard-navbar" style={{
      height: 'var(--navbar-height)',
      backgroundColor: 'var(--bg-card)',
      borderBottom: '1px solid var(--border-light)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 clamp(12px, 3vw, 24px)',
      position: 'sticky',
      top: 0,
      zIndex: 100
    }}>
      {/* Brand & Sidebar Toggles */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {/* Mobile Hamburger Toggle (drawer) */}
        <button
          onClick={onToggleSidebar}
          className="btn-icon dashboard-mobile-toggle"
          title="Open Navigation Menu"
          aria-label="Toggle navigation drawer"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <Menu size={20} />
        </button>

        {/* Desktop / Tablet Sidebar Toggle (collapse/expand) */}
        <button
          onClick={onToggleCollapse}
          className="btn-icon dashboard-desktop-collapse-btn"
          title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          aria-label={isCollapsed ? 'Expand navigation sidebar' : 'Collapse navigation sidebar'}
          style={{ display: 'none', alignItems: 'center', justifyContent: 'center' }}
        >
          {isCollapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
        </button>

        <Link to="/dashboard" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '34px',
            height: '34px',
            borderRadius: '50%',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '1.5px solid var(--border-light)',
            boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
            backgroundColor: '#ffffff',
            flexShrink: 0
          }}>
            <img
              src={indiaLogo}
              alt="JobPilot AI Logo - India"
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          </div>
          <div className="navbar-brand-text" style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontWeight: 800, fontSize: '1.15rem', letterSpacing: '-0.02em', color: 'var(--text-main)', whiteSpace: 'nowrap' }}>
              JobPilot <span style={{ color: 'var(--primary)' }}>AI</span>
            </span>
          </div>
        </Link>
      </div>

      {/* Global Search */}
      <div ref={searchRef} className="navbar-search-wrapper" style={{ position: 'relative', width: '100%', maxWidth: '440px', margin: '0 12px' }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          backgroundColor: 'var(--bg-secondary)',
          border: '1px solid var(--border-light)',
          borderRadius: 'var(--radius-md)',
          padding: '7px 12px',
          gap: '8px'
        }}>
          <Search size={16} color="var(--text-muted)" style={{ flexShrink: 0 }} />
          <input
            type="text"
            placeholder="Search jobs or skills..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowSearchDropdown(true);
            }}
            onFocus={() => setShowSearchDropdown(true)}
            style={{
              border: 'none',
              background: 'transparent',
              outline: 'none',
              fontSize: '0.875rem',
              width: '100%',
              color: 'var(--text-main)'
            }}
          />
        </div>

        {/* Global Search Dropdown */}
        {showSearchDropdown && searchQuery.trim().length > 0 && (
          <div style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            left: 0,
            right: 0,
            backgroundColor: 'var(--bg-card)',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-floating)',
            border: '1px solid var(--border-light)',
            padding: '8px 0',
            zIndex: 1000,
            maxHeight: '340px',
            overflowY: 'auto'
          }}>
            <div style={{ padding: '6px 14px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              {isSearching ? 'Searching active database...' : `Found ${searchResults.length} matching jobs`}
            </div>
            {searchResults.length === 0 && !isSearching ? (
              <div style={{ padding: '16px', fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
                No active jobs found for "{searchQuery}"
              </div>
            ) : (
              searchResults.map((job) => (
                <div
                  key={job._id}
                  onClick={() => {
                    navigate(`/jobs?search=${encodeURIComponent(job.title)}`);
                    setShowSearchDropdown(false);
                  }}
                  style={{
                    padding: '10px 14px',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    borderBottom: '1px solid var(--border-light)'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-main)' }}>{job.title}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    {job.company} • {job.location}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Right Controls: Theme Toggle, Notifications & User Menu */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        {/* Dark Mode Toggle */}
        <button
          onClick={toggleTheme}
          className="theme-toggle-btn"
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle theme"
        >
          {isDark ? <Sun size={18} color="#f59e0b" /> : <Moon size={18} color="var(--text-muted)" />}
        </button>

        {/* Notifications */}
        <div ref={notifRef} style={{ position: 'relative' }}>
          <button
            onClick={() => setShowNotifDropdown(!showNotifDropdown)}
            className="btn-icon"
            style={{ position: 'relative' }}
            aria-label="Notifications"
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span style={{
                position: 'absolute',
                top: '4px',
                right: '4px',
                width: '18px',
                height: '18px',
                backgroundColor: 'var(--danger)',
                color: '#fff',
                fontSize: '0.7rem',
                fontWeight: 700,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifDropdown && (
            <div style={{
              position: 'absolute',
              top: 'calc(100% + 10px)',
              right: 0,
              width: 'min(340px, 90vw)',
              backgroundColor: 'var(--bg-card)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-floating)',
              border: '1px solid var(--border-light)',
              zIndex: 1000,
              overflow: 'hidden'
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 16px',
                borderBottom: '1px solid var(--border-light)'
              }}>
                <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)' }}>Notifications</span>
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 600 }}
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                {notifications.length === 0 ? (
                  <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                    No notifications yet
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <div
                      key={notif._id}
                      style={{
                        padding: '12px 16px',
                        borderBottom: '1px solid var(--border-light)',
                        backgroundColor: notif.isRead ? 'transparent' : 'var(--primary-light)',
                        display: 'flex',
                        gap: '10px'
                      }}
                    >
                      <div style={{ marginTop: '2px', flexShrink: 0 }}>
                        {notif.type.includes('application') ? (
                          <CheckCircle size={16} color="var(--primary)" />
                        ) : notif.type.includes('approval') ? (
                          <AlertTriangle size={16} color="var(--warning-text)" />
                        ) : (
                          <FileText size={16} color="#3b82f6" />
                        )}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.825rem', color: 'var(--text-main)' }}>{notif.title}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>{notif.message}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Profile Avatar / Menu */}
        {user ? (
          <div ref={profileRef} style={{ position: 'relative' }}>
            <button
              onClick={() => setShowProfileDropdown(!showProfileDropdown)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '4px 8px',
                borderRadius: 'var(--radius-md)',
                transition: 'var(--transition)'
              }}
            >
              <div style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                backgroundColor: 'var(--primary-light)',
                border: '1.5px solid var(--primary)',
                color: 'var(--primary-dark)',
                fontWeight: 700,
                fontSize: '0.9rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="navbar-user-text" style={{ textAlign: 'left' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', lineHeight: 1.2 }}>
                  {user.name}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{user.email}</div>
              </div>
            </button>

            {showProfileDropdown && (
              <div style={{
                position: 'absolute',
                top: 'calc(100% + 10px)',
                right: 0,
                width: 'min(220px, 90vw)',
                backgroundColor: 'var(--bg-card)',
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-floating)',
                border: '1px solid var(--border-light)',
                padding: '6px 0',
                zIndex: 1000
              }}>
                <div style={{ padding: '8px 16px', borderBottom: '1px solid var(--border-light)' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-main)' }}>{user.name}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', wordBreak: 'break-all' }}>{user.email}</div>
                </div>

                <Link
                  to="/"
                  onClick={() => setShowProfileDropdown(false)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 16px',
                    fontSize: '0.85rem',
                    color: 'var(--text-main)'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-secondary)')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <Briefcase size={16} color="var(--primary)" />
                  Public Website
                </Link>

                <Link
                  to="/settings"
                  onClick={() => setShowProfileDropdown(false)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 16px',
                    fontSize: '0.85rem',
                    color: 'var(--text-main)'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-secondary)')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <Settings size={16} color="var(--text-secondary)" />
                  Account Settings
                </Link>

                <div
                  onClick={handleLogout}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 16px',
                    fontSize: '0.85rem',
                    color: 'var(--danger)',
                    cursor: 'pointer',
                    borderTop: '1px solid var(--border-light)'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--danger-bg)')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <LogOut size={16} color="var(--danger)" />
                  Sign Out
                </div>
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', gap: '8px' }}>
            <Link to="/login" className="btn btn-secondary btn-sm">Log In</Link>
            <Link to="/register" className="btn btn-primary btn-sm">Sign Up</Link>
          </div>
        )}
      </div>
    </header>
  );
};

export default Navbar;
