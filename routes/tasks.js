const router = require('express').Router();
const pool = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');

const taskSelect = `
  SELECT t.*,
    u.name AS assignee_name,
    p.name AS project_name,
    CASE WHEN t.due_date < NOW() AND t.status != 'done' THEN true ELSE false END AS is_overdue
  FROM tasks t
  LEFT JOIN users u ON t.assignee_id = u.id
  LEFT JOIN projects p ON t.project_id = p.id
`;

// GET /api/tasks — member sees own tasks, admin sees all
router.get('/', authenticate, async (req, res) => {
  try {
    const where = req.user.role === 'admin' ? '' : 'WHERE t.assignee_id = $1';
    const params = req.user.role === 'admin' ? [] : [req.user.id];
    const result = await pool.query(`${taskSelect} ${where} ORDER BY t.due_date ASC`, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/tasks/project/:id — tasks for a specific project
router.get('/project/:id', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      `${taskSelect} WHERE t.project_id = $1 ORDER BY t.created_at DESC`,
      [req.params.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/tasks — any authenticated user can create a task
router.post('/', authenticate, async (req, res) => {
  const { title, description, project_id, assignee_id, priority = 'medium', due_date } = req.body;
  if (!title || !project_id || !due_date) {
    return res.status(400).json({ error: 'Title, project_id and due_date are required' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO tasks (title, description, project_id, assignee_id, created_by, priority, due_date)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [title, description, project_id, assignee_id, req.user.id, priority, due_date]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /api/tasks/:id/status — assignee or admin can update status
router.patch('/:id/status', authenticate, async (req, res) => {
  const { status } = req.body;
  if (!['todo', 'progress', 'done'].includes(status)) {
    return res.status(400).json({ error: 'Status must be todo, progress, or done' });
  }
  try {
    const task = await pool.query('SELECT * FROM tasks WHERE id = $1', [req.params.id]);
    if (!task.rows.length) return res.status(404).json({ error: 'Task not found' });
    if (req.user.role !== 'admin' && task.rows[0].assignee_id !== req.user.id) {
      return res.status(403).json({ error: 'Only the assignee or admin can update this task' });
    }
    const result = await pool.query(
      'UPDATE tasks SET status=$1, updated_at=NOW() WHERE id=$2 RETURNING *',
      [status, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/tasks/:id — admin only (full update)
router.put('/:id', authenticate, requireAdmin, async (req, res) => {
  const { title, description, assignee_id, priority, due_date, status } = req.body;
  try {
    const result = await pool.query(
      `UPDATE tasks SET
        title=COALESCE($1,title),
        description=COALESCE($2,description),
        assignee_id=COALESCE($3,assignee_id),
        priority=COALESCE($4,priority),
        due_date=COALESCE($5,due_date),
        status=COALESCE($6,status),
        updated_at=NOW()
       WHERE id=$7 RETURNING *`,
      [title, description, assignee_id, priority, due_date, status, req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Task not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/tasks/:id — admin only
router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM tasks WHERE id = $1', [req.params.id]);
    res.json({ message: 'Task deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
