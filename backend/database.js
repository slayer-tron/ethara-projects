import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.resolve(__dirname, 'project_manager.db');

// Connect to SQLite Database
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('SQLite connection error:', err.message);
  } else {
    console.log('Connected to SQLite database at:', dbPath);
    db.run('PRAGMA foreign_keys = ON;', (pragmaErr) => {
      if (pragmaErr) console.error('Failed to enable foreign keys:', pragmaErr);
    });
  }
});

// Convert db operations to promises for clean async/await syntax in routes
export const query = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

export const run = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
};

export const get = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

// Initialize database schema and seeds
export const initDatabase = async () => {
  console.log('Initializing database schema...');

  // 1. Create Users Table
  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('Admin', 'Member')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 2. Create Projects Table
  await run(`
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      owner_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE CASCADE
    )
  `);

  // 3. Create Project Members Table (Team assignments)
  await run(`
    CREATE TABLE IF NOT EXISTS project_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('Admin', 'Member')),
      FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      UNIQUE(project_id, user_id)
    )
  `);

  // 4. Create Tasks Table
  await run(`
    CREATE TABLE IF NOT EXISTS tasks (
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
    )
  `);

  // Check if seeding is required (if no users exist)
  const usersCount = await get('SELECT COUNT(*) as count FROM users');
  if (usersCount.count === 0) {
    console.log('No users found. Seeding initial test data...');
    
    // Hash a default password
    const hashedPassword = bcrypt.hashSync('password123', 10);

    // Seed Users
    const aliceId = (await run(`
      INSERT INTO users (name, email, password, role) 
      VALUES ('Alice Smith', 'alice@example.com', ?, 'Admin')
    `, [hashedPassword])).id;

    const bobId = (await run(`
      INSERT INTO users (name, email, password, role) 
      VALUES ('Bob Jones', 'bob@example.com', ?, 'Admin')
    `, [hashedPassword])).id;

    const charlieId = (await run(`
      INSERT INTO users (name, email, password, role) 
      VALUES ('Charlie Brown', 'charlie@example.com', ?, 'Member')
    `, [hashedPassword])).id;

    const davidId = (await run(`
      INSERT INTO users (name, email, password, role) 
      VALUES ('David Miller', 'david@example.com', ?, 'Member')
    `, [hashedPassword])).id;

    const emilyId = (await run(`
      INSERT INTO users (name, email, password, role) 
      VALUES ('Emily Watson', 'emily@example.com', ?, 'Member')
    `, [hashedPassword])).id;

    // Seed Projects
    const alphaProjId = (await run(`
      INSERT INTO projects (name, description, owner_id) 
      VALUES ('Project Alpha', 'The primary strategic initiative for visual updates and responsive architecture.', ?)
    `, [aliceId])).id;

    const betaProjId = (await run(`
      INSERT INTO projects (name, description, owner_id) 
      VALUES ('Project Beta', 'IoT dashboard interface and real-time sensory system integration.', ?)
    `, [bobId])).id;

    // Seed Project Memberships
    // Project Alpha members
    await run(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'Admin')`, [alphaProjId, aliceId]);
    await run(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'Member')`, [alphaProjId, charlieId]);
    await run(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'Member')`, [alphaProjId, davidId]);

    // Project Beta members
    await run(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'Admin')`, [betaProjId, bobId]);
    await run(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'Member')`, [betaProjId, davidId]);
    await run(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'Member')`, [betaProjId, emilyId]);

    // Seed Tasks (incorporating a few overdue tasks)
    const today = new Date();
    
    const formatOffsetDate = (daysOffset) => {
      const targetDate = new Date(today);
      targetDate.setDate(today.getDate() + daysOffset);
      return targetDate.toISOString().split('T')[0];
    };

    // Project Alpha tasks
    await run(`
      INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date)
      VALUES (?, 'Redesign Core Glassmorphism UI', 'Implement dynamic backdrops, cohesive HSL gradients, and unified CSS variables.', 'In Progress', 'High', ?, ?)
    `, [alphaProjId, charlieId, formatOffsetDate(3)]);

    await run(`
      INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date)
      VALUES (?, 'Configure JWT Server Authorization Router', 'Secure project creation and user invitation routines with proper middleware routing.', 'Done', 'High', ?, ?)
    `, [alphaProjId, aliceId, formatOffsetDate(-5)]);

    await run(`
      INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date)
      VALUES (?, 'Write End-to-End Playwright Tests', 'Integrate tests to verify project additions, role separation, and responsive state.', 'To Do', 'Medium', ?, ?)
    `, [alphaProjId, davidId, formatOffsetDate(7)]);

    await run(`
      INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date)
      VALUES (?, 'Database Schema Documentation', 'Document structuralSQLite tables, unique junctions, and dynamic cascade rules.', 'To Do', 'Low', ?, ?)
    `, [alphaProjId, charlieId, formatOffsetDate(-2)]); // OVERDUE Task! Status To Do, Due Date is in the past (-2 days)

    // Project Beta tasks
    await run(`
      INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date)
      VALUES (?, 'Calibrate Sensor Readings', 'Fix temperature calibration offsets and write unit tests for high heat alerts.', 'In Progress', 'High', ?, ?)
    `, [betaProjId, emilyId, formatOffsetDate(1)]);

    await run(`
      INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date)
      VALUES (?, 'Optimize WebSocket Streams', 'Minimize packet size and ensure reconnection strategies are active.', 'Done', 'Medium', ?, ?)
    `, [betaProjId, davidId, formatOffsetDate(-1)]);

    await run(`
      INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date)
      VALUES (?, 'Deploy IoT Core Emulator', 'Build docker setup for automated hardware emulation during testing cycles.', 'To Do', 'High', ?, ?)
    `, [betaProjId, emilyId, formatOffsetDate(-4)]); // OVERDUE Task! Status To Do, Due Date is in past (-4 days)

    console.log('Database seeded successfully.');
  } else {
    console.log('Database already has data. Skipping seed.');
  }
};

export default db;
