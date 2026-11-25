import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './routes/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';

// Public Pages
import Home from './pages/Home';
import About from './pages/About';
import HowItWorks from './pages/HowItWorks';
import Features from './pages/Features';
import Contact from './pages/Contact';
import Login from './pages/Login';
import Register from './pages/Register';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsConditions from './pages/TermsConditions';

// Protected Module Pages
import Dashboard from './pages/Dashboard';
import Jobs from './pages/Jobs';
import Matching from './pages/Matching';
import Resumes from './pages/Resumes';
import Applications from './pages/Applications';
import AutoApply from './pages/AutoApply';
import Analytics from './pages/Analytics';
import Preferences from './pages/Preferences';
import Integrations from './pages/Integrations';
import IntegrationCoverage from './pages/IntegrationCoverage';
import Billing from './pages/Billing';
import Settings from './pages/Settings';

function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              {/* Public Pages */}
              <Route index element={<Home />} />
              <Route path="about" element={<About />} />
              <Route path="how-it-works" element={<HowItWorks />} />
              <Route path="features" element={<Features />} />
              <Route path="contact" element={<Contact />} />
              <Route path="login" element={<Login />} />
              <Route path="register" element={<Register />} />
              <Route path="privacy-policy" element={<PrivacyPolicy />} />
              <Route path="terms-conditions" element={<TermsConditions />} />

              {/* Protected App Routes */}
              <Route
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="jobs" element={<Jobs />} />
                <Route path="matching" element={<Matching />} />
                <Route path="resumes" element={<Resumes />} />
                <Route path="applications" element={<Applications />} />
                <Route path="auto-apply" element={<AutoApply />} />
                <Route path="analytics" element={<Analytics />} />
                <Route path="preferences" element={<Preferences />} />
                <Route path="integrations" element={<Integrations />} />
                <Route path="integrations/coverage" element={<IntegrationCoverage />} />
                <Route path="billing" element={<Billing />} />
                <Route path="settings" element={<Settings />} />
              </Route>

              {/* Catch-all redirect to public Home */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

export default App;
