import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase } from './database.js';
import authRouter from './routes/auth.js';
import usersRouter from './routes/users.js';
import projectsRouter from './routes/projects.js';
import tasksRouter from './routes/tasks.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';

// Enable CORS for local development (dev server runs separately on port 5173)
if (!isProduction) {
  app.use(cors({
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  }));
}

app.use(express.json());

// Mount API routers
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/projects', projectsRouter);
app.use('/api', tasksRouter);

// System health/status check
app.get('/api/status', (req, res) => {
  res.json({
    status: 'healthy',
    message: 'Ethara Projects — Express REST API is online.',
    version: '1.0.0',
    author: 'Daksh Bhadouria, 4th Year MITS Gwalior',
    timestamp: new Date().toISOString()
  });
});

// In production, serve the built Vite frontend from ../frontend/dist
if (isProduction) {
  const distPath = path.resolve(__dirname, '..', 'frontend', 'dist');
  app.use(express.static(distPath));

  // Catch-all: send index.html for all non-API routes (React SPA routing)
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Global error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err.stack);
  res.status(500).json({ error: 'An unexpected error occurred on the server.' });
});

// Initialize database and start listening
const startServer = async () => {
  try {
    await initDatabase();
    app.listen(PORT, () => {
      console.log(`=========================================`);
      console.log(`  Ethara Projects Backend  |  PORT ${PORT}`);
      console.log(`  Created by: Daksh Bhadouria, 4th Year MITS Gwalior`);
      console.log(`  Mode: ${isProduction ? 'Production' : 'Development'}`);
      console.log(`  Health: http://localhost:${PORT}/api/status`);
      console.log(`=========================================`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
