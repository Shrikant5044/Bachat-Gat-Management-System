const pool = require('../db');
const generateId = require('../utils/idGenerator');
const { syncGroupFund } = require('../utils/fundUpdater');

// ── GET ALL ──────────────────────────────────────────────────────────────────
exports.getAll = async (req, res) => {
  try {
    const { start, end } = req.query;
    let query = `SELECT s.*, m.name FROM savings s
                 LEFT JOIN member m ON s.member_id = m.member_id`;
    let params = [];

    if (start && end) {
      query += ` WHERE s.date BETWEEN ? AND ?`;
      params.push(start, end);
    } else if (start) {
      query += ` WHERE s.date >= ?`;
      params.push(start);
    } else if (end) {
      query += ` WHERE s.date <= ?`;
      params.push(end);
    }
    query += ` ORDER BY s.savings_id DESC`;

    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error('[savingsController.getAll]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── GET BY ID ────────────────────────────────────────────────────────────────
exports.getById = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM savings WHERE savings_id = ?',
      [req.params.id]
    );
    if (rows.length === 0)
      return res.status(404).json({ error: 'Savings record not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('[savingsController.getById]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── CREATE ────────────────────────────────────────────────────────────────────
exports.create = async (req, res) => {
  console.log('[savingsController.create] body:', req.body);
  const { member_id, amount, month, date, status } = req.body;

  if (!member_id) return res.status(400).json({ error: 'Member is required.' });
  if (!amount || isNaN(amount) || Number(amount) <= 0)
    return res.status(400).json({ error: 'A valid positive amount is required.' });

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const savings_id = await generateId('savings', 'savings_id', 'S', connection);
    await connection.query(
      'INSERT INTO savings (savings_id, member_id, amount, month, date, status) VALUES (?, ?, ?, ?, ?, ?)',
      [savings_id, member_id, amount, month || null, date || null, status || 'Paid']
    );

    // Sync Group Fund — Credit (savings come in)
    await syncGroupFund(
      connection, date || new Date().toISOString().split('T')[0],
      'Credit', amount, `Savings Added: Member ${member_id}`
    );

    await connection.commit();
    res.status(201).json({ message: 'Savings record added successfully', savings_id });
  } catch (err) {
    await connection.rollback();
    console.error('[savingsController.create]', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    connection.release();
  }
};

// ── UPDATE ────────────────────────────────────────────────────────────────────
exports.update = async (req, res) => {
  console.log('[savingsController.update] params:', req.params, 'body:', req.body);
  const { member_id, amount, month, date, status } = req.body;

  if (!member_id) return res.status(400).json({ error: 'Member is required.' });
  if (!amount || isNaN(amount) || Number(amount) <= 0)
    return res.status(400).json({ error: 'A valid positive amount is required.' });

  try {
    const [result] = await pool.query(
      'UPDATE savings SET member_id=?, amount=?, month=?, date=?, status=? WHERE savings_id=?',
      [member_id, amount, month || null, date || null, status || 'Paid', req.params.id]
    );
    if (result.affectedRows === 0)
      return res.status(404).json({ error: 'Savings record not found' });
    res.json({ message: 'Savings record updated successfully' });
  } catch (err) {
    console.error('[savingsController.update]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── DELETE ────────────────────────────────────────────────────────────────────
exports.remove = async (req, res) => {
  console.log('[savingsController.delete] id:', req.params.id);
  try {
    const [result] = await pool.query(
      'DELETE FROM savings WHERE savings_id = ?',
      [req.params.id]
    );
    if (result.affectedRows === 0)
      return res.status(404).json({ error: 'Savings record not found' });
    res.json({ message: 'Savings record deleted successfully' });
  } catch (err) {
    console.error('[savingsController.delete]', err.message);
    res.status(500).json({ error: err.message });
  }
};
