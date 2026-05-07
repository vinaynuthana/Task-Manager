const router = require('express').Router();
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');

// GET /api/projects
router.get('/', authenticate, async (req, res) => {
  try {
    const q = req.user.role === 'admin'
      ? `SELECT p.*, u.name AS owner_name,
           array_agg(DISTINCT pm.user_id) FILTER (WHERE pm.user_id IS NOT NULL) AS members
         FROM projects p
         LEFT JOIN users u ON p.owner_id = u.id
         LEFT JOIN project_members pm ON p.id = pm.project_id
         GROUP BY p.id, u.name ORDER BY p.created_at DESC`
      : `SELECT p.*, u.name AS owner_name,
           array_agg(DISTINCT pm.user_id) FILTER (WHERE pm.user_id IS NOT NULL) AS members
         FROM projects p
         JOIN project_members pm2 ON p.id = pm2.project_id AND pm2.user_id = $1
         LEFT JOIN users u ON p.owner_id = u.id
         LEFT JOIN project_members pm ON p.id = pm.project_id
         GROUP BY p.id, u.name ORDER BY p.created_at DESC`;
    const params = req.user.role === 'admin' ? [] : [req.user.id];
    const result = await pool.query(q, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/projects — admin only
router.post('/', authenticate, requireAdmin, async (req, res) => {
  const { name, description, members = [] } = req.body;
  if (!name) return res.status(400).json({ error: 'Project name required' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      'INSERT INTO projects (name, description, owner_id) VALUES ($1,$2,$3) RETURNING *',
      [name, description, req.user.id]
    );
    const project = result.rows[0];
    const allMembers = [...new Set([...members, req.user.id])];
    for (const uid of allMembers) {
      await client.query(
        'INSERT INTO project_members (project_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
        [project.id, uid]
      );
    }
    await client.query('COMMIT');
    res.status(201).json(project);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    client.release();
  }
});

// PUT /api/projects/:id — admin only
router.put('/:id', authenticate, requireAdmin, async (req, res) => {
  const { name, description, members } = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      'UPDATE projects SET name=COALESCE($1,name), description=COALESCE($2,description) WHERE id=$3 RETURNING *',
      [name, description, req.params.id]
    );
    if (!result.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Project not found' });
    }
    if (members) {
      await client.query('DELETE FROM project_members WHERE project_id = $1', [req.params.id]);
      for (const uid of members) {
        await client.query(
          'INSERT INTO project_members (project_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
          [req.params.id, uid]
        );
      }
    }
    await client.query('COMMIT');
    res.json(result.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    client.release();
  }
});

// DELETE /api/projects/:id — admin only
router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM projects WHERE id = $1', [req.params.id]);
    res.json({ message: 'Project deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
