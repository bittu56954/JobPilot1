import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Code,
  GraduationCap,
  MapPin,
  ExternalLink,
  Terminal,
  Compass,
  FileCode2,
  Sparkles,
  ArrowRight,
  Layers,
  Laptop,
  Briefcase
} from 'lucide-react';
import founderPhoto from '../assets/bittu-kumar.jpg';
import ankitPhoto from '../assets/ankit-kumar.jpg';

const FounderProfile = ({ variant = 'detailed' }) => {
  const [activeTab, setActiveTab] = useState('bio');

  const skills = [
    'JavaScript',
    'React.js',
    'Node.js',
    'Express.js',
    'MongoDB',
    'HTML5',
    'CSS3',
    'Git',
    'REST APIs',
    'MERN Stack'
  ];

  const ankitSkills = [
    'Technical Product Management',
    'Agile & Scrum Roadmap',
    'System Architecture',
    'AI Workflow Automation',
    'Software Engineering',
    'B.Tech CSE'
  ];

  if (variant === 'compact') {
    return (
      <section className="section-padding founder-section" id="founder">
        <div className="content-container">
          <div className="section-header">
            <span className="section-eyebrow">
              <Sparkles size={14} className="inline mr-1" />
              Creator & Engineering Leadership
            </span>
            <h2 className="section-title">Meet the Team Behind JobPilot AI</h2>
            <p className="section-subtitle">
              Building smarter solutions to simplify the job search journey.
            </p>
          </div>

          <div className="founder-card-wrapper" style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
            {/* Card 1: Bittu Kumar */}
            <div className="founder-card">
              {/* Left Column: Photograph & Quick Meta */}
              <div className="founder-photo-col">
                <div className="founder-avatar-frame">
                  <img
                    src={founderPhoto}
                    alt="Bittu Kumar - Founder & Developer of JobPilot AI"
                    className="founder-avatar-img"
                    onError={(e) => {
                      e.target.src = '/assets/bittu-kumar.jpg';
                    }}
                  />
                  <div className="founder-avatar-ring"></div>
                </div>

                <div className="founder-badge-pill">
                  <span className="founder-status-dot"></span>
                  <span>Founder & Developer</span>
                </div>

                <div className="founder-quick-specs">
                  <div className="founder-spec-item">
                    <GraduationCap size={15} />
                    <span>CSVTU, Bhilai</span>
                  </div>
                  <div className="founder-spec-item">
                    <MapPin size={15} />
                    <span>Bhilai, Chhattisgarh, India</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Professional Details */}
              <div className="founder-info-col">
                <div className="founder-role-tag">Software Engineer | Founder & Developer of JobPilot AI</div>
                <h3 className="founder-name">BITTU KUMAR</h3>

                <div className="founder-prose">
                  <p>
                    Hello! I'm Bittu Kumar, a Software Engineer with an academic background in Computer Science & Engineering from Chhattisgarh Swami Vivekanand Technical University (CSVTU), Bhilai, Chhattisgarh.
                  </p>
                  <p>
                    I am passionate about software development, modern web technologies, and building practical digital solutions.
                  </p>
                  <p>
                    JobPilot AI represents my effort to make the job-search process more organized through resume analysis, intelligent job matching, job discovery, and application management.
                  </p>
                  <p>
                    My vision is to develop useful, reliable, and user-friendly software that solves real-world problems.
                  </p>
                </div>

                {/* Technology Badges */}
                <div className="founder-skills-container">
                  <span className="founder-skills-label">Core Technical Stack:</span>
                  <div className="founder-chips-row">
                    {skills.map((s, idx) => (
                      <span key={idx} className="tech-chip">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Navigation CTA Button */}
                <div className="founder-actions-row">
                  <Link to="/about#founder-full" className="btn btn-primary btn-sm">
                    <span>Know More About the Founder</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </div>

            {/* Card 2: Ankit Kumar Chandraker */}
            <div className="founder-card">
              {/* Left Column: Photograph & Quick Meta */}
              <div className="founder-photo-col">
                <div className="founder-avatar-frame">
                  <img
                    src={ankitPhoto}
                    alt="Ankit Kumar Chandraker - Technical Product Owner"
                    className="founder-avatar-img"
                    onError={(e) => {
                      e.target.src = '/assets/ankit-kumar.jpg';
                    }}
                  />
                  <div className="founder-avatar-ring"></div>
                </div>

                <div className="founder-badge-pill" style={{ backgroundColor: '#eff6ff', borderColor: '#bfdbfe', color: '#1e40af' }}>
                  <span className="founder-status-dot" style={{ backgroundColor: '#2563eb' }}></span>
                  <span>Technical Product Owner</span>
                </div>

                <div className="founder-quick-specs">
                  <div className="founder-spec-item">
                    <GraduationCap size={15} />
                    <span>B.Tech, CSE</span>
                  </div>
                  <div className="founder-spec-item">
                    <Briefcase size={15} />
                    <span>Product Leadership</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Professional Details */}
              <div className="founder-info-col">
                <div className="founder-role-tag" style={{ backgroundColor: '#eff6ff', borderColor: '#bfdbfe', color: '#1e40af' }}>
                  Technical Product Owner | B.Tech, Computer Science Engineering
                </div>
                <h3 className="founder-name">ANKIT KUMAR CHANDRAKER</h3>

                <div className="founder-prose">
                  <p>
                    Hello! I'm Ankit Kumar Chandraker, Technical Product Owner with an academic background in Bachelor of Technology (B.Tech) in Computer Science & Engineering.
                  </p>
                  <p>
                    I specialize in technical product ownership, translating complex AI application workflows into robust, scalable software architectures, and driving product innovation from ideation to delivery.
                  </p>
                  <p>
                    Working on JobPilot AI, I focus on candidate experience, intelligent auto-apply workflows, system integrity, and seamless integration across enterprise recruitment ecosystems.
                  </p>
                </div>

                {/* Technology Badges */}
                <div className="founder-skills-container">
                  <span className="founder-skills-label">Core Competencies:</span>
                  <div className="founder-chips-row">
                    {ankitSkills.map((s, idx) => (
                      <span key={idx} className="tech-chip">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Navigation CTA Button */}
                <div className="founder-actions-row">
                  <Link to="/about#ankit-profile" className="btn btn-secondary btn-sm">
                    <span>Know More About Ankit Kumar</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Detailed Variant (for About Page and Home Page detailed view)
  return (
    <section className="section-padding bg-subtle founder-detailed-section" id="founder-full">
      <div className="content-container">
        <div className="section-header">
          <span className="section-eyebrow">Leadership & Engineering</span>
          <h2 className="section-title">Meet the Team Behind JobPilot AI</h2>
          <p className="section-subtitle">
            A look into the vision, academic background, and engineering discipline driving the platform.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>
          {/* PROFILE 1: BITTU KUMAR */}
          <div className="founder-detailed-card">
            <div className="founder-detailed-grid">
              {/* Visual Column */}
              <div className="founder-detailed-left">
                <div className="founder-avatar-frame-lg">
                  <img
                    src={founderPhoto}
                    alt="Bittu Kumar - Founder & Developer of JobPilot AI"
                    className="founder-avatar-img"
                    onError={(e) => {
                      e.target.src = '/assets/bittu-kumar.jpg';
                    }}
                  />
                  <div className="founder-avatar-ring"></div>
                </div>

                <h3 className="founder-name" style={{ marginTop: '16px', textAlign: 'center' }}>BITTU KUMAR</h3>
                <div className="founder-role-tag" style={{ textAlign: 'center' }}>
                  Software Engineer | Founder & Developer of JobPilot AI
                </div>

                <div className="founder-meta-box">
                  <div className="meta-row">
                    <GraduationCap size={16} color="var(--primary)" />
                    <div>
                      <strong>Education:</strong>
                      <p>Bachelor of Technology (B.Tech.)</p>
                      <p>Computer Science & Engineering</p>
                    </div>
                  </div>
                  <div className="meta-row">
                    <MapPin size={16} color="var(--primary)" /> 
                    <div>
                      <strong>University:</strong>
                      <p>Chhattisgarh Swami Vivekanand Technical University (CSVTU), Bhilai, Chhattisgarh</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Content Column */}
              <div className="founder-detailed-right">
                {/* Profile Tabs */}
                <div className="founder-tab-bar">
                  <button
                    className={`founder-tab-btn ${activeTab === 'bio' ? 'active' : ''}`}
                    onClick={() => setActiveTab('bio')}
                  >
                    <Compass size={15} />
                    <span>Introduction & Vision</span>
                  </button>
                  <button
                    className={`founder-tab-btn ${activeTab === 'journey' ? 'active' : ''}`}
                    onClick={() => setActiveTab('journey')}
                  >
                    <Terminal size={15} />
                    <span>Engineering Philosophy</span>
                  </button>
                  <button
                    className={`founder-tab-btn ${activeTab === 'skills' ? 'active' : ''}`}
                    onClick={() => setActiveTab('skills')}
                  >
                    <FileCode2 size={15} />
                    <span>Technical Competencies</span>
                  </button>
                </div>

                {/* Tab 1: Bio */}
                {activeTab === 'bio' && (
                  <div className="founder-tab-panel">
                    <h4 className="tab-heading">Professional Introduction</h4>
                    <div className="founder-prose">
                      <p>
                        Hello! I'm Bittu Kumar, a Software Engineer with an academic background in Computer Science & Engineering from Rungta College of Engineering and Technology , (CSVTU), Bhilai, Chhattisgarh.
                      </p>
                      <p>
                        I am passionate about software development, modern web technologies, and building practical digital solutions.
                      </p>
                      <p>
                        JobPilot AI represents my effort to make the job-search process more organized through resume analysis, intelligent job matching, job discovery, and application management.
                      </p>
                      <p>
                        My vision is to develop useful, reliable, and user-friendly software that solves real-world problems.
                      </p>
                    </div>
                  </div>
                )}

                {/* Tab 2: Philosophy */}
                {activeTab === 'journey' && (
                  <div className="founder-tab-panel">
                    <h4 className="tab-heading">Ethical Engineering & Transparency</h4>
                    <div className="founder-prose">
                      <p>
                        In modern recruiting, automation often suffers from lack of transparency and broken promises. Many tools make unrealistic claims about guaranteeing job offers or shortlists.
                      </p>
                      <p>
                        In designing JobPilot AI, I prioritized <strong>verifiable integrity</strong>:
                      </p>
                      <ul className="philosophy-list">
                        <li><strong>Transparent Matching:</strong> Scores are derived from deterministic weights across skills and experience rather than opaque models.</li>
                        <li><strong>Real Status Distinctions:</strong> Applications are only marked verified when an employer's official confirmation is received.</li>
                        <li><strong>Human-in-the-Loop Controls:</strong> Sensitive actions, custom essay answers, and verification codes always require candidate sign-off.</li>
                      </ul>
                    </div>
                  </div>
                )}

                {/* Tab 3: Skills */}
                {activeTab === 'skills' && (
                  <div className="founder-tab-panel">
                    <h4 className="tab-heading">Technical Competencies</h4>
                    <p className="tab-subtext">
                      Core technologies, architectures, and engineering frameworks utilized across JobPilot AI:
                    </p>
                    <div className="skills-expanded-grid">
                      {skills.map((s, idx) => (
                        <div key={idx} className="skill-card-item">
                          <Code size={16} color="var(--primary)" />
                          <span>{s}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* PROFILE 2: ANKIT KUMAR CHANDRAKER (Right under Bittu Kumar) */}
          <div className="founder-detailed-card" id="ankit-profile">
            <div className="founder-detailed-grid">
              {/* Visual Column */}
              <div className="founder-detailed-left">
                <div className="founder-avatar-frame-lg" style={{ borderColor: '#93c5fd' }}>
                  <img
                    src={ankitPhoto}
                    alt="Ankit Kumar Chandraker - Technical Product Owner"
                    className="founder-avatar-img"
                    onError={(e) => {
                      e.target.src = '/assets/ankit-kumar.jpg';
                    }}
                  />
                  <div className="founder-avatar-ring" style={{ borderColor: '#3b82f6' }}></div>
                </div>

                <h3 className="founder-name" style={{ marginTop: '16px', textAlign: 'center' }}>ANKIT KUMAR CHANDRAKER</h3>
                <div className="founder-role-tag" style={{ textAlign: 'center', backgroundColor: '#eff6ff', borderColor: '#bfdbfe', color: '#1e40af' }}>
                  Technical Product Owner
                </div>

                <div className="founder-meta-box">
                  <div className="meta-row">
                    <GraduationCap size={16} color="#2563eb" />
                    <div>
                      <strong>Degree & Major:</strong>
                      <p>B.Tech</p>
                      <p>Computer Science Engineering</p>
                    </div>
                  </div>
                  <div className="meta-row">
                    <Briefcase size={16} color="#2563eb" />
                    <div>
                      <strong>Specialization:</strong>
                      <p>Technical Product Ownership, System Strategy & AI Application Architectures</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Content Column */}
              <div className="founder-detailed-right">
                <div className="founder-tab-bar">
                  <div className="founder-tab-btn active" style={{ backgroundColor: '#2563eb', borderColor: '#2563eb' }}>
                    <Compass size={15} />
                    <span>Product Leadership & Engineering Vision</span>
                  </div>
                </div>

                <div className="founder-tab-panel">
                  <h4 className="tab-heading">Professional Overview</h4>
                  <div className="founder-prose">
                    <p>
                      Hello! I'm <strong>Ankit Kumar Chandraker</strong>, Technical Product Owner with an academic background in <strong>Bachelor of Technology (B.Tech) in Computer Science & Engineering</strong>.
                    </p>
                    <p>
                      I bridge the gap between complex engineering systems and intuitive user products. With expertise rooted in Computer Science and software engineering principles, I define product requirements, guide system architectures, and ensure high reliability across our AI automation platform.
                    </p>
                    <p>
                      At JobPilot AI, my focus is directed toward:
                    </p>
                    <ul className="philosophy-list">
                      <li><strong>Intelligent Application Workflow:</strong> Designing fault-tolerant automation that respects ATS guidelines and platform security.</li>
                      <li><strong>Candidate-First Architecture:</strong> Delivering responsive, accessible user interfaces and transparent application audit trails.</li>
                      <li><strong>Strategic Execution:</strong> Aligning product vision with rigorous testing, data privacy standards, and production resilience.</li>
                    </ul>
                  </div>

                  <div className="founder-skills-container" style={{ marginTop: '24px' }}>
                    <span className="founder-skills-label">Core Competencies & Product Disciplines:</span>
                    <div className="skills-expanded-grid">
                      {ankitSkills.map((s, idx) => (
                        <div key={idx} className="skill-card-item">
                          <Code size={16} color="#2563eb" />
                          <span>{s}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FounderProfile;
