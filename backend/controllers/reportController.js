const pool = require('../db');

exports.getMemberSavings = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT m.member_id, m.name, SUM(s.amount) as total_savings
       FROM member m
       JOIN savings s ON m.member_id = s.member_id
       GROUP BY m.member_id, m.name`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getLoanRemaining = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT l.loan_id, m.name, l.amount as total_loan, 
              COALESCE(SUM(r.amount), 0) as total_repaid, 
              (l.amount - COALESCE(SUM(r.amount), 0)) as remaining_amount
       FROM loan l
       LEFT JOIN repayment r ON l.loan_id = r.loan_id
       LEFT JOIN member m ON l.member_id = m.member_id
       GROUP BY l.loan_id, m.name, l.amount`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getAttendancePercentage = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT m.member_id, m.name, 
              COUNT(a.attendance_id) as total_meetings, 
              SUM(CASE WHEN a.present = 'Yes' THEN 1 ELSE 0 END) as attended, 
              (SUM(CASE WHEN a.present = 'Yes' THEN 1 ELSE 0 END) / COUNT(a.attendance_id)) * 100 as attendance_percentage
       FROM member m
       JOIN attendance a ON m.member_id = a.member_id
       GROUP BY m.member_id, m.name`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getMonthlySavings = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT month, SUM(amount) as total_savings
       FROM savings
       GROUP BY month`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getTopBorrowers = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT m.member_id, m.name, SUM(l.amount) as total_borrowed
       FROM member m
       JOIN loan l ON m.member_id = l.member_id
       GROUP BY m.member_id, m.name
       ORDER BY total_borrowed DESC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
