const pool = require('../db');
const generateId = require('../utils/idGenerator');

// ── GET ALL ──────────────────────────────────────────────────────────────────
exports.getAll = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT a.*, m.name, mt.meeting_date
       FROM attendance a
       LEFT JOIN member  m  ON a.member_id  = m.member_id
       LEFT JOIN meeting mt ON a.meeting_id = mt.meeting_id
       ORDER BY a.attendance_id DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error('[attendanceController.getAll]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── GET BY ID ────────────────────────────────────────────────────────────────
exports.getById = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM attendance WHERE attendance_id = ?',
      [req.params.id]
    );
    if (rows.length === 0)
      return res.status(404).json({ error: 'Attendance record not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('[attendanceController.getById]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── CREATE ────────────────────────────────────────────────────────────────────
exports.create = async (req, res) => {
  console.log('[attendanceController.create] body:', req.body);
  const { meeting_id, member_id, present } = req.body;

  if (!meeting_id) return res.status(400).json({ error: 'Meeting is required.' });
  if (!member_id)  return res.status(400).json({ error: 'Member is required.'  });
  if (present !== 'Yes' && present !== 'No')
    return res.status(400).json({ error: 'Present must be "Yes" or "No".' });

  try {
    // Prevent duplicate attendance for same meeting + member
    const [existing] = await pool.query(
      'SELECT attendance_id FROM attendance WHERE meeting_id = ? AND member_id = ?',
      [meeting_id, member_id]
    );
    if (existing.length > 0)
      return res.status(409).json({ error: 'Attendance for this member in this meeting already exists.' });

    const attendance_id = await generateId('attendance', 'attendance_id', 'A');
    await pool.query(
      'INSERT INTO attendance (attendance_id, meeting_id, member_id, present) VALUES (?, ?, ?, ?)',
      [attendance_id, meeting_id, member_id, present]
    );
    res.status(201).json({ message: 'Attendance recorded successfully', attendance_id });
  } catch (err) {
    console.error('[attendanceController.create]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── UPDATE ────────────────────────────────────────────────────────────────────
exports.update = async (req, res) => {
  console.log('[attendanceController.update] params:', req.params, 'body:', req.body);
  const { meeting_id, member_id, present } = req.body;

  if (!meeting_id) return res.status(400).json({ error: 'Meeting is required.' });
  if (!member_id)  return res.status(400).json({ error: 'Member is required.'  });
  if (present !== 'Yes' && present !== 'No')
    return res.status(400).json({ error: 'Present must be "Yes" or "No".' });

  try {
    const [result] = await pool.query(
      'UPDATE attendance SET meeting_id=?, member_id=?, present=? WHERE attendance_id=?',
      [meeting_id, member_id, present, req.params.id]
    );
    if (result.affectedRows === 0)
      return res.status(404).json({ error: 'Attendance record not found' });
    res.json({ message: 'Attendance updated successfully' });
  } catch (err) {
    console.error('[attendanceController.update]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── DELETE ────────────────────────────────────────────────────────────────────
exports.remove = async (req, res) => {
  console.log('[attendanceController.delete] id:', req.params.id);
  try {
    const [result] = await pool.query(
      'DELETE FROM attendance WHERE attendance_id = ?',
      [req.params.id]
    );
    if (result.affectedRows === 0)
      return res.status(404).json({ error: 'Attendance record not found' });
    res.json({ message: 'Attendance deleted successfully' });
  } catch (err) {
    console.error('[attendanceController.delete]', err.message);
    res.status(500).json({ error: err.message });
  }
};
