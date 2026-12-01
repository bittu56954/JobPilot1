import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkAuth = async () => {
    try {
      const res = await api.get('/auth/me');
      if (res.data.success) {
        setUser(res.data.user);
      }
    } catch (err) {
      setUser(null);
      try { localStorage.removeItem('jobpilot_auth_token'); } catch (_) { }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    if (res.data.success) {
      if (res.data.token) {
        try { localStorage.setItem('jobpilot_auth_token', res.data.token); } catch (_) { }
      }
      setUser(res.data.user);
      return res.data;
    }
  };

  const register = async (name, email, password, headline) => {
    const res = await api.post('/auth/register', { name, email, password, headline });
    if (res.data.success) {
      if (res.data.token) {
        try { localStorage.setItem('jobpilot_auth_token', res.data.token); } catch (_) { }
      }
      setUser(res.data.user);
      return res.data;
    }
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      try { localStorage.removeItem('jobpilot_auth_token'); } catch (_) { }
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, checkAuth }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
