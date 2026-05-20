import express from 'express';
import { query } from '../database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Get list of all users or filter by search query (authenticated only)
router.get('/', authenticateToken, async (req, res) => {
  const search = req.query.search || '';
  
  try {
    let sql = 'SELECT id, name, email, role, created_at FROM users';
    let params = [];

    if (search) {
      sql += ' WHERE name LIKE ? OR email LIKE ?';
      const likeParam = `%${search}%`;
      params.push(likeParam, likeParam);
    }

    sql += ' ORDER BY name ASC';
    const users = await query(sql, params);
    res.json(users);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Internal server error fetching users list.' });
  }
});

export default router;
