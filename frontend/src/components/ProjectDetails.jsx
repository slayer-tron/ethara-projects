import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function ProjectDetails({ projectId, onBack }) {
  const { user, apiCall } = useAuth();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modals state
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);

  // Form states for creating task
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskStatus, setTaskStatus] = useState('To Do');
  const [taskPriority, setTaskPriority] = useState('Medium');
  const [taskAssignee, setTaskAssignee] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskError, setTaskError] = useState('');
  const [savingTask, setSavingTask] = useState(false);

  // Form states for inviting team member
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [inviteRole, setInviteRole] = useState('Member');
  const [teamError, setTeamError] = useState('');

  // Form states for editing task
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editStatus, setEditStatus] = useState('To Do');
  const [editPriority, setEditPriority] = useState('Medium');
  const [editAssignee, setEditAssignee] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editingTask, setEditingTask] = useState(false);

  const fetchProjectDetails = async () => {
    try {
      setLoading(true);
      const data = await apiCall(`/api/projects/${projectId}`);
      setProject(data);
    } catch (err) {
      setError(err.message || 'Failed to load project details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjectDetails();
  }, [projectId]);

  // Auth flags
  const isGlobalAdmin = user.role === 'Admin';
  const isProjectAdmin = project && (project.user_project_role === 'Admin' || isGlobalAdmin);
  const isOwner = project && project.owner_id === user.id;

  // ----------------------------------------
  // Task Actions
  // ----------------------------------------
  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!taskTitle.trim()) {
      setTaskError('Task title is required.');
      return;
    }

    setTaskError('');
    setSavingTask(true);

    try {
      await apiCall(`/api/projects/${projectId}/tasks`, {
        method: 'POST',
        body: JSON.stringify({
          title: taskTitle,
          description: taskDesc,
          status: taskStatus,
          priority: taskPriority,
          assigned_to: taskAssignee || null,
          due_date: taskDueDate || null
        })
      });

      // Reset
      setTaskTitle('');
      setTaskDesc('');
      setTaskStatus('To Do');
      setTaskPriority('Medium');
      setTaskAssignee('');
      setTaskDueDate('');
      setShowTaskModal(false);
      fetchProjectDetails();
    } catch (err) {
      setTaskError(err.message || 'Failed to create task.');
    } finally {
      setSavingTask(false);
    }
  };

  const handleOpenTaskDetails = (task) => {
    setSelectedTask(task);
    setEditTitle(task.title);
    setEditDesc(task.description || '');
    setEditStatus(task.status);
    setEditPriority(task.priority);
    setEditAssignee(task.assigned_to || '');
    setEditDueDate(task.due_date || '');
  };

  const handleUpdateTask = async (e) => {
    e.preventDefault();
    setEditingTask(true);

    try {
      const isAssignedMember = project.user_project_role === 'Member' && selectedTask.assigned_to === user.id;
      
      let payload = {};
      if (isProjectAdmin) {
        // Admins can update all fields
        payload = {
          title: editTitle,
          description: editDesc,
          status: editStatus,
          priority: editPriority,
          assigned_to: editAssignee || null,
          due_date: editDueDate || null
        };
      } else if (isAssignedMember) {
        // Members can ONLY update status
        payload = { status: editStatus };
      }

      await apiCall(`/api/tasks/${selectedTask.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });

      setSelectedTask(null);
      fetchProjectDetails();
    } catch (err) {
      alert(err.message || 'Failed to update task.');
    } finally {
      setEditingTask(false);
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (!window.confirm('Are you sure you want to delete this task?')) {
      return;
    }

    try {
      await apiCall(`/api/tasks/${taskId}`, {
        method: 'DELETE'
      });
      setSelectedTask(null);
      fetchProjectDetails();
    } catch (err) {
      alert(err.message || 'Failed to delete task.');
    }
  };

  // ----------------------------------------
  // Team Actions
  // ----------------------------------------
  const handleSearchUsers = async () => {
    if (!searchQuery.trim()) return;
    setLoadingSearch(true);
    setTeamError('');
    try {
      const results = await apiCall(`/api/users?search=${searchQuery}`);
      // Filter out users who are already project members
      const existingUserIds = project.members.map(m => m.id);
      const filteredResults = results.filter(u => !existingUserIds.includes(u.id));
      setSearchResults(filteredResults);
    } catch (err) {
      setTeamError('Failed to search users.');
    } finally {
      setLoadingSearch(false);
    }
  };

  const handleAddMember = async (userId) => {
    setTeamError('');
    try {
      await apiCall(`/api/projects/${projectId}/members`, {
        method: 'POST',
        body: JSON.stringify({
          user_id: userId,
          role: inviteRole
        })
      });
      // Clear search
      setSearchQuery('');
      setSearchResults([]);
      fetchProjectDetails();
    } catch (err) {
      setTeamError(err.message || 'Failed to add member to team.');
    }
  };

  const handleRemoveMember = async (userId) => {
    if (!window.confirm('Are you sure you want to remove this member from the project team?')) {
      return;
    }
    
    setTeamError('');
    try {
      await apiCall(`/api/projects/${projectId}/members/${userId}`, {
        method: 'DELETE'
      });
      fetchProjectDetails();
    } catch (err) {
      setTeamError(err.message || 'Failed to remove member.');
    }
  };

  if (loading) return <p style={{ color: 'hsl(var(--text-muted))' }}>Loading project board...</p>;
  if (error) return (
    <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center' }}>
      <p style={{ color: 'hsl(var(--color-danger))', marginBottom: '1.5rem' }}>{error}</p>
      <button onClick={onBack} className="btn btn-secondary">Go Back to Projects</button>
    </div>
  );

  // Group tasks by status for Kanban Board representation
  const todoTasks = project.tasks.filter(t => t.status === 'To Do');
  const progressTasks = project.tasks.filter(t => t.status === 'In Progress');
  const doneTasks = project.tasks.filter(t => t.status === 'Done');

  const todayStr = new Date().toISOString().split('T')[0];

  const renderTaskCard = (task) => {
    const isOverdue = task.due_date && task.due_date < todayStr && task.status !== 'Done';
    const isAssignedToMe = task.assigned_to === user.id;

    return (
      <div 
        key={task.id}
        className="glass-panel"
        onClick={() => handleOpenTaskDetails(task)}
        style={{
          padding: '1.25rem',
          background: isAssignedToMe ? 'rgba(var(--color-primary) / 0.05)' : 'rgba(255, 255, 255, 0.02)',
          borderColor: isOverdue ? 'hsla(var(--color-danger) / 0.3)' : isAssignedToMe ? 'hsla(var(--color-primary) / 0.25)' : 'rgba(255,255,255,0.05)',
          boxShadow: isOverdue ? '0 4px 15px hsla(var(--color-danger) / 0.1)' : 'var(--shadow-card)',
          cursor: 'pointer',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem'
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = 'rgba(255,255,255,0.2)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = isOverdue ? 'hsla(var(--color-danger) / 0.3)' : isAssignedToMe ? 'hsla(var(--color-primary) / 0.25)' : 'rgba(255,255,255,0.05)';
        }}
      >
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
            <span className={`badge badge-${task.priority.toLowerCase()}`} style={{ fontSize: '0.6rem', padding: '0.1rem 0.35rem' }}>{task.priority}</span>
            {isAssignedToMe && (
              <span style={{ fontSize: '0.65rem', background: 'hsl(var(--color-primary) / 0.15)', color: 'hsl(var(--color-primary))', border: '1px solid hsl(var(--color-primary) / 0.25)', padding: '0.1rem 0.35rem', borderRadius: '4px', fontWeight: 600 }}>Assigned To You</span>
            )}
          </div>
          <h4 style={{ fontSize: '0.95rem', fontWeight: 600, color: '#fff' }}>{task.title}</h4>
          <p style={{
            fontSize: '0.8rem',
            color: 'hsl(var(--text-muted))',
            marginTop: '0.25rem',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }}>{task.description || 'No description.'}</p>
        </div>

        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '0.75rem',
          color: 'hsl(var(--text-dimmed))',
          borderTop: '1px solid rgba(255,255,255,0.04)',
          paddingTop: '0.5rem'
        }}>
          <span style={{ color: isOverdue ? 'hsl(var(--color-danger))' : 'inherit', fontWeight: isOverdue ? 700 : 'normal' }}>
            📅 {task.due_date ? task.due_date : 'No deadline'}
            {isOverdue && ' (OVERDUE)'}
          </span>
          <span style={{ fontSize: '0.75rem', color: '#fff', fontWeight: 500 }}>
            👤 {task.assignee_name || 'Unassigned'}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div>
      {/* Upper header segment */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '2rem'
      }}>
        <button 
          onClick={onBack}
          className="btn btn-secondary"
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem' }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="19" y1="12" x2="5" y2="12"/>
            <polyline points="12 19 5 12 12 5"/>
          </svg>
          Back
        </button>

        {isProjectAdmin && (
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button onClick={() => setShowTeamModal(true)} className="btn btn-secondary">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
              </svg>
              Manage Team ({project.members.length})
            </button>
            <button onClick={() => setShowTaskModal(true)} className="btn btn-primary">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="12" y1="5" x2="12" y2="19"/>
                <line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
              Add Task
            </button>
          </div>
        )}
      </div>

      {/* Project details card summary */}
      <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2.5rem', position: 'relative' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
          <div>
            <h1 style={{ fontSize: '2.25rem', fontWeight: 800, marginBottom: '0.25rem' }}>{project.name}</h1>
            <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.95rem', maxWidth: '800px' }}>{project.description || 'No description added.'}</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '0.8rem', color: 'hsl(var(--text-dimmed))', display: 'block' }}>Project Manager</span>
            <strong style={{ color: '#fff', fontSize: '1rem' }}>{project.owner_name}</strong>
          </div>
        </div>

        {/* Horizontal Mini-stats panel */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2rem', marginTop: '1.5rem', paddingTop: '1.5rem', borderTop: '1px solid rgba(255, 255, 255, 0.06)', fontSize: '0.9rem' }}>
          <div>
            <span style={{ color: 'hsl(var(--text-dimmed))' }}>Your Role: </span>
            <strong className={`badge ${project.user_project_role === 'Admin' ? 'badge-high' : 'badge-low'}`} style={{ padding: '0.15rem 0.5rem', marginLeft: '0.25rem' }}>
              {project.user_project_role}
            </strong>
          </div>
          <div>
            <span style={{ color: 'hsl(var(--text-dimmed))' }}>Total Tasks: </span>
            <strong>{project.tasks.length}</strong>
          </div>
          <div>
            <span style={{ color: 'hsl(var(--text-dimmed))' }}>Completed: </span>
            <strong style={{ color: 'hsl(var(--color-success))' }}>
              {project.tasks.filter(t => t.status === 'Done').length}
            </strong>
          </div>
          <div>
            <span style={{ color: 'hsl(var(--text-dimmed))' }}>Overdue: </span>
            <strong style={{ color: 'hsl(var(--color-danger))' }}>
              {project.tasks.filter(t => t.due_date && t.due_date < todayStr && t.status !== 'Done').length}
            </strong>
          </div>
        </div>
      </div>

      {/* Kanban Board Columns Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        gap: '1.5rem',
        alignItems: 'start'
      }}>
        {/* TO DO Column */}
        <div className="glass-panel" style={{ padding: '1.5rem', background: 'rgba(255,255,255,0.015)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '2px solid hsl(var(--color-info))', paddingBottom: '0.5rem' }}>
            <h3 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'hsl(var(--color-info))' }}></span>
              To Do
            </h3>
            <span className="badge badge-todo" style={{ borderRadius: '6px' }}>{todoTasks.length}</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', minHeight: '300px' }}>
            {todoTasks.length === 0 ? (
              <p style={{ color: 'hsl(var(--text-dimmed))', fontSize: '0.85rem', fontStyle: 'italic', padding: '1.5rem 0', textAlign: 'center' }}>No tasks in To Do.</p>
            ) : todoTasks.map(task => renderTaskCard(task))}
          </div>
        </div>

        {/* IN PROGRESS Column */}
        <div className="glass-panel" style={{ padding: '1.5rem', background: 'rgba(255,255,255,0.015)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '2px solid hsl(var(--color-warning))', paddingBottom: '0.5rem' }}>
            <h3 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'hsl(var(--color-warning))' }}></span>
              In Progress
            </h3>
            <span className="badge badge-progress" style={{ borderRadius: '6px' }}>{progressTasks.length}</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', minHeight: '300px' }}>
            {progressTasks.length === 0 ? (
              <p style={{ color: 'hsl(var(--text-dimmed))', fontSize: '0.85rem', fontStyle: 'italic', padding: '1.5rem 0', textAlign: 'center' }}>No tasks in Progress.</p>
            ) : progressTasks.map(task => renderTaskCard(task))}
          </div>
        </div>

        {/* DONE Column */}
        <div className="glass-panel" style={{ padding: '1.5rem', background: 'rgba(255,255,255,0.015)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '2px solid hsl(var(--color-success))', paddingBottom: '0.5rem' }}>
            <h3 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'hsl(var(--color-success))' }}></span>
              Completed
            </h3>
            <span className="badge badge-done" style={{ borderRadius: '6px' }}>{doneTasks.length}</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', minHeight: '300px' }}>
            {doneTasks.length === 0 ? (
              <p style={{ color: 'hsl(var(--text-dimmed))', fontSize: '0.85rem', fontStyle: 'italic', padding: '1.5rem 0', textAlign: 'center' }}>No tasks Completed.</p>
            ) : doneTasks.map(task => renderTaskCard(task))}
          </div>
        </div>
      </div>

      {/* Task Card helper rendering moved to component body */}

      {/* MODAL 1: ADD TASK */}
      {showTaskModal && (
        <div className="modal-overlay" onClick={() => setShowTaskModal(false)}>
          <div 
            className="glass-panel modal-container" 
            onClick={(e) => e.stopPropagation()}
            style={{ padding: '2.5rem', background: 'hsl(var(--bg-surface))' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', fontFamily: 'Outfit' }}>Add Project Task</h2>
              <button onClick={() => setShowTaskModal(false)} style={{ background: 'none', border: 'none', color: '#fff', fontSize: '1.5rem', cursor: 'pointer' }}>&times;</button>
            </div>

            {taskError && (
              <div style={{
                background: 'hsl(var(--color-danger) / 0.15)',
                border: '1px solid hsl(var(--color-danger) / 0.3)',
                color: 'hsl(var(--color-danger))',
                padding: '0.75rem',
                borderRadius: 'var(--radius-md)',
                marginBottom: '1rem',
                fontSize: '0.9rem'
              }}>
                {taskError}
              </div>
            )}

            <form onSubmit={handleAddTask}>
              <div className="form-group">
                <label className="form-label">Task Title</label>
                <input
                  type="text"
                  placeholder="Design visual flow graphs"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  className="form-input"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Task Description</label>
                <textarea
                  placeholder="Provide brief directives or scope of this particular task."
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  className="form-input"
                  style={{ minHeight: '80px', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select
                    value={taskStatus}
                    onChange={(e) => setTaskStatus(e.target.value)}
                    className="form-input form-select"
                  >
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Done">Done</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Priority</label>
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value)}
                    className="form-input form-select"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '2rem' }}>
                <div className="form-group">
                  <label className="form-label">Assign To Member</label>
                  <select
                    value={taskAssignee}
                    onChange={(e) => setTaskAssignee(e.target.value)}
                    className="form-input form-select"
                  >
                    <option value="">Unassigned</option>
                    {project.members.map(m => (
                      <option key={m.id} value={m.id}>{m.name} ({m.role})</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Due Date</label>
                  <input
                    type="date"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    className="form-input"
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
                <button type="button" onClick={() => setShowTaskModal(false)} className="btn btn-secondary" disabled={savingTask}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={savingTask}>
                  {savingTask ? 'Adding...' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: MANAGE TEAM */}
      {showTeamModal && (
        <div className="modal-overlay" onClick={() => setShowTeamModal(false)}>
          <div 
            className="glass-panel modal-container" 
            onClick={(e) => e.stopPropagation()}
            style={{ padding: '2.5rem', background: 'hsl(var(--bg-surface))', maxWidth: '650px' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', fontFamily: 'Outfit' }}>Manage Project Team</h2>
              <button onClick={() => setShowTeamModal(false)} style={{ background: 'none', border: 'none', color: '#fff', fontSize: '1.5rem', cursor: 'pointer' }}>&times;</button>
            </div>

            {teamError && (
              <div style={{
                background: 'hsl(var(--color-danger) / 0.15)',
                border: '1px solid hsl(var(--color-danger) / 0.3)',
                color: 'hsl(var(--color-danger))',
                padding: '0.75rem',
                borderRadius: 'var(--radius-md)',
                marginBottom: '1rem',
                fontSize: '0.9rem'
              }}>
                {teamError}
              </div>
            )}

            {/* Current Team list */}
            <h3 style={{ fontSize: '1rem', color: 'hsl(var(--text-muted))', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '1rem' }}>Active Team Members</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '2rem', maxHeight: '180px', overflowY: 'auto' }}>
              {project.members.map(member => {
                const isProjectOwner = project.owner_id === member.id;
                return (
                  <div 
                    key={member.id} 
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.75rem 1rem',
                      background: 'rgba(255,255,255,0.03)',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid rgba(255,255,255,0.05)'
                    }}
                  >
                    <div>
                      <strong style={{ color: '#fff', fontSize: '0.95rem' }}>{member.name}</strong>
                      <span style={{ fontSize: '0.8rem', color: 'hsl(var(--text-dimmed))', marginLeft: '0.5rem' }}>({member.email})</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <span className={`badge ${member.role === 'Admin' ? 'badge-high' : 'badge-low'}`} style={{ fontSize: '0.65rem' }}>
                        {isProjectOwner ? 'Project Owner' : member.role}
                      </span>

                      {/* Project Admins can remove users, but owner cannot be removed */}
                      {isProjectAdmin && !isProjectOwner && (
                        <button
                          onClick={() => handleRemoveMember(member.id)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: 'hsl(var(--color-danger))',
                            cursor: 'pointer',
                            fontSize: '0.8rem',
                            fontWeight: 600
                          }}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Invite members section */}
            <h3 style={{ fontSize: '1rem', color: 'hsl(var(--text-muted))', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '1rem' }}>Invite Team Members</h3>
            
            <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem' }}>
              <input
                type="text"
                placeholder="Search global users by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="form-input"
                style={{ flex: 1 }}
                onKeyDown={(e) => e.key === 'Enter' && handleSearchUsers()}
              />
              <button type="button" onClick={handleSearchUsers} className="btn btn-secondary">Search</button>
            </div>

            {/* Invite settings: Role for the added user */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '1rem',
              marginBottom: '1rem',
              padding: '0.75rem 1rem',
              background: 'rgba(255,255,255,0.02)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid rgba(255,255,255,0.04)'
            }}>
              <span style={{ fontSize: '0.85rem', color: 'hsl(var(--text-muted))' }}>Project Role for Invitees:</span>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="form-input form-select"
                style={{ width: 'auto', padding: '0.25rem 1.5rem 0.25rem 0.65rem', fontSize: '0.85rem' }}
              >
                <option value="Member">Project Member (Edit status of assigned tasks)</option>
                <option value="Admin">Project Admin (Full editing & team additions)</option>
              </select>
            </div>

            {/* Search results */}
            <div style={{ maxHeight: '180px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {loadingSearch ? (
                <p style={{ color: 'hsl(var(--text-muted))', fontStyle: 'italic' }}>Searching directory...</p>
              ) : searchResults.length === 0 && searchQuery ? (
                <p style={{ color: 'hsl(var(--text-dimmed))', fontStyle: 'italic' }}>No eligible global users found matching search query.</p>
              ) : (
                searchResults.map(userResult => (
                  <div 
                    key={userResult.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.6rem 1rem',
                      background: 'rgba(255,255,255,0.015)',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid rgba(255,255,255,0.03)'
                    }}
                  >
                    <div>
                      <strong style={{ color: '#fff', fontSize: '0.9rem' }}>{userResult.name}</strong>
                      <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-dimmed))', marginLeft: '0.5rem' }}>({userResult.email})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddMember(userResult.id)}
                      className="btn btn-primary"
                      style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', borderRadius: 'var(--radius-sm)' }}
                    >
                      Invite
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: TASK DETAILS (RBAC Viewer/Editor) */}
      {selectedTask && (
        <div className="modal-overlay" onClick={() => setSelectedTask(null)}>
          <div 
            className="glass-panel modal-container" 
            onClick={(e) => e.stopPropagation()}
            style={{ padding: '2.5rem', background: 'hsl(var(--bg-surface))' }}
          >
            {/* Modal Title Banner */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', fontFamily: 'Outfit' }}>Task Operations</h2>
              <button onClick={() => setSelectedTask(null)} style={{ background: 'none', border: 'none', color: '#fff', fontSize: '1.5rem', cursor: 'pointer' }}>&times;</button>
            </div>

            {/* Check roles inside task context */}
            {(() => {
              const isAssignedMember = project.user_project_role === 'Member' && selectedTask.assigned_to === user.id;
              const hasNoEditRights = !isProjectAdmin && !isAssignedMember;

              return (
                <form onSubmit={handleUpdateTask}>
                  {/* Task Title */}
                  <div className="form-group">
                    <label className="form-label">Task Title</label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="form-input"
                      disabled={!isProjectAdmin} // Disabled for members
                      required
                    />
                  </div>

                  {/* Task Description */}
                  <div className="form-group">
                    <label className="form-label">Task Description</label>
                    <textarea
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      className="form-input"
                      style={{ minHeight: '80px', resize: 'vertical' }}
                      disabled={!isProjectAdmin} // Disabled for members
                    />
                  </div>

                  {/* Status and Priority Row */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div className="form-group">
                      <label className="form-label">Status</label>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value)}
                        className="form-input form-select"
                        disabled={hasNoEditRights} // Enabled for admins AND the assignee
                      >
                        <option value="To Do">To Do</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Done">Done</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Priority</label>
                      <select
                        value={editPriority}
                        onChange={(e) => setEditPriority(e.target.value)}
                        className="form-input form-select"
                        disabled={!isProjectAdmin} // Disabled for members
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                      </select>
                    </div>
                  </div>

                  {/* Assignee and Due Date Row */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '2rem' }}>
                    <div className="form-group">
                      <label className="form-label">Assignee</label>
                      <select
                        value={editAssignee}
                        onChange={(e) => setEditAssignee(e.target.value)}
                        className="form-input form-select"
                        disabled={!isProjectAdmin} // Disabled for members
                      >
                        <option value="">Unassigned</option>
                        {project.members.map(m => (
                          <option key={m.id} value={m.id}>{m.name} ({m.role})</option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Due Date</label>
                      <input
                        type="date"
                        value={editDueDate}
                        onChange={(e) => setEditDueDate(e.target.value)}
                        className="form-input"
                        disabled={!isProjectAdmin} // Disabled for members
                      />
                    </div>
                  </div>

                  {/* Message Banner for restricted members */}
                  {isAssignedMember && (
                    <div style={{
                      background: 'hsl(var(--color-warning) / 0.12)',
                      border: '1px solid hsl(var(--color-warning) / 0.25)',
                      color: 'hsl(var(--color-warning))',
                      padding: '0.75rem',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '0.8rem',
                      marginBottom: '1.5rem',
                      textAlign: 'left'
                    }}>
                      ⚠️ <strong>Role Constraint:</strong> Since you are a Project Member, you are permitted to edit the task <strong>Status</strong>, but you do not have permission to alter the title, description, priority, deadline, or assignment details.
                    </div>
                  )}

                  {hasNoEditRights && (
                    <div style={{
                      background: 'rgba(255,255,255, 0.05)',
                      border: '1px solid rgba(255,255,255, 0.1)',
                      color: 'hsl(var(--text-muted))',
                      padding: '0.75rem',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '0.8rem',
                      marginBottom: '1.5rem',
                      textAlign: 'left'
                    }}>
                      💡 <strong>View Only Mode:</strong> You are not assigned to this task, and you are not a Project Admin, so you cannot edit any of these details.
                    </div>
                  )}

                  {/* Buttons */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    {/* Admins can delete */}
                    {isProjectAdmin ? (
                      <button 
                        type="button" 
                        onClick={() => handleDeleteTask(selectedTask.id)} 
                        className="btn btn-danger"
                        style={{ padding: '0.65rem 1.25rem', fontSize: '0.9rem' }}
                      >
                        Delete Task
                      </button>
                    ) : <div></div>}

                    <div style={{ display: 'flex', gap: '1rem' }}>
                      <button type="button" onClick={() => setSelectedTask(null)} className="btn btn-secondary">Close</button>
                      
                      {/* Only show save if user actually has some editing power */}
                      {!hasNoEditRights && (
                        <button type="submit" className="btn btn-primary" disabled={editingTask}>
                          {editingTask ? 'Saving Changes...' : 'Save Changes'}
                        </button>
                      )}
                    </div>
                  </div>
                </form>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
