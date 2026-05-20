import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function Dashboard({ projects, loading, refreshData, onSelectProject }) {
  const { user, apiCall } = useAuth();
  const [allTasks, setAllTasks] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(true);

  // Collate all tasks from all projects to compute system-wide stats
  useEffect(() => {
    const fetchAllProjectTasks = async () => {
      if (projects.length === 0) {
        setAllTasks([]);
        setLoadingTasks(false);
        return;
      }

      try {
        setLoadingTasks(true);
        const taskPromises = projects.map(p => apiCall(`/api/projects/${p.id}`));
        const detailedProjects = await Promise.all(taskPromises);
        
        let compiledTasks = [];
        detailedProjects.forEach(dp => {
          if (dp.tasks) {
            dp.tasks.forEach(t => {
              compiledTasks.push({
                ...t,
                projectName: dp.name
              });
            });
          }
        });
        setAllTasks(compiledTasks);
      } catch (err) {
        console.error('Error compiling dashboard stats:', err);
      } finally {
        setLoadingTasks(false);
      }
    };

    fetchAllProjectTasks();
  }, [projects]);

  // Compute metrics
  const totalTasksCount = allTasks.length;
  const todoTasksCount = allTasks.filter(t => t.status === 'To Do').length;
  const progressTasksCount = allTasks.filter(t => t.status === 'In Progress').length;
  const completedTasksCount = allTasks.filter(t => t.status === 'Done').length;

  // Compute overdue count (Due date is in the past AND status is NOT Done)
  const todayStr = new Date().toISOString().split('T')[0];
  const overdueTasks = allTasks.filter(t => {
    return t.due_date && t.due_date < todayStr && t.status !== 'Done';
  });
  const overdueCount = overdueTasks.length;

  // Filter tasks assigned directly to current logged in user
  const myTasks = allTasks.filter(t => t.assigned_to === user.id);

  // Priority Breakdown counts
  const highPriorityCount = allTasks.filter(t => t.priority === 'High').length;
  const mediumPriorityCount = allTasks.filter(t => t.priority === 'Medium').length;
  const lowPriorityCount = allTasks.filter(t => t.priority === 'Low').length;

  // Update status quick-action for users
  const handleQuickStatusChange = async (taskId, newStatus) => {
    try {
      await apiCall(`/api/tasks/${taskId}`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStatus })
      });
      // Refresh dashboard tasks and parent projects list
      refreshData();
    } catch (err) {
      alert(err.message || 'Failed to update task status.');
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
          <h1 style={{ fontSize: '2.5rem', fontWeight: 800, marginBottom: '0.25rem' }}>Dashboard Overview</h1>
          <p style={{ color: 'hsl(var(--text-muted))' }}>
            Welcome back, <strong style={{ color: 'hsl(var(--color-primary))' }}>{user.name}</strong>. Here is your team progress snapshot.
          </p>
        </div>
        <button 
          onClick={refreshData} 
          className="btn btn-secondary"
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/>
          </svg>
          Sync Data
        </button>
      </div>

      {/* Analytics stats grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: '1.5rem',
        marginBottom: '2.5rem'
      }}>
        {/* Total Projects Card */}
        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '12px',
            background: 'hsl(var(--color-primary) / 0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'hsl(var(--color-primary))'
          }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
            </svg>
          </div>
          <div>
            <span style={{ fontSize: '0.85rem', color: 'hsl(var(--text-muted))', display: 'block', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Active Projects</span>
            <strong style={{ fontSize: '1.75rem', fontWeight: 800 }}>{projects.length}</strong>
          </div>
        </div>

        {/* Total Tasks Card */}
        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '12px',
            background: 'hsl(var(--color-info) / 0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'hsl(var(--color-info))'
          }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
            </svg>
          </div>
          <div>
            <span style={{ fontSize: '0.85rem', color: 'hsl(var(--text-muted))', display: 'block', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Tasks</span>
            <strong style={{ fontSize: '1.75rem', fontWeight: 800 }}>{totalTasksCount}</strong>
          </div>
        </div>

        {/* In Progress Card */}
        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '12px',
            background: 'hsl(var(--color-warning) / 0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'hsl(var(--color-warning))'
          }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
            </svg>
          </div>
          <div>
            <span style={{ fontSize: '0.85rem', color: 'hsl(var(--text-muted))', display: 'block', textTransform: 'uppercase', letterSpacing: '0.05em' }}>In Progress</span>
            <strong style={{ fontSize: '1.75rem', fontWeight: 800 }}>{progressTasksCount}</strong>
          </div>
        </div>

        {/* Overdue Red Glowing Card */}
        <div className="glass-panel" style={{ 
          padding: '1.5rem', 
          display: 'flex', 
          alignItems: 'center', 
          gap: '1.25rem',
          background: overdueCount > 0 ? 'hsla(var(--color-danger) / 0.08)' : 'hsla(var(--bg-glass))',
          borderColor: overdueCount > 0 ? 'hsla(var(--color-danger) / 0.3)' : 'rgba(255, 255, 255, 0.08)',
          boxShadow: overdueCount > 0 ? '0 8px 32px 0 hsla(var(--color-danger) / 0.15)' : 'var(--shadow-card)'
        }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '12px',
            background: overdueCount > 0 ? 'hsl(var(--color-danger) / 0.18)' : 'hsl(var(--color-danger) / 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'hsl(var(--color-danger))',
            animation: overdueCount > 0 ? 'pulse 2s infinite' : 'none'
          }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          </div>
          <div>
            <span style={{ fontSize: '0.85rem', color: 'hsl(var(--text-muted))', display: 'block', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Overdue Tasks</span>
            <strong style={{ fontSize: '1.75rem', fontWeight: 800, color: overdueCount > 0 ? 'hsl(var(--color-danger))' : 'inherit' }}>{overdueCount}</strong>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes pulse {
          0% { transform: scale(1); box-shadow: 0 0 0 0 hsla(var(--color-danger) / 0.4); }
          70% { transform: scale(1.05); box-shadow: 0 0 0 10px hsla(var(--color-danger) / 0); }
          100% { transform: scale(1); box-shadow: 0 0 0 0 hsla(var(--color-danger) / 0); }
        }
      `}</style>

      {/* Main Grid: Projects progress & Priorities */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '2fr 1fr',
        gap: '2rem',
        marginBottom: '2.5rem'
      }}>
        {/* Project Health Progress List */}
        <div className="glass-panel" style={{ padding: '2rem' }}>
          <h3 style={{ fontSize: '1.25rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="hsl(var(--color-primary))" strokeWidth="2">
              <path d="M12 20h9M3 20v-8a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v8M13 20v-4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v8"/>
            </svg>
            Project Completion Ratios
          </h3>

          {projects.length === 0 ? (
            <p style={{ color: 'hsl(var(--text-muted))', fontStyle: 'italic', padding: '1rem 0' }}>No active projects. Go to Projects tab to add one!</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {projects.map(proj => {
                const ratio = proj.total_tasks > 0 ? Math.round((proj.completed_tasks / proj.total_tasks) * 100) : 0;
                return (
                  <div key={proj.id} style={{ paddingBottom: '1rem', borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                      <button 
                        onClick={() => onSelectProject(proj.id)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#fff',
                          fontWeight: 600,
                          fontSize: '1rem',
                          cursor: 'pointer',
                          textAlign: 'left'
                        }}
                        onMouseEnter={(e) => e.target.style.color = 'hsl(var(--color-primary))'}
                        onMouseLeave={(e) => e.target.style.color = '#fff'}
                      >
                        {proj.name}
                      </button>
                      <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'hsl(var(--color-success))' }}>{ratio}%</span>
                    </div>
                    <div className="progress-bar-container">
                      <div className="progress-bar-fill" style={{ width: `${ratio}%` }}></div>
                    </div>
                    <div style={{ display: 'flex', gap: '1rem', marginTop: '0.25rem', fontSize: '0.75rem', color: 'hsl(var(--text-muted))' }}>
                      <span>Tasks: <strong>{proj.total_tasks}</strong></span>
                      <span>Done: <strong>{proj.completed_tasks}</strong></span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Task Priorities distribution */}
        <div className="glass-panel" style={{ padding: '2rem' }}>
          <h3 style={{ fontSize: '1.25rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="hsl(var(--color-secondary))" strokeWidth="2">
              <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>
            </svg>
            Task Priorities
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', justifyContent: 'center', height: '80%' }}>
            {/* High */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
                <span className="badge badge-high" style={{ padding: '0.15rem 0.5rem' }}>High Priority</span>
                <strong>{highPriorityCount}</strong>
              </div>
              <div className="progress-bar-container" style={{ height: '6px' }}>
                <div className="progress-bar-fill" style={{ 
                  width: `${totalTasksCount > 0 ? (highPriorityCount / totalTasksCount) * 100 : 0}%`,
                  background: 'hsl(var(--color-danger))' 
                }}></div>
              </div>
            </div>

            {/* Medium */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
                <span className="badge badge-medium" style={{ padding: '0.15rem 0.5rem' }}>Medium Priority</span>
                <strong>{mediumPriorityCount}</strong>
              </div>
              <div className="progress-bar-container" style={{ height: '6px' }}>
                <div className="progress-bar-fill" style={{ 
                  width: `${totalTasksCount > 0 ? (mediumPriorityCount / totalTasksCount) * 100 : 0}%`,
                  background: 'hsl(var(--color-warning))' 
                }}></div>
              </div>
            </div>

            {/* Low */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
                <span className="badge badge-low" style={{ padding: '0.15rem 0.5rem' }}>Low Priority</span>
                <strong>{lowPriorityCount}</strong>
              </div>
              <div className="progress-bar-container" style={{ height: '6px' }}>
                <div className="progress-bar-fill" style={{ 
                  width: `${totalTasksCount > 0 ? (lowPriorityCount / totalTasksCount) * 100 : 0}%`,
                  background: 'hsl(var(--color-success))' 
                }}></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Assigned Tasks Feed */}
      <div className="glass-panel" style={{ padding: '2rem' }}>
        <h3 style={{ fontSize: '1.25rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="hsl(var(--color-info))" strokeWidth="2">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
            <circle cx="12" cy="7" r="4"/>
          </svg>
          Assigned Directly to You ({myTasks.length})
        </h3>

        {loadingTasks ? (
          <p style={{ color: 'hsl(var(--text-muted))' }}>Loading assignments...</p>
        ) : myTasks.length === 0 ? (
          <p style={{ color: 'hsl(var(--text-muted))', fontStyle: 'italic', padding: '1rem 0' }}>
            No current tasks are assigned to your plate! You are all caught up.
          </p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
            {myTasks.map(task => {
              const isOverdue = task.due_date && task.due_date < todayStr && task.status !== 'Done';
              return (
                <div 
                  key={task.id} 
                  className="glass-panel" 
                  style={{ 
                    padding: '1.25rem', 
                    background: 'rgba(255, 255, 255, 0.02)',
                    borderColor: isOverdue ? 'hsla(var(--color-danger) / 0.25)' : 'rgba(255, 255, 255, 0.05)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '1rem'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                      <span style={{ fontSize: '0.75rem', color: 'hsl(var(--color-primary))', fontWeight: 600 }}>{task.projectName}</span>
                      <span className={`badge badge-${task.priority.toLowerCase()}`}>{task.priority}</span>
                    </div>

                    <h4 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.25rem' }}>{task.title}</h4>
                    <p style={{ 
                      fontSize: '0.85rem', 
                      color: 'hsl(var(--text-muted))',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      height: '2.4rem'
                    }}>{task.description || 'No description provided.'}</p>
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
                      <span style={{ color: isOverdue ? 'hsl(var(--color-danger))' : 'hsl(var(--text-dimmed))', fontWeight: isOverdue ? 700 : 'normal' }}>
                        Due: {task.due_date ? task.due_date : 'No deadline'}
                        {isOverdue && ' (OVERDUE)'}
                      </span>
                    </div>

                    {/* Quick status toggle dropdown (Available to members and admins) */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-dimmed))' }}>Status:</span>
                      <select
                        value={task.status}
                        onChange={(e) => handleQuickStatusChange(task.id, e.target.value)}
                        className="form-input form-select"
                        style={{
                          padding: '0.35rem 1.5rem 0.35rem 0.65rem',
                          fontSize: '0.8rem',
                          borderRadius: 'var(--radius-sm)',
                          width: 'auto',
                          background: 'rgba(255, 255, 255, 0.06)'
                        }}
                      >
                        <option value="To Do">To Do</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Done">Done</option>
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
