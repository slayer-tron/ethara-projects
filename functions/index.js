/**
 * Ethara Projects — Firebase Cloud Functions Entry Point
 * Created by Daksh Bhadouria, 4th Year IoT, MITS Gwalior
 *
 * This file wraps the Express backend as a 2nd-gen Firebase Cloud Function
 * so it can be served via Firebase Hosting rewrites for /api/** routes.
 */

import { onRequest } from 'firebase-functions/v2/https';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import sqlite3 from 'sqlite3';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ─── Database setup (ephemeral /tmp in Firebase, persistent locally) ───────
const DB_PATH = process.env.DB_PATH || '/tmp/project_manager.db';

const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('SQLite connection error:', err.message);
  } else {
    console.log('Connected to SQLite at:', DB_PATH);
    db.run('PRAGMA foreign_keys = ON;');
  }
});

const query = (sql, params = []) =>
  new Promise((resolve, reject) =>
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)))
  );

const run = (sql, params = []) =>
  new Promise((resolve, reject) =>
    db.run(sql, params, function (err) {
      err ? reject(err) : resolve({ id: this.lastID, changes: this.changes });
    })
  );

const get = (sql, params = []) =>
  new Promise((resolve, reject) =>
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)))
  );

// ─── Init schema + seed ────────────────────────────────────────────────────
const initDatabase = async () => {
  await run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('Admin', 'Member')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await run(`CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    owner_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE CASCADE
  )`);

  await run(`CREATE TABLE IF NOT EXISTS project_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('Admin', 'Member')),
    FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    UNIQUE(project_id, user_id)
  )`);

  await run(`CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL CHECK(status IN ('To Do', 'In Progress', 'Done')) DEFAULT 'To Do',
    priority TEXT NOT NULL CHECK(priority IN ('Low', 'Medium', 'High')) DEFAULT 'Medium',
    assigned_to INTEGER,
    due_date DATE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
    FOREIGN KEY (assigned_to) REFERENCES users (id) ON DELETE SET NULL
  )`);

  const usersCount = await get('SELECT COUNT(*) as count FROM users');
  if (usersCount.count === 0) {
    const hp = bcrypt.hashSync('password123', 10);
    const aliceId = (await run(`INSERT INTO users (name, email, password, role) VALUES ('Alice Smith', 'alice@example.com', ?, 'Admin')`, [hp])).id;
    const bobId = (await run(`INSERT INTO users (name, email, password, role) VALUES ('Bob Jones', 'bob@example.com', ?, 'Admin')`, [hp])).id;
    const charlieId = (await run(`INSERT INTO users (name, email, password, role) VALUES ('Charlie Brown', 'charlie@example.com', ?, 'Member')`, [hp])).id;
    const davidId = (await run(`INSERT INTO users (name, email, password, role) VALUES ('David Miller', 'david@example.com', ?, 'Member')`, [hp])).id;
    const emilyId = (await run(`INSERT INTO users (name, email, password, role) VALUES ('Emily Watson', 'emily@example.com', ?, 'Member')`, [hp])).id;

    const alphaProjId = (await run(`INSERT INTO projects (name, description, owner_id) VALUES ('Project Alpha', 'Strategic initiative for UI and architecture.', ?)`, [aliceId])).id;
    const betaProjId = (await run(`INSERT INTO projects (name, description, owner_id) VALUES ('Project Beta', 'IoT dashboard and real-time sensor integration.', ?)`, [bobId])).id;

    await run(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'Admin')`, [alphaProjId, aliceId]);
    await run(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'Member')`, [alphaProjId, charlieId]);
    await run(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'Member')`, [alphaProjId, davidId]);
    await run(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'Admin')`, [betaProjId, bobId]);
    await run(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'Member')`, [betaProjId, davidId]);
    await run(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'Member')`, [betaProjId, emilyId]);

    const fmt = (d) => { const t = new Date(); t.setDate(t.getDate() + d); return t.toISOString().split('T')[0]; };
    await run(`INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date) VALUES (?, 'Redesign Core UI', 'Implement glassmorphism and HSL gradients.', 'In Progress', 'High', ?, ?)`, [alphaProjId, charlieId, fmt(3)]);
    await run(`INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date) VALUES (?, 'JWT Auth Router', 'Secure middleware routing with token validation.', 'Done', 'High', ?, ?)`, [alphaProjId, aliceId, fmt(-5)]);
    await run(`INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date) VALUES (?, 'Write E2E Tests', 'Verify project additions and role separation.', 'To Do', 'Medium', ?, ?)`, [alphaProjId, davidId, fmt(7)]);
    await run(`INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date) VALUES (?, 'Database Docs', 'Document SQLite tables and cascade rules.', 'To Do', 'Low', ?, ?)`, [alphaProjId, charlieId, fmt(-2)]);
    await run(`INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date) VALUES (?, 'Calibrate Sensors', 'Fix temperature offsets and write alert unit tests.', 'In Progress', 'High', ?, ?)`, [betaProjId, emilyId, fmt(1)]);
    await run(`INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date) VALUES (?, 'Optimize WebSockets', 'Minimize packet size and reconnection strategy.', 'Done', 'Medium', ?, ?)`, [betaProjId, davidId, fmt(-1)]);
    await run(`INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date) VALUES (?, 'Deploy IoT Emulator', 'Docker setup for automated hardware emulation.', 'To Do', 'High', ?, ?)`, [betaProjId, emilyId, fmt(-4)]);

    console.log('Database seeded.');
  }
};

