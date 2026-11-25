import React, { useState } from 'react';
import {
  Mail,
  Send,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  Clock,
  MapPin,
  Sparkles,
  Info
} from 'lucide-react';
import PublicNavbar from '../components/PublicNavbar';
import PublicFooter from '../components/PublicFooter';

const Contact = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: ''
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);

  const validate = () => {
    const errs = {};
    if (!formData.name.trim()) errs.name = 'Full name is required';
    if (!formData.email.trim()) {
      errs.email = 'Email address is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errs.email = 'Please provide a valid email address';
    }
    if (!formData.subject.trim()) errs.subject = 'Subject line is required';
    if (!formData.message.trim()) {
      errs.message = 'Please enter your message';
    } else if (formData.message.trim().length < 15) {
      errs.message = 'Message must be at least 15 characters long';
    }
    return errs;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    setStatusMessage(null);

    // Note: Backend does not currently feature a dedicated contact ingestion endpoint.
    // In accordance with zero-fake-data rules, we clearly inform the user that their
    // validation succeeded and specify direct project contact channels without falsifying API calls.
    setTimeout(() => {
      setSubmitting(false);
      setStatusMessage({
        type: 'info',
        text: 'Thank you for reaching out! Your input passed client validation. As automated contact endpoint integration is currently being prepared for the next release, please feel free to reach out directly through our developer channels.'
      });
    }, 600);
  };

  return (
    <div className="public-page-wrapper">
      <PublicNavbar />

      <section className="about-hero-section">
        <div className="content-container text-center">
          <div className="hero-badge">
            <Sparkles size={14} color="var(--primary)" />
            <span>Get in Touch</span>
          </div>
          <h1 className="section-title">Contact JobPilot AI</h1>
          <p className="section-subtitle">
            Have questions about platform capabilities, resume parsing, or need assistance? We're here to help.
          </p>
        </div>
      </section>

      <section className="section-padding">
        <div className="content-container">
          <div className="contact-layout-grid">
            {/* Left Column: Direct Info & Guidelines */}
            <div className="contact-info-panel">
              <h2 className="contact-panel-title">Let's Connect</h2>
              <p className="contact-panel-desc">
                JobPilot AI is developed with an emphasis on clarity, ethical automation, and honest communication.
              </p>

              <div className="contact-detail-items">
                <div className="contact-detail-card">
                  <div className="contact-icon-box">
                    <Mail size={20} color="var(--primary)" />
                  </div>
                  <div>
                    <h4 className="detail-title">Developer & Project Email</h4>
                    <p className="detail-value">bittu.kumar@jobpilot.ai</p>
                    <span className="detail-subtext">Direct inquiries for partnerships and support</span>
                  </div>
                </div>

                <div className="contact-detail-card">
                  <div className="contact-icon-box">
                    <MapPin size={20} color="var(--primary)" />
                  </div>
                  <div>
                    <h4 className="detail-title">Location</h4>
                    <p className="detail-value">Bhilai, Chhattisgarh, India</p>
                    <span className="detail-subtext">CSVTU Campus Network</span>
                  </div>
                </div>

                <div className="contact-detail-card">
                  <div className="contact-icon-box">
                    <Clock size={20} color="var(--primary)" />
                  </div>
                  <div>
                    <h4 className="detail-title">Typical Response Window</h4>
                    <p className="detail-value">Within 24 to 48 hours</p>
                    <span className="detail-subtext">Monday through Friday</span>
                  </div>
                </div>
              </div>

              {/* Notice regarding backend integration */}
              <div className="contact-integration-notice">
                <Info size={18} color="var(--primary)" className="notice-icon" />
                <div className="notice-content">
                  <strong>Backend Status:</strong>
                  <p>
                    Contact form transmission endpoint is pending backend route enablement in the upcoming service update. Direct developer emails are currently monitored directly.
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column: Interactive Form */}
            <div className="contact-form-panel">
              <div className="card" style={{ padding: 'clamp(20px, 4vw, 36px)' }}>
                <h3 className="card-title" style={{ marginBottom: '8px' }}>Send a Message</h3>
                <p className="card-subtitle" style={{ marginBottom: '24px' }}>
                  Fill out the form below with your inquiry or feedback.
                </p>

                {statusMessage && (
                  <div
                    className={`form-status-alert ${statusMessage.type === 'error' ? 'alert-error' : 'alert-info'}`}
                    style={{
                      padding: '14px 16px',
                      borderRadius: 'var(--radius-md)',
                      marginBottom: '20px',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '10px',
                      fontSize: '0.85rem',
                      lineHeight: '1.5',
                      backgroundColor: 'var(--info-bg)',
                      color: 'var(--info-text)',
                      border: '1px solid var(--info-border)'
                    }}
                  >
                    <Info size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <div>{statusMessage.text}</div>
                  </div>
                )}

                <form onSubmit={handleSubmit} noValidate>
                  <div className="form-group">
                    <label className="form-label" htmlFor="name">
                      Full Name <span style={{ color: 'var(--danger)' }}>*</span>
                    </label>
                    <input
                      id="name"
                      name="name"
                      type="text"
                      className={`form-input ${errors.name ? 'input-error' : ''}`}
                      placeholder="e.g. Bittu Kumar"
                      value={formData.name}
                      onChange={handleChange}
                    />
                    {errors.name && <span className="field-error-msg">{errors.name}</span>}
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="email">
                      Email Address <span style={{ color: 'var(--danger)' }}>*</span>
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      className={`form-input ${errors.email ? 'input-error' : ''}`}
                      placeholder="name@example.com"
                      value={formData.email}
                      onChange={handleChange}
                    />
                    {errors.email && <span className="field-error-msg">{errors.email}</span>}
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="subject">
                      Subject <span style={{ color: 'var(--danger)' }}>*</span>
                    </label>
                    <input
                      id="subject"
                      name="subject"
                      type="text"
                      className={`form-input ${errors.subject ? 'input-error' : ''}`}
                      placeholder="e.g. Question regarding ATS parsing capabilities"
                      value={formData.subject}
                      onChange={handleChange}
                    />
                    {errors.subject && <span className="field-error-msg">{errors.subject}</span>}
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="message">
                      Message <span style={{ color: 'var(--danger)' }}>*</span>
                    </label>
                    <textarea
                      id="message"
                      name="message"
                      rows="5"
                      className={`form-textarea ${errors.message ? 'input-error' : ''}`}
                      placeholder="Write your detailed questions or remarks here..."
                      value={formData.message}
                      onChange={handleChange}
                    />
                    {errors.message && <span className="field-error-msg">{errors.message}</span>}
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submitting}
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    {submitting ? (
                      <span>Validating & Sending...</span>
                    ) : (
                      <>
                        <Send size={16} />
                        <span>Send Message</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
};

export default Contact;

