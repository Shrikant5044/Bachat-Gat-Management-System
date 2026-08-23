const pool = require('../db');
const generateId = require('../utils/idGenerator');
const { syncGroupFund } = require('../utils/fundUpdater');

// ── GET ALL ──────────────────────────────────────────────────────────────────
exports.getAll = async (req, res) => {
  try {
    const { start, end } = req.query;
    let query = `SELECT l.*, m.name FROM loan l
                 LEFT JOIN member m ON l.member_id = m.member_id`;
    let params = [];

    if (start && end) {
      query += ` WHERE l.date BETWEEN ? AND ?`;
      params.push(start, end);
    } else if (start) {
      query += ` WHERE l.date >= ?`;
      params.push(start);
    } else if (end) {
      query += ` WHERE l.date <= ?`;
      params.push(end);
    }
    query += ` ORDER BY l.loan_id DESC`;

    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error('[loanController.getAll]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── GET BY ID ────────────────────────────────────────────────────────────────
exports.getById = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM loan WHERE loan_id = ?',
      [req.params.id]
    );
    if (rows.length === 0)
      return res.status(404).json({ error: 'Loan not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('[loanController.getById]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── CREATE ────────────────────────────────────────────────────────────────────
exports.create = async (req, res) => {
  console.log('[loanController.create] body:', req.body);
  const { member_id, amount, date, purpose, interest, status } = req.body;

  if (!member_id) return res.status(400).json({ error: 'Member is required.' });
  if (!amount || isNaN(amount) || Number(amount) <= 0)
    return res.status(400).json({ error: 'A valid positive amount is required.' });

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const loan_id = await generateId('loan', 'loan_id', 'L', connection);
    await connection.query(
      'INSERT INTO loan (loan_id, member_id, amount, date, purpose, interest, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [loan_id, member_id, amount, date || null, purpose || null, interest || null, status || 'Active']
    );

    // Sync Group Fund — Debit (money going out)
    await syncGroupFund(
      connection, date || new Date().toISOString().split('T')[0],
      'Debit', amount, `Loan Dispensed: Member ${member_id} - ${purpose || 'General'}`
    );

    await connection.commit();
    res.status(201).json({ message: 'Loan added successfully', loan_id });
  } catch (err) {
    await connection.rollback();
    console.error('[loanController.create]', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    connection.release();
  }
};

// ── UPDATE ────────────────────────────────────────────────────────────────────
exports.update = async (req, res) => {
  console.log('[loanController.update] params:', req.params, 'body:', req.body);
  const { member_id, amount, date, purpose, interest, status } = req.body;

  if (!member_id) return res.status(400).json({ error: 'Member is required.' });
  if (!amount || isNaN(amount) || Number(amount) <= 0)
    return res.status(400).json({ error: 'A valid positive amount is required.' });

  try {
    const [result] = await pool.query(
      'UPDATE loan SET member_id=?, amount=?, date=?, purpose=?, interest=?, status=? WHERE loan_id=?',
      [member_id, amount, date || null, purpose || null, interest || null, status || 'Active', req.params.id]
    );
    if (result.affectedRows === 0)
      return res.status(404).json({ error: 'Loan not found' });
    res.json({ message: 'Loan updated successfully' });
  } catch (err) {
    console.error('[loanController.update]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── DELETE (FK-safe: check repayments first) ──────────────────────────────────
exports.remove = async (req, res) => {
  const loanId = req.params.id;
  console.log('[loanController.delete] loanId:', loanId);

  const connection = await pool.getConnection();
  try {
    // Check loan exists
    const [loanRows] = await connection.query(
      'SELECT loan_id, status FROM loan WHERE loan_id = ?', [loanId]
    );
    if (loanRows.length === 0) {
      connection.release();
      return res.status(404).json({ error: 'Loan not found' });
    }

    // Block delete of Active loans
    if (loanRows[0].status === 'Active') {
      connection.release();
      return res.status(409).json({
        error: 'Cannot delete an Active loan. Close the loan first, then delete.'
      });
    }

    await connection.beginTransaction();
    // Remove repayments linked to this loan first
    await connection.query('DELETE FROM repayment WHERE loan_id = ?', [loanId]);
    await connection.query('DELETE FROM loan WHERE loan_id = ?', [loanId]);
    await connection.commit();

    res.json({ message: 'Loan and associated repayments deleted successfully.' });
  } catch (err) {
    await connection.rollback();
    console.error('[loanController.delete]', err.message);
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ error: 'Cannot delete loan — repayments still linked.' });
    }
    res.status(500).json({ error: err.message });
  } finally {
    connection.release();
  }
};
