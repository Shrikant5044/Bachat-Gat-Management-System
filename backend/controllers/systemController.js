const pool = require('../db');

exports.getSystemHealth = async (req, res) => {
  try {
    const [fundRes] = await pool.query('SELECT balance_after FROM group_fund ORDER BY transaction_date DESC LIMIT 1');
    const balance = fundRes.length > 0 ? Number(fundRes[0].balance_after) : 0;

    const [loansRes] = await pool.query("SELECT COUNT(*) AS active_loans FROM loan WHERE status = 'Active'");
    const activeLoans = Number(loansRes[0].active_loans);

    const [savingsRes] = await pool.query("SELECT COUNT(*) AS pending_savings FROM savings WHERE status = 'Pending'");
    const pendingSavings = Number(savingsRes[0].pending_savings);

    let status = 'Critical';
    if (balance > 0 && pendingSavings < 3 && activeLoans < 3) {
      status = 'Healthy';
    } else if (balance > 0 && pendingSavings < 5) {
      status = 'Moderate';
    }

    res.json({
      status,
      balance,
      activeLoans,
      pendingSavings
    });
  } catch (err) {
    console.error("System Health Error:", err);
    res.status(500).json({ error: err.message });
  }
};
