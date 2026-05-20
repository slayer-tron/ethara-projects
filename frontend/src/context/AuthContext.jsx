import React, { createContext, useState, useContext, useEffect } from 'react';

const AuthContext = createContext(null);

// ============================================================================
// LOCAL STORAGE DATABASE SIMULATION ENGINE (FALLBACK SANDBOX)
// ============================================================================
const getLocalStorageDb = () => {
  let db = JSON.parse(localStorage.getItem('ethara_db'));
  if (!db) {
    db = {
      users: [
        { id: 1, name: 'Alice Smith', email: 'alice@example.com', passwordHash: 'password123', role: 'Admin' },
        { id: 2, name: 'Bob Jones', email: 'bob@example.com', passwordHash: 'password123', role: 'Admin' },
        { id: 3, name: 'Charlie Brown', email: 'charlie@example.com', passwordHash: 'password123', role: 'Member' },
        { id: 4, name: 'David Miller', email: 'david@example.com', passwordHash: 'password123', role: 'Member' },
        { id: 5, name: 'Emily Watson', email: 'emily@example.com', passwordHash: 'password123', role: 'Member' }
      ],
      projects: [
        { id: 1, name: 'Project Alpha', description: 'Strategic initiative for UI and architecture.', owner_id: 1, created_at: new Date(Date.now() - 5*24*60*60*1000).toISOString() },
        { id: 2, name: 'Project Beta', description: 'IoT dashboard and real-time sensor integration.', owner_id: 2, created_at: new Date(Date.now() - 3*24*60*60*1000).toISOString() }
      ],
      project_members: [
        { id: 1, project_id: 1, user_id: 1, role: 'Admin' },
        { id: 2, project_id: 1, user_id: 3, role: 'Member' },
        { id: 3, project_id: 1, user_id: 4, role: 'Member' },
        { id: 4, project_id: 2, user_id: 2, role: 'Admin' },
        { id: 5, project_id: 2, user_id: 4, role: 'Member' },
        { id: 6, project_id: 2, user_id: 5, role: 'Member' }
      ],
      tasks: [
        { id: 1, project_id: 1, title: 'Redesign Core UI', description: 'Implement glassmorphism and HSL gradients.', status: 'In Progress', priority: 'High', assigned_to: 3, due_date: new Date(Date.now() + 3*24*60*60*1000).toISOString().split('T')[0] },
        { id: 2, project_id: 1, title: 'JWT Auth Router', description: 'Secure middleware routing with token validation.', status: 'Done', priority: 'High', assigned_to: 1, due_date: new Date(Date.now() - 5*24*60*60*1000).toISOString().split('T')[0] },
        { id: 3, project_id: 1, title: 'Write E2E Tests', description: 'Verify project additions and role separation.', status: 'To Do', priority: 'Medium', assigned_to: 4, due_date: new Date(Date.now() + 7*24*60*60*1000).toISOString().split('T')[0] },
        { id: 4, project_id: 1, title: 'Database Docs', description: 'Document SQLite tables and cascade rules.', status: 'To Do', priority: 'Low', assigned_to: 3, due_date: new Date(Date.now() - 2*24*60*60*1000).toISOString().split('T')[0] },
        { id: 5, project_id: 2, title: 'Calibrate Sensors', description: 'Fix temperature offsets and write alert unit tests.', status: 'In Progress', priority: 'High', assigned_to: 5, due_date: new Date(Date.now() + 1*24*60*60*1000).toISOString().split('T')[0] },
        { id: 6, project_id: 2, title: 'Optimize WebSockets', description: 'Minimize packet size and reconnection strategy.', status: 'Done', priority: 'Medium', assigned_to: 4, due_date: new Date(Date.now() - 1*24*60*60*1000).toISOString().split('T')[0] },
        { id: 7, project_id: 2, title: 'Deploy IoT Emulator', description: 'Docker setup for automated hardware emulation.', status: 'To Do', priority: 'High', assigned_to: 5, due_date: new Date(Date.now() - 4*24*60*60*1000).toISOString().split('T')[0] }
      ]
    };
    localStorage.setItem('ethara_db', JSON.stringify(db));
  }
  return db;
};

