const pool = require('../db');
const generateId = require('../utils/idGenerator');

// ── GET ALL ──────────────────────────────────────────────────────────────────
exports.getAll = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM meeting ORDER BY meeting_id DESC');
    res.json(rows);
  } catch (err) {
    console.error('[meetingController.getAll]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── GET BY ID ────────────────────────────────────────────────────────────────
exports.getById = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM meeting WHERE meeting_id = ?',
      [req.params.id]
    );
    if (rows.length === 0)
      return res.status(404).json({ error: 'Meeting not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('[meetingController.getById]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── CREATE ────────────────────────────────────────────────────────────────────
exports.create = async (req, res) => {
  console.log('[meetingController.create] body:', req.body);
  const { meeting_date, location, agenda, total_savings } = req.body;

  if (!meeting_date)
    return res.status(400).json({ error: 'Meeting date is required.' });

  try {
    const meeting_id = await generateId('meeting', 'meeting_id', 'MT');
    await pool.query(
      'INSERT INTO meeting (meeting_id, meeting_date, location, agenda, total_savings) VALUES (?, ?, ?, ?, ?)',
      [meeting_id, meeting_date, location || null, agenda || null, total_savings || 0]
    );
    res.status(201).json({ message: 'Meeting added successfully', meeting_id });
  } catch (err) {
    console.error('[meetingController.create]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── UPDATE ────────────────────────────────────────────────────────────────────
exports.update = async (req, res) => {
  console.log('[meetingController.update] params:', req.params, 'body:', req.body);
  const { meeting_date, location, agenda, total_savings } = req.body;

  if (!meeting_date)
    return res.status(400).json({ error: 'Meeting date is required.' });

  try {
    const [result] = await pool.query(
      'UPDATE meeting SET meeting_date=?, location=?, agenda=?, total_savings=? WHERE meeting_id=?',
      [meeting_date, location || null, agenda || null, total_savings || 0, req.params.id]
    );
    if (result.affectedRows === 0)
      return res.status(404).json({ error: 'Meeting not found' });
    res.json({ message: 'Meeting updated successfully' });
  } catch (err) {
    console.error('[meetingController.update]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── DELETE (FK-safe: remove attendance records first) ────────────────────────
exports.remove = async (req, res) => {
  const meetingId = req.params.id;
  console.log('[meetingController.delete] meetingId:', meetingId);

  const connection = await pool.getConnection();
  try {
    // Check meeting exists
    const [meetingRows] = await connection.query(
      'SELECT meeting_id FROM meeting WHERE meeting_id = ?',
      [meetingId]
    );
    if (meetingRows.length === 0) {
      connection.release();
      return res.status(404).json({ error: 'Meeting not found' });
    }

    await connection.beginTransaction();
    // Remove attendance records linked to this meeting first
    await connection.query('DELETE FROM attendance WHERE meeting_id = ?', [meetingId]);
    await connection.query('DELETE FROM meeting WHERE meeting_id = ?', [meetingId]);
    await connection.commit();

    res.json({ message: 'Meeting and linked attendance records deleted successfully.' });
  } catch (err) {
    await connection.rollback();
    console.error('[meetingController.delete]', err.message);
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ error: 'Cannot delete meeting — attendance records still linked.' });
    }
    res.status(500).json({ error: err.message });
  } finally {
    connection.release();
  }
};