// ─── Express App ───────────────────────────────────────────────────────────
const app = express();
const JWT_SECRET = process.env.JWT_SECRET || 'ethara_super_secret_jwt_key_2025';

app.use(cors({ origin: true, methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Authorization'] }));
app.use(express.json());

// Auth middleware
const authenticate = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access denied. No token provided.' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(403).json({ error: 'Invalid or expired token.' });
  }
};

// ─── Auth Routes ──────────────────────────────────────────────────────────
app.post('/api/auth/signup', async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email, and password are required.' });
  const validRole = ['Admin', 'Member'].includes(role) ? role : 'Member';
  try {
    const existing = await get('SELECT id FROM users WHERE email = ?', [email]);
    if (existing) return res.status(409).json({ error: 'A user with this email already exists.' });
    const hashed = await bcrypt.hash(password, 10);
    const result = await run('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)', [name, email, hashed, validRole]);
    const user = { id: result.id, name, email, role: validRole };
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });
  try {
    const user = await get('SELECT * FROM users WHERE email = ?', [email]);
    if (!user) return res.status(401).json({ error: 'Invalid credentials.' });
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials.' });
    const payload = { id: user.id, name: user.name, email: user.email, role: user.role };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: payload });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Users Route ──────────────────────────────────────────────────────────
