import express from 'express';
import { run, query, get } from '../database.js';
import { authenticateToken, requireProjectAccess, requireProjectAdmin } from '../middleware/auth.js';

const router = express.Router();

// 1. GET /api/projects - Retrieve all projects active user is a part of
router.get('/', authenticateToken, async (req, res) => {
  try {
    let projects;
    if (req.user.role === 'Admin') {
      // Global Admins can see all projects in the system
      projects = await query(`
        SELECT p.*, u.name as owner_name, 'Admin' as user_project_role
        FROM projects p
        JOIN users u ON p.owner_id = u.id
        ORDER BY p.created_at DESC
      `);
    } else {
      // Standard members only see projects they are added to
      projects = await query(`
        SELECT p.*, u.name as owner_name, pm.role as user_project_role
        FROM projects p
        JOIN users u ON p.owner_id = u.id
        JOIN project_members pm ON p.id = pm.project_id
        WHERE pm.user_id = ?
        ORDER BY p.created_at DESC
      `, [req.user.id]);
    }

    // Attach task count stats to each project for better card dashboard renders
    const projectsWithStats = await Promise.all(projects.map(async (project) => {
      const stats = await get(`
        SELECT 
          COUNT(id) as total_tasks,
          SUM(CASE WHEN status = 'Done' THEN 1 ELSE 0 END) as completed_tasks
        FROM tasks
        WHERE project_id = ?
      `, [project.id]);

      return {
        ...project,
        total_tasks: stats.total_tasks || 0,
        completed_tasks: stats.completed_tasks || 0
      };
    }));

    res.json(projectsWithStats);
  } catch (error) {
    console.error('Fetch projects error:', error);
    res.status(500).json({ error: 'Internal server error fetching projects.' });
  }
});

// 2. POST /api/projects - Create new project
router.post('/', authenticateToken, async (req, res) => {
  const { name, description } = req.body;

  if (!name || name.trim() === '') {
    return res.status(400).json({ error: 'Project name is required.' });
  }

  try {
    // Insert new project record
    const projectInsert = await run(
      'INSERT INTO projects (name, description, owner_id) VALUES (?, ?, ?)',
      [name.trim(), description ? description.trim() : '', req.user.id]
    );

    const projectId = projectInsert.id;

    // Creator is automatically added to project_members as an Admin of this project
    await run(
      'INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)',
      [projectId, req.user.id, 'Admin']
    );

    const createdProject = await get(`
      SELECT p.*, u.name as owner_name, 'Admin' as user_project_role
      FROM projects p
      JOIN users u ON p.owner_id = u.id
      WHERE p.id = ?
    `, [projectId]);

    res.status(201).json({
      message: 'Project created successfully!',
      project: {
        ...createdProject,
        total_tasks: 0,
        completed_tasks: 0
      }
    });
  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ error: 'Internal server error creating project.' });
  }
});

// 3. GET /api/projects/:id - Retrieve specific project details (Tasks + Members)
router.get('/:id', authenticateToken, requireProjectAccess, async (req, res) => {
  const projectId = req.params.id;

  try {
    // Fetch project overview
    const project = await get(`
      SELECT p.*, u.name as owner_name
      FROM projects p
      JOIN users u ON p.owner_id = u.id
      WHERE p.id = ?
    `, [projectId]);

    if (!project) {
      return res.status(404).json({ error: 'Project not found.' });
    }

    // Fetch team members
    const members = await query(`
      SELECT u.id, u.name, u.email, pm.role, u.role as global_role
      FROM project_members pm
      JOIN users u ON pm.user_id = u.id
      WHERE pm.project_id = ?
      ORDER BY u.name ASC
    `, [projectId]);

    // Fetch tasks
    const tasks = await query(`
      SELECT t.*, u.name as assignee_name, u.email as assignee_email
      FROM tasks t
      LEFT JOIN users u ON t.assigned_to = u.id
      WHERE t.project_id = ?
      ORDER BY t.created_at DESC
    `, [projectId]);

    res.json({
      ...project,
      user_project_role: req.projectRole, // Attached by requireProjectAccess middleware
      members,
      tasks
    });
  } catch (error) {
    console.error('Fetch project details error:', error);
    res.status(500).json({ error: 'Internal server error fetching project details.' });
  }
});

