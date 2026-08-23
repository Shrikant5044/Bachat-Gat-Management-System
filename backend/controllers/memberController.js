const pool = require('../db');
const generateId = require('../utils/idGenerator');

// ── GET ALL ──────────────────────────────────────────────────────────────────
exports.getAll = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM member ORDER BY member_id DESC');
    res.json(rows);
  } catch (err) {
    console.error('[memberController.getAll]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── GET BY ID ────────────────────────────────────────────────────────────────
exports.getById = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM member WHERE member_id = ?',
      [req.params.id]
    );
    if (rows.length === 0)
      return res.status(404).json({ error: 'Member not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('[memberController.getById]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── GET PROFILE ───────────────────────────────────────────────────────────────
exports.getProfile = async (req, res) => {
  try {
    const memberId = req.params.id;
    const query = `
      SELECT m.*,
        (SELECT COALESCE(SUM(amount), 0) FROM savings WHERE member_id = m.member_id) AS total_savings,
        (SELECT COALESCE(SUM(amount), 0) FROM loan WHERE member_id = m.member_id) AS total_loans,
        (SELECT COALESCE(SUM(amount), 0) FROM repayment WHERE member_id = m.member_id) AS total_repayments,
        (SELECT COUNT(*) FROM attendance WHERE member_id = m.member_id) AS total_meetings_attended,
        (SELECT COUNT(*) FROM attendance WHERE member_id = m.member_id AND present = 'Yes') AS total_present
      FROM member m
      WHERE m.member_id = ?
    `;
    const [rows] = await pool.query(query, [memberId]);

    if (rows.length === 0)
      return res.status(404).json({ error: 'Member not found' });

    const profile = rows[0];
    profile.remaining_loan = Math.max(
      0,
      parseFloat(profile.total_loans) - parseFloat(profile.total_repayments)
    );
    profile.attendance_percentage =
      profile.total_meetings_attended > 0
        ? (profile.total_present / profile.total_meetings_attended) * 100
        : 0;

    const [savingsHistory] = await pool.query(
      'SELECT * FROM savings WHERE member_id = ? ORDER BY savings_id DESC',
      [memberId]
    );
    const [repayHistory] = await pool.query(
      'SELECT * FROM repayment WHERE member_id = ? ORDER BY repayment_id DESC',
      [memberId]
    );

    profile.savings = savingsHistory;
    profile.repayments = repayHistory;

    res.json(profile);
  } catch (err) {
    console.error('[memberController.getProfile]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── CREATE ────────────────────────────────────────────────────────────────────
exports.create = async (req, res) => {
  console.log('[memberController.create] body:', req.body);
  const { name, phone, address, join_date, aadhaar_no } = req.body;

  if (!name || name.trim() === '') {
    return res.status(400).json({ error: 'Member name is required.' });
  }

  try {
    const member_id = await generateId('member', 'member_id', 'M');
    await pool.query(
      'INSERT INTO member (member_id, name, phone, address, join_date, aadhaar_no) VALUES (?, ?, ?, ?, ?, ?)',
      [member_id, name.trim(), phone || null, address || null, join_date || null, aadhaar_no || null]
    );
    res.status(201).json({ message: 'Member added successfully', member_id });
  } catch (err) {
    console.error('[memberController.create]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── UPDATE ────────────────────────────────────────────────────────────────────
exports.update = async (req, res) => {
  console.log('[memberController.update] params:', req.params, 'body:', req.body);
  const { name, phone, address, join_date, aadhaar_no } = req.body;

  if (!name || name.trim() === '') {
    return res.status(400).json({ error: 'Member name is required.' });
  }

  try {
    const [result] = await pool.query(
      'UPDATE member SET name=?, phone=?, address=?, join_date=?, aadhaar_no=? WHERE member_id=?',
      [name.trim(), phone || null, address || null, join_date || null, aadhaar_no || null, req.params.id]
    );
    if (result.affectedRows === 0)
      return res.status(404).json({ error: 'Member not found' });
    res.json({ message: 'Member updated successfully' });
  } catch (err) {
    console.error('[memberController.update]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── DELETE (with FK-safe business logic + transaction) ────────────────────────
exports.remove = async (req, res) => {
  const memberId = req.params.id;
  console.log('[memberController.delete] memberId:', memberId);

  const connection = await pool.getConnection();
  try {
    // 1. Check for ACTIVE loans — block deletion if any exist
    const [activeLoans] = await connection.query(
      "SELECT loan_id FROM loan WHERE member_id = ? AND status = 'Active'",
      [memberId]
    );
    if (activeLoans.length > 0) {
      connection.release();
      return res.status(409).json({
        error: `Cannot delete member. They have ${activeLoans.length} active loan(s). Close all loans before deleting.`
      });
    }

    // 2. Check member exists at all
    const [memberRows] = await connection.query(
      'SELECT member_id FROM member WHERE member_id = ?',
      [memberId]
    );
    if (memberRows.length === 0) {
      connection.release();
      return res.status(404).json({ error: 'Member not found' });
    }

    // 3. Delete dependent records in correct FK order inside a transaction
    await connection.beginTransaction();

    await connection.query('DELETE FROM attendance WHERE member_id = ?', [memberId]);
    await connection.query('DELETE FROM repayment WHERE member_id = ?',  [memberId]);
    await connection.query('DELETE FROM loan      WHERE member_id = ?',  [memberId]);
    await connection.query('DELETE FROM savings   WHERE member_id = ?',  [memberId]);
    await connection.query('DELETE FROM member    WHERE member_id = ?',  [memberId]);

    await connection.commit();
    res.json({ message: 'Member and all related records deleted successfully.' });

  } catch (err) {
    await connection.rollback();
    console.error('[memberController.delete]', err.message);
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({
        error: 'Cannot delete member — linked records still exist. Check loans and repayments.'
      });
    }
    res.status(500).json({ error: err.message });
  } finally {
    connection.release();
  }
};
