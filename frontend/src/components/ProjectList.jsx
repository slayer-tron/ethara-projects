import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function ProjectList({ projects, loading, refreshData, onSelectProject }) {
  const { user, apiCall } = useAuth();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!projectName.trim()) {
      setError('Project name is required.');
      return;
    }

    setError('');
    setSaving(true);

    try {
      await apiCall('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          name: projectName,
          description: projectDesc
        })
      });
      
      setProjectName('');
      setProjectDesc('');
      setShowCreateModal(false);
      refreshData();
    } catch (err) {
      setError(err.message || 'Failed to create project.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProject = async (e, projectId) => {
    e.stopPropagation(); // Avoid selecting project card
    if (!window.confirm('Are you sure you want to delete this project? This will permanently delete all tasks, members, and data associated with it.')) {
      return;
    }

    try {
      await apiCall(`/api/projects/${projectId}`, {
        method: 'DELETE'
      });
      refreshData();
    } catch (err) {
      alert(err.message || 'Failed to delete project.');
    }
  };

  return (
    <div>
      {/* Header section */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '2.5rem'
      }}>
        <div>
          <h1 style={{ fontSize: '2.5rem', fontWeight: 800, marginBottom: '0.25rem' }}>Projects Directory</h1>
          <p style={{ color: 'hsl(var(--text-muted))' }}>
            Manage strategic workspaces and assign resources.
          </p>
        </div>
        
        {/* Dynamic button rendering (Members can also create projects, which sets them as Project Admin of their own project) */}
        <button 
          onClick={() => setShowCreateModal(true)} 
          className="btn btn-primary"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          New Project
        </button>
      </div>

      {/* Main Grid display */}
      {loading ? (
        <p style={{ color: 'hsl(var(--text-muted))' }}>Fetching project directories...</p>
      ) : projects.length === 0 ? (
        <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center' }}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="hsl(var(--text-dimmed))" strokeWidth="1.5" style={{ marginBottom: '1rem' }}>
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
          </svg>
          <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>No Projects Active</h3>
          <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.95rem', marginBottom: '1.5rem' }}>
            Get started by creating your very first task-tracking project workspace.
          </p>
          <button onClick={() => setShowCreateModal(true)} className="btn btn-primary">Create Project</button>
        </div>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
          gap: '2rem'
        }}>
          {projects.map(proj => {
            const completionRatio = proj.total_tasks > 0 ? Math.round((proj.completed_tasks / proj.total_tasks) * 100) : 0;
            const isOwner = proj.owner_id === user.id;
            const isProjectAdmin = proj.user_project_role === 'Admin' || user.role === 'Admin';
            
            return (
              <div 
                key={proj.id} 
                className="glass-panel" 
                onClick={() => onSelectProject(proj.id)}
                style={{ 
                  padding: '2rem', 
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '1.5rem',
                  position: 'relative',
                  overflow: 'hidden'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-4px)';
                  e.currentTarget.style.borderColor = 'hsl(var(--color-primary) / 0.3)';
                  e.currentTarget.style.boxShadow = '0 12px 40px 0 rgba(0, 0, 0, 0.45)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
                  e.currentTarget.style.boxShadow = 'var(--shadow-card)';
                }}
              >
                {/* Visual Accent Corner Glow */}
                <div style={{
                  position: 'absolute',
                  top: '-15%',
                  right: '-15%',
                  width: '80px',
                  height: '80px',
                  borderRadius: '50%',
                  background: 'hsl(var(--color-primary))',
                  filter: 'blur(35px)',
                  opacity: 0.1,
                  pointerEvents: 'none'
                }}></div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                    <h3 style={{ fontSize: '1.35rem', color: '#fff', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: '80%' }}>{proj.name}</h3>
                    <span 
                      className={`badge ${proj.user_project_role === 'Admin' || user.role === 'Admin' ? 'badge-high' : 'badge-low'}`}
                      style={{ fontSize: '0.65rem', padding: '0.15rem 0.5rem' }}
                    >
                      {proj.user_project_role || 'Member'}
                    </span>
                  </div>

                  <p style={{ 
                    fontSize: '0.9rem', 
                    color: 'hsl(var(--text-muted))', 
                    marginBottom: '1rem',
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    height: '3.6rem'
                  }}>
                    {proj.description || 'No project description added yet.'}
                  </p>
                </div>

                <div>
                  {/* Progress info */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'hsl(var(--text-muted))', marginBottom: '0.35rem' }}>
                    <span>Progress Ratio</span>
                    <strong style={{ color: 'hsl(var(--color-success))' }}>{completionRatio}%</strong>
                  </div>
                  <div className="progress-bar-container">
                    <div className="progress-bar-fill" style={{ width: `${completionRatio}%` }}></div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', fontSize: '0.8rem', color: 'hsl(var(--text-dimmed))' }}>
                    <span>Owner: <strong>{isOwner ? 'You' : proj.owner_name}</strong></span>
                    
                    {/* Delete action visible to Owner or System Admin */}
                    {(isOwner || user.role === 'Admin') && (
                      <button 
                        onClick={(e) => handleDeleteProject(e, proj.id)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'hsl(var(--color-danger))',
                          fontSize: '0.8rem',
                          cursor: 'pointer',
                          fontWeight: 600,
                          padding: '0.25rem 0.5rem',
                          borderRadius: 'var(--radius-sm)'
                        }}
                        onMouseEnter={(e) => e.target.style.background = 'hsl(var(--color-danger) / 0.15)'}
                        onMouseLeave={(e) => e.target.style.background = 'none'}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Project Modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div 
            className="glass-panel modal-container" 
            onClick={(e) => e.stopPropagation()}
            style={{ padding: '2.5rem', background: 'hsl(var(--bg-surface))', border: '1px solid rgba(255, 255, 255, 0.15)' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', fontFamily: 'Outfit' }}>Create Project Workspace</h2>
              <button 
                onClick={() => setShowCreateModal(false)}
                style={{ background: 'none', border: 'none', color: '#fff', fontSize: '1.5rem', cursor: 'pointer' }}
              >
                &times;
              </button>
            </div>

            {error && (
              <div style={{
                background: 'hsl(var(--color-danger) / 0.15)',
                border: '1px solid hsl(var(--color-danger) / 0.3)',
                color: 'hsl(var(--color-danger))',
                padding: '0.75rem',
                borderRadius: 'var(--radius-md)',
                marginBottom: '1rem',
                fontSize: '0.9rem'
              }}>
                {error}
              </div>
            )}

            <form onSubmit={handleCreateProject}>
              <div className="form-group">
                <label className="form-label">Project Name</label>
                <input
                  type="text"
                  placeholder="Strategic Design System"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className="form-input"
                  required
                />
              </div>

              <div className="form-group" style={{ marginBottom: '2rem' }}>
                <label className="form-label">Description (Optional)</label>
                <textarea
                  placeholder="Provide scope, core pillars, and high-level requirements for the workspace."
                  value={projectDesc}
                  onChange={(e) => setProjectDesc(e.target.value)}
                  className="form-input"
                  style={{ minHeight: '100px', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
                <button 
                  type="button" 
                  onClick={() => setShowCreateModal(false)} 
                  className="btn btn-secondary"
                  disabled={saving}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn btn-primary"
                  disabled={saving}
                >
                  {saving ? 'Creating Workspace...' : 'Create Workspace'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
