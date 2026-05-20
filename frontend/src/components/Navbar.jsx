import React from 'react';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ activeTab, setActiveTab }) {
  const { user, logout } = useAuth();

  return (
    <aside className="glass-panel" style={{
      width: '260px',
      height: 'calc(100vh - 2rem)',
      position: 'fixed',
      top: '1rem',
      left: '1rem',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '2rem 1.5rem',
      zIndex: 100
    }}>
      {/* Brand Header */}
      <div>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '2.5rem',
          paddingBottom: '1rem',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)'
        }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            background: 'linear-gradient(135deg, hsl(var(--color-primary)) 0%, hsl(var(--color-secondary)) 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 15px hsl(var(--color-primary) / 0.4)'
          }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
            </svg>
          </div>
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, letterSpacing: '-0.02em', background: 'linear-gradient(135deg, #fff 30%, hsl(var(--text-muted)) 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Ethara</h2>
            <span style={{ fontSize: '0.7rem', color: 'hsl(var(--color-primary))', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em' }}>Task Hub</span>
          </div>
        </div>

        {/* Navigation Items */}
        <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`btn ${activeTab === 'dashboard' ? 'btn-primary' : 'btn-secondary'}`}
            style={{
              justifyContent: 'flex-start',
              width: '100%',
              padding: '0.85rem 1.25rem',
              border: 'none',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.95rem'
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="9"/>
              <rect x="14" y="3" width="7" height="5"/>
              <rect x="14" y="12" width="7" height="9"/>
              <rect x="3" y="16" width="7" height="5"/>
            </svg>
            Dashboard
          </button>

          <button
            onClick={() => setActiveTab('projects')}
            className={`btn ${activeTab === 'projects' ? 'btn-primary' : 'btn-secondary'}`}
            style={{
              justifyContent: 'flex-start',
              width: '100%',
              padding: '0.85rem 1.25rem',
              border: 'none',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.95rem'
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
            </svg>
            Projects
          </button>
        </nav>
      </div>

      {/* User Session Profile Footplate */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <div className="glass-panel" style={{
          padding: '1rem',
          borderRadius: 'var(--radius-md)',
          background: 'rgba(255, 255, 255, 0.02)',
          border: '1px solid rgba(255, 255, 255, 0.05)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.85rem' }}>
            <div style={{
              width: '38px',
              height: '38px',
              borderRadius: '50%',
              background: 'hsl(var(--color-primary) / 0.15)',
              border: '1px solid hsl(var(--color-primary) / 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1rem',
              fontWeight: 700,
              color: 'hsl(var(--color-primary))'
            }}>
              {user?.name ? user.name.charAt(0).toUpperCase() : '?'}
            </div>
            <div style={{ overflow: 'hidden' }}>
              <h4 style={{ fontSize: '0.9rem', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{user?.name}</h4>
              <span 
                className={`badge ${user?.role === 'Admin' ? 'badge-high' : 'badge-low'}`}
                style={{
                  fontSize: '0.65rem',
                  padding: '0.1rem 0.4rem',
                  marginTop: '0.15rem'
                }}
              >
                {user?.role}
              </span>
            </div>
          </div>

          <button 
            onClick={logout} 
            className="btn btn-secondary" 
            style={{
              width: '100%',
              padding: '0.5rem',
              fontSize: '0.85rem',
              borderRadius: 'var(--radius-sm)'
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>
            </svg>
            Logout
          </button>
        </div>

        {/* Creator Attribution */}
        <div style={{
          padding: '0.75rem 1rem',
          borderRadius: 'var(--radius-md)',
          background: 'linear-gradient(135deg, hsl(var(--color-primary) / 0.08) 0%, hsl(var(--color-secondary) / 0.06) 100%)',
          border: '1px solid hsl(var(--color-primary) / 0.15)',
          textAlign: 'center'
        }}>
          <div style={{
            fontSize: '0.6rem',
            textTransform: 'uppercase',
            letterSpacing: '0.12em',
            color: 'hsl(var(--text-dimmed))',
            marginBottom: '0.3rem',
            fontWeight: 600
          }}>
            Created &amp; Owned by
          </div>
          <div style={{
            fontSize: '0.8rem',
            fontWeight: 800,
            fontFamily: "'Outfit', sans-serif",
            background: 'linear-gradient(135deg, hsl(var(--color-primary)) 0%, hsl(var(--color-secondary)) 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            letterSpacing: '-0.01em',
            lineHeight: 1.2,
            marginBottom: '0.2rem'
          }}>
            Daksh Bhadouria
          </div>
          <div style={{
            fontSize: '0.65rem',
            color: 'hsl(var(--text-dimmed))',
            fontWeight: 500
          }}>
            4th Year · MITS Gwalior
          </div>
        </div>
      </div>
    </aside>
  );
}