app.get('/api/users', authenticate, async (req, res) => {
  const search = req.query.search || '';
  try {
    const users = await query(
      'SELECT id, name, email, role FROM users WHERE name LIKE ? OR email LIKE ? LIMIT 20',
      [`%${search}%`, `%${search}%`]
    );
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Projects Routes ───────────────────────────────────────────────────────
app.get('/api/projects', authenticate, async (req, res) => {
  try {
    const projects = await query(`
      SELECT p.id, p.name, p.description, p.created_at,
             u.name AS owner_name,
             pm.role AS user_project_role,
             COUNT(DISTINCT t.id) AS task_count,
             SUM(CASE WHEN t.status = 'Done' THEN 1 ELSE 0 END) AS done_count,
             COUNT(DISTINCT pm2.user_id) AS member_count
      FROM projects p
      JOIN project_members pm ON p.id = pm.project_id AND pm.user_id = ?
      JOIN users u ON p.owner_id = u.id
      LEFT JOIN tasks t ON p.id = t.project_id
      LEFT JOIN project_members pm2 ON p.id = pm2.project_id
      GROUP BY p.id ORDER BY p.created_at DESC
    `, [req.user.id]);
    res.json(projects);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/projects', authenticate, async (req, res) => {
  if (req.user.role !== 'Admin') return res.status(403).json({ error: 'Only Admins can create projects.' });
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Project name is required.' });
  try {
    const result = await run('INSERT INTO projects (name, description, owner_id) VALUES (?, ?, ?)', [name, description || '', req.user.id]);
    await run('INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)', [result.id, req.user.id, 'Admin']);
    res.status(201).json({ id: result.id, name, description: description || '', owner_id: req.user.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/projects/:id', authenticate, async (req, res) => {
  try {
    const member = await get('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (!member) return res.status(403).json({ error: 'Access denied.' });
    const project = await get(`
      SELECT p.*, u.name AS owner_name, pm.role AS user_project_role
      FROM projects p JOIN users u ON p.owner_id = u.id
      JOIN project_members pm ON p.id = pm.project_id AND pm.user_id = ?
      WHERE p.id = ?
    `, [req.user.id, req.params.id]);
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    const tasks = await query(`
      SELECT t.*, u.name AS assignee_name FROM tasks t
      LEFT JOIN users u ON t.assigned_to = u.id WHERE t.project_id = ?
    `, [req.params.id]);
    const members = await query(`
      SELECT u.id, u.name, u.email, u.role AS system_role, pm.role AS project_role
      FROM project_members pm JOIN users u ON pm.user_id = u.id WHERE pm.project_id = ?
    `, [req.params.id]);
    res.json({ ...project, tasks, members });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/projects/:id', authenticate, async (req, res) => {
  try {
    const member = await get('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (!member || member.role !== 'Admin') return res.status(403).json({ error: 'Only project Admins can delete a project.' });
    await run('DELETE FROM projects WHERE id = ?', [req.params.id]);
    res.json({ message: 'Project deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/projects/:id/members', authenticate, async (req, res) => {
  const { user_id, role } = req.body;
  try {
    const member = await get('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (!member || member.role !== 'Admin') return res.status(403).json({ error: 'Only project Admins can add members.' });
    await run('INSERT OR IGNORE INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)', [req.params.id, user_id, role || 'Member']);
    res.status(201).json({ message: 'Member added.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/projects/:projectId/members/:userId', authenticate, async (req, res) => {
  try {
    const member = await get('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [req.params.projectId, req.user.id]);
    if (!member || member.role !== 'Admin') return res.status(403).json({ error: 'Only project Admins can remove members.' });
    await run('DELETE FROM project_members WHERE project_id = ? AND user_id = ?', [req.params.projectId, req.params.userId]);
    res.json({ message: 'Member removed.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Tasks Routes ──────────────────────────────────────────────────────────
app.post('/api/projects/:projectId/tasks', authenticate, async (req, res) => {
  const { title, description, priority, assigned_to, due_date } = req.body;
  try {
    const member = await get('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [req.params.projectId, req.user.id]);
    if (!member || member.role !== 'Admin') return res.status(403).json({ error: 'Only project Admins can create tasks.' });
    if (!title) return res.status(400).json({ error: 'Task title is required.' });
    const result = await run(
      'INSERT INTO tasks (project_id, title, description, priority, assigned_to, due_date) VALUES (?, ?, ?, ?, ?, ?)',
      [req.params.projectId, title, description || '', priority || 'Medium', assigned_to || null, due_date || null]
    );
    res.status(201).json({ id: result.id, message: 'Task created.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/tasks/:id', authenticate, async (req, res) => {
  const { title, description, status, priority, assigned_to, due_date } = req.body;
  try {
    const task = await get('SELECT t.project_id FROM tasks t WHERE t.id = ?', [req.params.id]);
    if (!task) return res.status(404).json({ error: 'Task not found.' });
    const member = await get('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [task.project_id, req.user.id]);
    if (!member) return res.status(403).json({ error: 'Access denied.' });
    if (member.role !== 'Admin' && (title || priority || assigned_to !== undefined || due_date !== undefined)) {
      return res.status(403).json({ error: 'Members can only update task status.' });
    }
    await run(`
      UPDATE tasks SET
        title = COALESCE(?, title),
        description = COALESCE(?, description),
        status = COALESCE(?, status),
        priority = COALESCE(?, priority),
        assigned_to = CASE WHEN ? IS NOT NULL THEN ? ELSE assigned_to END,
        due_date = CASE WHEN ? IS NOT NULL THEN ? ELSE due_date END,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [title || null, description || null, status || null, priority || null, assigned_to, assigned_to, due_date, due_date, req.params.id]);
    res.json({ message: 'Task updated.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/tasks/:id', authenticate, async (req, res) => {
  try {
    const task = await get('SELECT project_id FROM tasks WHERE id = ?', [req.params.id]);
    if (!task) return res.status(404).json({ error: 'Task not found.' });
    const member = await get('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [task.project_id, req.user.id]);
    if (!member || member.role !== 'Admin') return res.status(403).json({ error: 'Only Admins can delete tasks.' });
    await run('DELETE FROM tasks WHERE id = ?', [req.params.id]);
    res.json({ message: 'Task deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Status ───────────────────────────────────────────────────────────────
app.get('/api/status', (req, res) => {
  res.json({
    status: 'healthy',
    message: 'Ethara Projects API is online.',
    author: 'Daksh Bhadouria, 4th Year IoT, MITS Gwalior',
    timestamp: new Date().toISOString(),
  });
});

// ─── Firebase Function Export ─────────────────────────────────────────────
let dbReady = false;
const ensureDb = async () => {
  if (!dbReady) {
    await initDatabase();
    dbReady = true;
  }
};

export const api = onRequest({ region: 'us-central1', memory: '512MiB', timeoutSeconds: 60 }, async (req, res) => {
  await ensureDb();
  app(req, res);
});
