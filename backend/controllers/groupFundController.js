const pool = require('../db');
const generateId = require('../utils/idGenerator');

// ── GET ALL ──────────────────────────────────────────────────────────────────
exports.getAll = async (req, res) => {
  try {
    const { start, end } = req.query;
    let query = `SELECT * FROM group_fund`;
    let params = [];

    if (start && end) {
      query += ` WHERE transaction_date BETWEEN ? AND ?`;
      params.push(start, end);
    } else if (start) {
      query += ` WHERE transaction_date >= ?`;
      params.push(start);
    } else if (end) {
      query += ` WHERE transaction_date <= ?`;
      params.push(end);
    }
    query += ` ORDER BY fund_id DESC`;

    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error('[groupFundController.getAll]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── GET BY ID ────────────────────────────────────────────────────────────────
exports.getById = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM group_fund WHERE fund_id = ?',
      [req.params.id]
    );
    if (rows.length === 0)
      return res.status(404).json({ error: 'Fund record not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('[groupFundController.getById]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── CREATE ────────────────────────────────────────────────────────────────────
exports.create = async (req, res) => {
  console.log('[groupFundController.create] body:', req.body);
  const { transaction_date, transaction_type, amount, description } = req.body;

  if (!transaction_date)
    return res.status(400).json({ error: 'Transaction date is required.' });
  if (!transaction_type || !['Credit', 'Debit'].includes(transaction_type))
    return res.status(400).json({ error: 'Transaction type must be Credit or Debit.' });
  if (!amount || isNaN(amount) || Number(amount) <= 0)
    return res.status(400).json({ error: 'A valid positive amount is required.' });

  try {
    const [lastRow] = await pool.query(
      'SELECT balance_after FROM group_fund ORDER BY fund_id DESC LIMIT 1'
    );
    const lastBalance = lastRow.length > 0 ? parseFloat(lastRow[0].balance_after) : 0;

    const balance_after =
      transaction_type === 'Credit'
        ? lastBalance + parseFloat(amount)
        : lastBalance - parseFloat(amount);

    const fund_id = await generateId('group_fund', 'fund_id', 'F');
    await pool.query(
      'INSERT INTO group_fund (fund_id, transaction_date, transaction_type, amount, description, balance_after) VALUES (?, ?, ?, ?, ?, ?)',
      [fund_id, transaction_date, transaction_type, amount, description || null, balance_after]
    );
    res.status(201).json({
      message: 'Fund transaction added successfully',
      fund_id,
      balance_after
    });
  } catch (err) {
    console.error('[groupFundController.create]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── UPDATE ────────────────────────────────────────────────────────────────────
exports.update = async (req, res) => {
  console.log('[groupFundController.update] params:', req.params, 'body:', req.body);
  const { transaction_date, transaction_type, amount, description, balance_after } = req.body;

  if (!transaction_date)
    return res.status(400).json({ error: 'Transaction date is required.' });
  if (!transaction_type || !['Credit', 'Debit'].includes(transaction_type))
    return res.status(400).json({ error: 'Transaction type must be Credit or Debit.' });
  if (!amount || isNaN(amount) || Number(amount) <= 0)
    return res.status(400).json({ error: 'A valid positive amount is required.' });

  try {
    const [result] = await pool.query(
      'UPDATE group_fund SET transaction_date=?, transaction_type=?, amount=?, description=?, balance_after=? WHERE fund_id=?',
      [transaction_date, transaction_type, amount, description || null, balance_after ?? null, req.params.id]
    );
    if (result.affectedRows === 0)
      return res.status(404).json({ error: 'Fund record not found' });
    res.json({ message: 'Fund transaction updated successfully' });
  } catch (err) {
    console.error('[groupFundController.update]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── DELETE ────────────────────────────────────────────────────────────────────
exports.remove = async (req, res) => {
  console.log('[groupFundController.delete] id:', req.params.id);
  try {
    const [result] = await pool.query(
      'DELETE FROM group_fund WHERE fund_id = ?',
      [req.params.id]
    );
    if (result.affectedRows === 0)
      return res.status(404).json({ error: 'Fund record not found' });
    res.json({ message: 'Fund transaction deleted successfully' });
  } catch (err) {
    console.error('[groupFundController.delete]', err.message);
    res.status(500).json({ error: err.message });
  }
};