const simulateApi = async (url, options = {}, token, currentUser) => {
  await new Promise(resolve => setTimeout(resolve, 350)); // Realism latency
  const db = getLocalStorageDb();

  const method = (options.method || 'GET').toUpperCase();
  const parsedBody = options.body ? JSON.parse(options.body) : {};

  // Parse path and params
  const cleanUrl = url.split('?')[0];
  const searchParams = new URLSearchParams(url.split('?')[1] || '');

  const save = () => localStorage.setItem('ethara_db', JSON.stringify(db));

  // ─── LOGIN ROUTE ───
  if (cleanUrl === '/api/auth/login' && method === 'POST') {
    const { email, password } = parsedBody;
    const matched = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (!matched || matched.passwordHash !== password) {
      throw new Error('Invalid email or password credentials.');
    }
    return {
      token: 'mock-jwt-token-' + matched.id,
      user: { id: matched.id, name: matched.name, email: matched.email, role: matched.role }
    };
  }

  // ─── SIGNUP ROUTE ───
  if (cleanUrl === '/api/auth/signup' && method === 'POST') {
    const { name, email, password, role } = parsedBody;
    if (db.users.find(u => u.email.toLowerCase() === email.toLowerCase())) {
      throw new Error('This email directory is already occupied.');
    }
    const newId = db.users.length > 0 ? Math.max(...db.users.map(u => u.id)) + 1 : 1;
    const newUser = { id: newId, name, email, passwordHash: password, role: role || 'Member' };
    db.users.push(newUser);
    save();
    return {
      token: 'mock-jwt-token-' + newUser.id,
      user: { id: newUser.id, name: newUser.name, email: newUser.email, role: newUser.role }
    };
  }

  // Session guard
  if (!currentUser) {
    throw new Error('Unauthorized operation: Authentication token invalid.');
  }

  // ─── SEARCH USERS ROUTE ───
  if (cleanUrl === '/api/users' && method === 'GET') {
    const search = (searchParams.get('search') || '').toLowerCase();
    return db.users
      .filter(u => u.name.toLowerCase().includes(search) || u.email.toLowerCase().includes(search))
      .map(u => ({ id: u.id, name: u.name, email: u.email, role: u.role }));
  }

  // ─── LIST OR CREATE PROJECTS ───
  if (cleanUrl === '/api/projects') {
    if (method === 'GET') {
      const userProjects = db.projects.filter(p => {
        const isOwner = p.owner_id === currentUser.id;
        const isMember = db.project_members.some(pm => pm.project_id === p.id && pm.user_id === currentUser.id);
        return isOwner || isMember || currentUser.role === 'Admin';
      });

      return userProjects.map(proj => {
        const projTasks = db.tasks.filter(t => t.project_id === proj.id);
        const owner = db.users.find(u => u.id === proj.owner_id) || { name: 'Admin Core' };
        const memberRow = db.project_members.find(pm => pm.project_id === proj.id && pm.user_id === currentUser.id);
        const userProjectRole = currentUser.role === 'Admin' ? 'Admin' : (memberRow ? memberRow.role : 'Member');

        return {
          ...proj,
          owner_name: owner.name,
          total_tasks: projTasks.length,
          completed_tasks: projTasks.filter(t => t.status === 'Done').length,
          user_project_role: userProjectRole
        };
      });
    }

    if (method === 'POST') {
      const { name, description } = parsedBody;
      const newId = db.projects.length > 0 ? Math.max(...db.projects.map(p => p.id)) + 1 : 1;
      const newProject = {
        id: newId,
        name,
        description,
        owner_id: currentUser.id,
        created_at: new Date().toISOString()
      };
      db.projects.push(newProject);
      
      // Auto-assign owner as Admin member
      const pmId = db.project_members.length > 0 ? Math.max(...db.project_members.map(pm => pm.id)) + 1 : 1;
      db.project_members.push({
        id: pmId,
        project_id: newId,
        user_id: currentUser.id,
        role: 'Admin'
      });
      save();
      return newProject;
    }
  }

  // ─── SPECIFIC PROJECT VIEWS/DELETIONS ───
  const projectMatch = cleanUrl.match(/^\/api\/projects\/(\d+)$/);
  if (projectMatch) {
    const projId = parseInt(projectMatch[1]);
    const proj = db.projects.find(p => p.id === projId);
    if (!proj) throw new Error('Project workspace not found in catalog.');

    if (method === 'GET') {
      const owner = db.users.find(u => u.id === proj.owner_id) || { name: 'System Root' };
      const tasks = db.tasks.filter(t => t.project_id === projId).map(t => {
        const assignee = db.users.find(u => u.id === t.assigned_to);
        return {
          ...t,
          assigned_name: assignee ? assignee.name : null,
          assigned_email: assignee ? assignee.email : null
        };
      });

      const members = db.project_members.filter(pm => pm.project_id === projId).map(pm => {
        const u = db.users.find(user => user.id === pm.user_id) || {};
        return {
          id: pm.id,
          user_id: pm.user_id,
          name: u.name,
          email: u.email,
          role: pm.role
        };
      });

      const memberRow = db.project_members.find(pm => pm.project_id === projId && pm.user_id === currentUser.id);
      const userProjectRole = currentUser.role === 'Admin' ? 'Admin' : (memberRow ? memberRow.role : 'Member');

      return {
        ...proj,
        owner_name: owner.name,
        user_project_role: userProjectRole,
        tasks,
        members
      };
    }

    if (method === 'DELETE') {
      const isOwner = proj.owner_id === currentUser.id;
      if (!isOwner && currentUser.role !== 'Admin') {
        throw new Error('Only the creator owner or global Admins can dismantle this workspace.');
      }
      db.projects = db.projects.filter(p => p.id !== projId);
      db.project_members = db.project_members.filter(pm => pm.project_id !== projId);
      db.tasks = db.tasks.filter(t => t.project_id !== projId);
      save();
      return { success: true };
    }
  }

  // ─── MANAGE PROJECT MEMBERS ───
  const membersMatch = cleanUrl.match(/^\/api\/projects\/(\d+)\/members$/);
  if (membersMatch && method === 'POST') {
    const projId = parseInt(membersMatch[1]);
    const { user_id, role } = parsedBody;

    const proj = db.projects.find(p => p.id === projId);
    if (!proj) throw new Error('Target project directory offline.');

    const currentMember = db.project_members.find(pm => pm.project_id === projId && pm.user_id === currentUser.id);
    if (currentUser.role !== 'Admin' && (!currentMember || currentMember.role !== 'Admin')) {
      throw new Error('Unauthorized: Project administrators only.');
    }

    if (db.project_members.some(pm => pm.project_id === projId && pm.user_id === parseInt(user_id))) {
      throw new Error('Resource already cataloged in project team.');
    }

    const newId = db.project_members.length > 0 ? Math.max(...db.project_members.map(pm => pm.id)) + 1 : 1;
    const newMember = {
      id: newId,
      project_id: projId,
      user_id: parseInt(user_id),
      role: role || 'Member'
    };
    db.project_members.push(newMember);
    save();
    return newMember;
  }

  // ─── REMOVE PROJECT TEAM MEMBERS ───
  const memberDeleteMatch = cleanUrl.match(/^\/api\/projects\/(\d+)\/members\/(\d+)$/);
  if (memberDeleteMatch && method === 'DELETE') {
    const projId = parseInt(memberDeleteMatch[1]);
    const userId = parseInt(memberDeleteMatch[2]);

    const proj = db.projects.find(p => p.id === projId);
    if (!proj) throw new Error('Target project not located.');

    if (proj.owner_id === userId) {
      throw new Error('Project master owner cannot be purged.');
    }

    const currentMember = db.project_members.find(pm => pm.project_id === projId && pm.user_id === currentUser.id);
    if (currentUser.role !== 'Admin' && (!currentMember || currentMember.role !== 'Admin') && currentUser.id !== userId) {
      throw new Error('Access denied: Unauthorized membership mutation.');
    }

    db.project_members = db.project_members.filter(pm => !(pm.project_id === projId && pm.user_id === userId));
    save();
    return { success: true };
  }

  // ─── MANAGE PROJECT TASKS ───
  const tasksMatch = cleanUrl.match(/^\/api\/projects\/(\d+)\/tasks$/);
  if (tasksMatch && method === 'POST') {
    const projId = parseInt(tasksMatch[1]);
    const { title, description, status, priority, assigned_to, due_date } = parsedBody;

    const proj = db.projects.find(p => p.id === projId);
    if (!proj) throw new Error('Workspace offline.');

    const currentMember = db.project_members.find(pm => pm.project_id === projId && pm.user_id === currentUser.id);
    if (currentUser.role !== 'Admin' && (!currentMember || currentMember.role !== 'Admin')) {
      throw new Error('Action limited to project administrative leads.');
    }

    const newId = db.tasks.length > 0 ? Math.max(...db.tasks.map(t => t.id)) + 1 : 1;
    const newTask = {
      id: newId,
      project_id: projId,
      title,
      description,
      status: status || 'To Do',
      priority: priority || 'Medium',
      assigned_to: assigned_to ? parseInt(assigned_to) : null,
      due_date: due_date || null
    };
    db.tasks.push(newTask);
    save();
    return newTask;
  }

  // ─── TASK UPDATE & DELETION ACTIONS ───
  const taskUpdateMatch = cleanUrl.match(/^\/api\/tasks\/(\d+)$/);
  if (taskUpdateMatch) {
    const taskId = parseInt(taskUpdateMatch[1]);
    const task = db.tasks.find(t => t.id === taskId);
    if (!task) throw new Error('Requested task reference missing.');

    if (method === 'PUT') {
      const currentMember = db.project_members.find(pm => pm.project_id === task.project_id && pm.user_id === currentUser.id);
      const isProjectAdmin = currentUser.role === 'Admin' || (currentMember && currentMember.role === 'Admin');
      const isAssigned = task.assigned_to === currentUser.id;

      if (!isProjectAdmin && !isAssigned) {
        throw new Error('Access Denied: Only designated assignees or administrators can modify tasks.');
      }

      if (isProjectAdmin) {
        const { title, description, status, priority, assigned_to, due_date } = parsedBody;
        if (title !== undefined) task.title = title;
        if (description !== undefined) task.description = description;
        if (status !== undefined) task.status = status;
        if (priority !== undefined) task.priority = priority;
        if (assigned_to !== undefined) task.assigned_to = assigned_to ? parseInt(assigned_to) : null;
        if (due_date !== undefined) task.due_date = due_date || null;
      } else {
        const { status } = parsedBody;
        if (status !== undefined) task.status = status;
      }

      save();
      return task;
    }

    if (method === 'DELETE') {
      const currentMember = db.project_members.find(pm => pm.project_id === task.project_id && pm.user_id === currentUser.id);
      const isProjectAdmin = currentUser.role === 'Admin' || (currentMember && currentMember.role === 'Admin');

      if (!isProjectAdmin) {
        throw new Error('Unauthorized action: Workspace administrators only.');
      }

      db.tasks = db.tasks.filter(t => t.id !== taskId);
      save();
      return { success: true };
    }
  }

  throw new Error(`Fallback Database Route not supported: ${method} ${cleanUrl}`);
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dbMode, setDbMode] = useState('API'); // API or Sandbox

  // Initialize DB Sandbox Seeding instantly
  useEffect(() => {
    getLocalStorageDb();
  }, []);

  // Load session from localStorage on initialization
  useEffect(() => {
    const savedToken = localStorage.getItem('ethara_token');
    const savedUser = localStorage.getItem('ethara_user');
    const savedMode = localStorage.getItem('ethara_db_mode');

    if (savedMode) setDbMode(savedMode);
    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
    }
    setLoading(false);
  }, []);

  // Login handler
  const login = async (email, password) => {
    if (dbMode === 'Sandbox') {
      const data = await simulateApi('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      }, null, null);

      localStorage.setItem('ethara_token', data.token);
      localStorage.setItem('ethara_user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      return data.user;
    }

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Login failed.');
      }

      localStorage.setItem('ethara_token', data.token);
      localStorage.setItem('ethara_user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      return data.user;
    } catch (err) {
      console.warn('API Authentication server unreachable. Toggling to Sandbox LocalStorage DB...', err);
      setDbMode('Sandbox');
      localStorage.setItem('ethara_db_mode', 'Sandbox');
      
      // Retry automatically in sandbox mode
      const data = await simulateApi('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      }, null, null);

      localStorage.setItem('ethara_token', data.token);
      localStorage.setItem('ethara_user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      return data.user;
    }
  };

  // Signup handler
  const signup = async (name, email, password, role) => {
    if (dbMode === 'Sandbox') {
      const data = await simulateApi('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, role })
      }, null, null);

      localStorage.setItem('ethara_token', data.token);
      localStorage.setItem('ethara_user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      return data.user;
    }

    try {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, email, password, role }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Registration failed.');
      }

      localStorage.setItem('ethara_token', data.token);
      localStorage.setItem('ethara_user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      return data.user;
    } catch (err) {
      console.warn('API Authentication server unreachable. Toggling to Sandbox LocalStorage DB...', err);
      setDbMode('Sandbox');
      localStorage.setItem('ethara_db_mode', 'Sandbox');

      // Retry automatically in sandbox mode
      const data = await simulateApi('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, role })
      }, null, null);

      localStorage.setItem('ethara_token', data.token);
      localStorage.setItem('ethara_user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      return data.user;
    }
  };

  // Logout handler
  const logout = () => {
    localStorage.removeItem('ethara_token');
    localStorage.removeItem('ethara_user');
    setToken(null);
    setUser(null);
  };

  // Toggle sandbox mode manually
  const toggleSandbox = (enable) => {
    const newMode = enable ? 'Sandbox' : 'API';
    setDbMode(newMode);
    localStorage.setItem('ethara_db_mode', newMode);
    logout(); // Force login refresh for state consistency
  };

  // Standard API call utility incorporating authentication headers
  const API_BASE = import.meta.env.VITE_API_URL || '';

  const apiCall = async (url, options = {}) => {
    if (dbMode === 'Sandbox') {
      return await simulateApi(url, options, token, user);
    }

    try {
      const headers = {
        'Content-Type': 'application/json',
        ...options.headers,
      };

      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch(`${API_BASE}${url}`, {
        ...options,
        headers,
      });

      // Check if session has expired
      if (response.status === 403 || response.status === 401) {
        logout();
        throw new Error('Your session has expired. Please log in again.');
      }

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'API request failed.');
      }

      return data;
    } catch (err) {
      // If server went down mid-session, fallback gracefully
      console.warn('API Endpoint call failed. Redirecting to local sandbox emulation context:', err);
      setDbMode('Sandbox');
      localStorage.setItem('ethara_db_mode', 'Sandbox');
      
      // Resubmit to sandbox engine
      return await simulateApi(url, options, token, user);
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, dbMode, toggleSandbox, login, signup, logout, apiCall }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
