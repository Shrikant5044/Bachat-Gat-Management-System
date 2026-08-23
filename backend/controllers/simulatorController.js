const pool = require('../db');

exports.simulateLoan = async (req, res) => {
  try {
    console.log("Simulator API hit");
    const { amount, rate, months } = req.body;
    
    if (!amount || !rate || !months) {
      return res.status(400).json({ error: "Please provide amount, rate, and months" });
    }

    const P = Number(amount);
    const R_annual = Number(rate);
    const N = Number(months);

    // Convert annual interest rate to a monthly rate
    const R = R_annual / 100 / 12;

    let emi = 0;
    if (R === 0) {
      emi = P / N;
    } else {
      // EMI = [P × R × (1+R)^N] / [(1+R)^N – 1]
      const mathPow = Math.pow(1 + R, N);
      emi = (P * R * mathPow) / (mathPow - 1);
    }
    
    const total = emi * N;
    const interest = total - P;

    const [fundRes] = await pool.query('SELECT balance_after FROM group_fund ORDER BY transaction_date DESC LIMIT 1');
    const fundBalance = fundRes.length > 0 ? Number(fundRes[0].balance_after) : 0;

    let impact = "Safe";
    if (fundBalance < P) {
      impact = "Not enough funds";
    }

    res.json({
      emi: emi.toFixed(2),
      total: total.toFixed(2),
      interest: interest.toFixed(2),
      impact
    });
  } catch (err) {
    console.log("Simulator Error:", err);
    res.status(500).json({ error: err.message });
  }
};
