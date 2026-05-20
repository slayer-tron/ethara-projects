import express from 'express';
import { run, get } from '../database.js';
import { authenticateToken, requireProjectAdmin } from '../middleware/auth.js';

const router = express.Router();

// 1. POST /api/projects/:projectId/tasks - Create a task (Project Admin only)
// Note: We use req.params.projectId, so we configure middleware for it.
router.post('/projects/:projectId/tasks', authenticateToken, requireProjectAdmin, async (req, res) => {
  const projectId = req.params.projectId;
  const { title, description, status, priority, assigned_to, due_date } = req.body;

  if (!title || title.trim() === '') {
    return res.status(400).json({ error: 'Task title is required.' });
  }

  // Set defaults
  const taskStatus = status || 'To Do';
  const taskPriority = priority || 'Medium';
  const taskAssignedTo = assigned_to || null;
  const taskDueDate = due_date || null;

  // Validate values
  if (!['To Do', 'In Progress', 'Done'].includes(taskStatus)) {
    return res.status(400).json({ error: 'Invalid task status. Must be: To Do, In Progress, or Done.' });
  }
  if (!['Low', 'Medium', 'High'].includes(taskPriority)) {
    return res.status(400).json({ error: 'Invalid task priority. Must be: Low, Medium, or High.' });
  }

  try {
    // If assignee specified, verify they belong to this project
    if (taskAssignedTo) {
      const isMember = await get(
        'SELECT id FROM project_members WHERE project_id = ? AND user_id = ?',
        [projectId, taskAssignedTo]
      );
      if (!isMember) {
        return res.status(400).json({ error: 'Assignee must be a registered member of this project.' });
      }
    }

    const result = await run(`
      INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [projectId, title.trim(), description ? description.trim() : '', taskStatus, taskPriority, taskAssignedTo, taskDueDate]);

    const createdTask = await get(`
      SELECT t.*, u.name as assignee_name, u.email as assignee_email
      FROM tasks t
      LEFT JOIN users u ON t.assigned_to = u.id
      WHERE t.id = ?
    `, [result.id]);

    res.status(201).json({
      message: 'Task created successfully!',
      task: createdTask
    });
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({ error: 'Internal server error creating task.' });
  }
});

// 2. PUT /api/tasks/:taskId - Update task details
// Project Admins can update everything.
// Assigned Members can ONLY update task status (To Do, In Progress, Done).
router.put('/tasks/:taskId', authenticateToken, async (req, res) => {
  const taskId = req.params.taskId;
  const { title, description, status, priority, assigned_to, due_date } = req.body;

  try {
    // Fetch current task and check project details
    const task = await get('SELECT * FROM tasks WHERE id = ?', [taskId]);
    if (!task) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    const projectId = task.project_id;

    // Check project owner
    const project = await get('SELECT owner_id FROM projects WHERE id = ?', [projectId]);
    const isOwner = project && project.owner_id === req.user.id;

    // Get user's membership role inside this project
    const membership = await get(
      'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
      [projectId, req.user.id]
    );

    const isGlobalAdmin = req.user.role === 'Admin';
    const isProjectAdmin = isOwner || (membership && membership.role === 'Admin');
    const isProjectMember = membership && membership.role === 'Member';

    if (!isGlobalAdmin && !isProjectAdmin && !isProjectMember) {
      return res.status(403).json({ error: 'Forbidden. You are not a team member of this project.' });
    }

    // Task modification logic based on Role
    if (isGlobalAdmin || isProjectAdmin) {
      // 1. Full admin authorization: Can update everything
      const updatedStatus = status || task.status;
      const updatedPriority = priority || task.priority;
      const updatedTitle = title !== undefined ? title.trim() : task.title;
      const updatedDescription = description !== undefined ? description.trim() : task.description;
      const updatedDueDate = due_date !== undefined ? due_date : task.due_date;
      
      let updatedAssignedTo = task.assigned_to;
      if (assigned_to !== undefined) {
        if (assigned_to === null || assigned_to === '') {
          updatedAssignedTo = null;
        } else {
          // Verify new assignee belongs to this project
          const isMember = await get(
            'SELECT id FROM project_members WHERE project_id = ? AND user_id = ?',
            [projectId, assigned_to]
          );
          if (!isMember) {
            return res.status(400).json({ error: 'New assignee must be a registered member of this project.' });
          }
          updatedAssignedTo = assigned_to;
        }
      }

      // Validations
      if (!updatedTitle) {
        return res.status(400).json({ error: 'Task title cannot be empty.' });
      }
      if (!['To Do', 'In Progress', 'Done'].includes(updatedStatus)) {
        return res.status(400).json({ error: 'Invalid status value.' });
      }
      if (!['Low', 'Medium', 'High'].includes(updatedPriority)) {
        return res.status(400).json({ error: 'Invalid priority value.' });
      }

      await run(`
        UPDATE tasks 
        SET title = ?, description = ?, status = ?, priority = ?, assigned_to = ?, due_date = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [updatedTitle, updatedDescription, updatedStatus, updatedPriority, updatedAssignedTo, updatedDueDate, taskId]);

    } else if (isProjectMember) {
      // 2. Member authorization: Can only update STATUS, and only if assigned to this task
      if (task.assigned_to !== req.user.id) {
        return res.status(403).json({ error: 'Forbidden. Members can only update tasks assigned directly to them.' });
      }

      // Block member from updating other fields
      if (title !== undefined || description !== undefined || priority !== undefined || assigned_to !== undefined || due_date !== undefined) {
        return res.status(403).json({ error: 'Forbidden. Members are only permitted to update the status of their assigned tasks.' });
      }

      if (!status) {
        return res.status(400).json({ error: 'Status is required for update.' });
      }

      if (!['To Do', 'In Progress', 'Done'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status value. Must be To Do, In Progress, or Done.' });
      }

      await run(`
        UPDATE tasks 
        SET status = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [status, taskId]);
    }

    const updatedTask = await get(`
      SELECT t.*, u.name as assignee_name, u.email as assignee_email
      FROM tasks t
      LEFT JOIN users u ON t.assigned_to = u.id
      WHERE t.id = ?
    `, [taskId]);

    res.json({
      message: 'Task updated successfully!',
      task: updatedTask
    });

  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({ error: 'Internal server error updating task.' });
  }
});

// 3. DELETE /api/tasks/:taskId - Delete a task (Project Admin only)
router.delete('/tasks/:taskId', authenticateToken, async (req, res) => {
  const taskId = req.params.taskId;

  try {
    const task = await get('SELECT * FROM tasks WHERE id = ?', [taskId]);
    if (!task) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    const projectId = task.project_id;

    // Check project owner
    const project = await get('SELECT owner_id FROM projects WHERE id = ?', [projectId]);
    const isOwner = project && project.owner_id === req.user.id;

    // Check membership role
    const membership = await get(
      'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
      [projectId, req.user.id]
    );

    const isGlobalAdmin = req.user.role === 'Admin';
    const isProjectAdmin = isOwner || (membership && membership.role === 'Admin');

    if (!isGlobalAdmin && !isProjectAdmin) {
      return res.status(403).json({ error: 'Forbidden. Only Project Admins can delete tasks.' });
    }

    await run('DELETE FROM tasks WHERE id = ?', [taskId]);
    res.json({ message: 'Task deleted successfully.' });
  } catch (error) {
    console.error('Delete task error:', error);
    res.status(500).json({ error: 'Internal server error deleting task.' });
  }
});

export default router;
