import jwt from 'jsonwebtoken';
import { get } from '../database.js';

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-task-manager-key-998877';

// 1. Authenticate Token Middleware
export const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Format: "Bearer TOKEN"

  if (!token) {
    return res.status(401).json({ error: 'Access denied. Token missing.' });
  }

  jwt.verify(token, JWT_SECRET, (err, decodedUser) => {
    if (err) {
      return res.status(403).json({ error: 'Session expired or invalid token.' });
    }
    req.user = decodedUser;
    next();
  });
};

// 2. Require Project Access Middleware
// Ensures the authenticated user is either a Project Member or global Admin
export const requireProjectAccess = async (req, res, next) => {
  const projectId = req.params.id || req.params.projectId || req.body.project_id;
  
  if (!projectId) {
    return res.status(400).json({ error: 'Project ID is required for access check.' });
  }

  try {
    // If global Admin, grant automatic access
    if (req.user.role === 'Admin') {
      // Find the project membership role, default to Admin
      req.projectRole = 'Admin';
      return next();
    }

    // Check project_members table
    const membership = await get(
      'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
      [projectId, req.user.id]
    );

    if (!membership) {
      return res.status(403).json({ error: 'Access forbidden. You are not a member of this project.' });
    }

    req.projectRole = membership.role;
    next();
  } catch (error) {
    console.error('Error verifying project access:', error);
    res.status(500).json({ error: 'Internal server error verifying access.' });
  }
};

// 3. Require Project Admin Middleware
// Ensures the authenticated user is an Admin of the project (either project-level Admin or global Admin)
export const requireProjectAdmin = async (req, res, next) => {
  const projectId = req.params.id || req.params.projectId || req.body.project_id;

  if (!projectId) {
    return res.status(400).json({ error: 'Project ID is required for admin check.' });
  }

  try {
    // Check if the user is the project owner
    const project = await get('SELECT owner_id FROM projects WHERE id = ?', [projectId]);
    if (!project) {
      return res.status(404).json({ error: 'Project not found.' });
    }

    if (project.owner_id === req.user.id || req.user.role === 'Admin') {
      req.projectRole = 'Admin';
      return next();
    }

    // Check project_members table for Admin role
    const membership = await get(
      'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
      [projectId, req.user.id]
    );

    if (!membership || membership.role !== 'Admin') {
      return res.status(403).json({ error: 'Forbidden. This action requires Project Admin privileges.' });
    }

    req.projectRole = 'Admin';
    next();
  } catch (error) {
    console.error('Error verifying project admin privileges:', error);
    res.status(500).json({ error: 'Internal server error verifying privileges.' });
  }
};
