const pool = require('../db');

exports.getDashboard = async (req, res) => {
  try {
    const [members] = await pool.query('SELECT COUNT(*) AS total_members FROM member');
    const [savings] = await pool.query('SELECT COALESCE(SUM(amount), 0) AS total_savings FROM savings');
    const [loans] = await pool.query("SELECT COUNT(*) AS active_loans FROM loan WHERE status = 'Active'");
    const [fund] = await pool.query('SELECT balance_after FROM group_fund ORDER BY fund_id DESC LIMIT 1');

    res.json({
      total_members: members[0].total_members,
      total_savings: savings[0].total_savings,
      active_loans: loans[0].active_loans,
      fund_balance: fund.length > 0 ? fund[0].balance_after : 0
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