// 4. PUT /api/projects/:id - Update project name & description (Project Admin only)
router.put('/:id', authenticateToken, requireProjectAdmin, async (req, res) => {
  const projectId = req.params.id;
  const { name, description } = req.body;

  if (!name || name.trim() === '') {
    return res.status(400).json({ error: 'Project name is required.' });
  }

  try {
    await run(
      'UPDATE projects SET name = ?, description = ? WHERE id = ?',
      [name.trim(), description ? description.trim() : '', projectId]
    );

    const updatedProject = await get('SELECT * FROM projects WHERE id = ?', [projectId]);
    res.json({ message: 'Project details updated successfully!', project: updatedProject });
  } catch (error) {
    console.error('Update project error:', error);
    res.status(500).json({ error: 'Internal server error updating project details.' });
  }
});

// 5. DELETE /api/projects/:id - Delete project (Owner or global Admin only)
router.delete('/:id', authenticateToken, async (req, res) => {
  const projectId = req.params.id;

  try {
    const project = await get('SELECT owner_id FROM projects WHERE id = ?', [projectId]);
    if (!project) {
      return res.status(404).json({ error: 'Project not found.' });
    }

    // Only Owner of project or Global Admin can delete a project
    if (project.owner_id !== req.user.id && req.user.role !== 'Admin') {
      return res.status(403).json({ error: 'Forbidden. Only the project owner or global Admin can delete this project.' });
    }

    await run('DELETE FROM projects WHERE id = ?', [projectId]);
    res.json({ message: 'Project and all associated tasks deleted successfully.' });
  } catch (error) {
    console.error('Delete project error:', error);
    res.status(500).json({ error: 'Internal server error deleting project.' });
  }
});

// 6. POST /api/projects/:id/members - Invite a member to the project (Project Admin only)
router.post('/:id/members', authenticateToken, requireProjectAdmin, async (req, res) => {
  const projectId = req.params.id;
  const { user_id, role } = req.body;

  if (!user_id || !role) {
    return res.status(400).json({ error: 'User ID and role (Admin/Member) are required.' });
  }

  if (role !== 'Admin' && role !== 'Member') {
    return res.status(400).json({ error: 'Invalid membership role. Must be Admin or Member.' });
  }

  try {
    // Check if target user actually exists
    const targetUser = await get('SELECT id FROM users WHERE id = ?', [user_id]);
    if (!targetUser) {
      return res.status(404).json({ error: 'Target user to add does not exist.' });
    }

    // Check if user is already a member
    const existingMember = await get(
      'SELECT id FROM project_members WHERE project_id = ? AND user_id = ?',
      [projectId, user_id]
    );

    if (existingMember) {
      return res.status(400).json({ error: 'User is already a member of this project.' });
    }

    // Add user as project member
    await run(
      'INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)',
      [projectId, user_id, role]
    );

    const addedMember = await get(`
      SELECT u.id, u.name, u.email, pm.role, u.role as global_role
      FROM project_members pm
      JOIN users u ON pm.user_id = u.id
      WHERE pm.project_id = ? AND pm.user_id = ?
    `, [projectId, user_id]);

    res.status(201).json({
      message: 'Member added to project team successfully!',
      member: addedMember
    });
  } catch (error) {
    console.error('Add project member error:', error);
    res.status(500).json({ error: 'Internal server error adding team member.' });
  }
});

// 7. DELETE /api/projects/:id/members/:userId - Remove member from the project (Project Admin only)
router.delete('/:id/members/:userId', authenticateToken, requireProjectAdmin, async (req, res) => {
  const projectId = req.params.id;
  const targetUserId = req.params.userId;

  try {
    // Enforce that we cannot delete the project owner from members
    const project = await get('SELECT owner_id FROM projects WHERE id = ?', [projectId]);
    if (!project) {
      return res.status(404).json({ error: 'Project not found.' });
    }

    if (project.owner_id === parseInt(targetUserId)) {
      return res.status(400).json({ error: 'Cannot remove the primary project owner from the team.' });
    }

    const deleteResult = await run(
      'DELETE FROM project_members WHERE project_id = ? AND user_id = ?',
      [projectId, targetUserId]
    );

    if (deleteResult.changes === 0) {
      return res.status(404).json({ error: 'Member record not found in this project.' });
    }

    res.json({ message: 'Member removed from project team successfully.' });
  } catch (error) {
    console.error('Remove member error:', error);
    res.status(500).json({ error: 'Internal server error removing member.' });
  }
});

export default router;
