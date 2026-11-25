import React from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

const PageHeader = ({ title, description, breadcrumbs = [], actions = null }) => {
  return (
    <div style={{ marginBottom: '24px' }}>
      {/* Breadcrumbs */}
      {breadcrumbs.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={idx}>
              {crumb.path ? (
                <Link to={crumb.path} style={{ color: 'var(--text-secondary)' }}>
                  {crumb.label}
                </Link>
              ) : (
                <span style={{ color: 'var(--text-main)', fontWeight: 600 }}>{crumb.label}</span>
              )}
              {idx < breadcrumbs.length - 1 && <ChevronRight size={13} color="var(--border-subtle)" />}
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Title & Actions Bar */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.02em', margin: 0 }}>
            {title}
          </h1>
          {description && (
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px', maxWidth: '680px' }}>
              {description}
            </p>
          )}
        </div>

        {actions && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {actions}
          </div>
        )}
      </div>
    </div>
  );
};

export default PageHeader;
