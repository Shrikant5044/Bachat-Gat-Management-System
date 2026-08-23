const pool = require('../db');
const generateId = require('../utils/idGenerator');
const { syncGroupFund } = require('../utils/fundUpdater');

// ── GET ALL ──────────────────────────────────────────────────────────────────
exports.getAll = async (req, res) => {
  try {
    const { start, end } = req.query;
    let query = `SELECT r.*, m.name FROM repayment r
                 LEFT JOIN member m ON r.member_id = m.member_id`;
    let params = [];

    if (start && end) {
      query += ` WHERE r.date BETWEEN ? AND ?`;
      params.push(start, end);
    } else if (start) {
      query += ` WHERE r.date >= ?`;
      params.push(start);
    } else if (end) {
      query += ` WHERE r.date <= ?`;
      params.push(end);
    }
    query += ` ORDER BY r.repayment_id DESC`;

    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error('[repaymentController.getAll]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── GET BY ID ────────────────────────────────────────────────────────────────
exports.getById = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM repayment WHERE repayment_id = ?',
      [req.params.id]
    );
    if (rows.length === 0)
      return res.status(404).json({ error: 'Repayment not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('[repaymentController.getById]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── CREATE ────────────────────────────────────────────────────────────────────
exports.create = async (req, res) => {
  console.log('[repaymentController.create] body:', req.body);
  const { loan_id, member_id, amount, date } = req.body;

  if (!loan_id)   return res.status(400).json({ error: 'Loan ID is required.' });
  if (!member_id) return res.status(400).json({ error: 'Member is required.' });
  if (!amount || isNaN(amount) || Number(amount) <= 0)
    return res.status(400).json({ error: 'A valid positive amount is required.' });

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // Verify the loan exists and belongs to this member
    const [loanRows] = await connection.query(
      'SELECT loan_id, member_id, status FROM loan WHERE loan_id = ?',
      [loan_id]
    );
    if (loanRows.length === 0) {
      await connection.rollback();
      connection.release();
      return res.status(404).json({ error: 'Loan not found.' });
    }
    if (loanRows[0].status === 'Closed') {
      await connection.rollback();
      connection.release();
      return res.status(409).json({ error: 'Cannot add repayment — loan is already closed.' });
    }

    const repayment_id = await generateId('repayment', 'repayment_id', 'R', connection);
    await connection.query(
      'INSERT INTO repayment (repayment_id, loan_id, member_id, amount, date) VALUES (?, ?, ?, ?, ?)',
      [repayment_id, loan_id, member_id, amount, date || null]
    );

    // Sync Group Fund — Credit (repayment money comes back to fund)
    await syncGroupFund(
      connection, date || new Date().toISOString().split('T')[0],
      'Credit', amount, `Loan Repayment: Loan ${loan_id}`
    );

    await connection.commit();
    res.status(201).json({ message: 'Repayment added successfully', repayment_id });
  } catch (err) {
    await connection.rollback();
    console.error('[repaymentController.create]', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    connection.release();
  }
};

// ── UPDATE ────────────────────────────────────────────────────────────────────
exports.update = async (req, res) => {
  console.log('[repaymentController.update] params:', req.params, 'body:', req.body);
  const { loan_id, member_id, amount, date } = req.body;

  if (!loan_id)   return res.status(400).json({ error: 'Loan ID is required.' });
  if (!member_id) return res.status(400).json({ error: 'Member is required.' });
  if (!amount || isNaN(amount) || Number(amount) <= 0)
    return res.status(400).json({ error: 'A valid positive amount is required.' });

  try {
    const [result] = await pool.query(
      'UPDATE repayment SET loan_id=?, member_id=?, amount=?, date=? WHERE repayment_id=?',
      [loan_id, member_id, amount, date || null, req.params.id]
    );
    if (result.affectedRows === 0)
      return res.status(404).json({ error: 'Repayment not found' });
    res.json({ message: 'Repayment updated successfully' });
  } catch (err) {
    console.error('[repaymentController.update]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── DELETE ────────────────────────────────────────────────────────────────────
exports.remove = async (req, res) => {
  console.log('[repaymentController.delete] id:', req.params.id);
  try {
    const [result] = await pool.query(
      'DELETE FROM repayment WHERE repayment_id = ?',
      [req.params.id]
    );
    if (result.affectedRows === 0)
      return res.status(404).json({ error: 'Repayment not found' });
    res.json({ message: 'Repayment deleted successfully' });
  } catch (err) {
    console.error('[repaymentController.delete]', err.message);
    res.status(500).json({ error: err.message });
  }
};
