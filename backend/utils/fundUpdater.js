const generateId = require('./idGenerator');

/**
 * Automates the insertion of a group_fund transaction correctly tracking `balance_after`.
 * @param {object} db - Database connection instance allowing transaction isolation.
 * @param {string} date - Transaction date stamp
 * @param {string} type - 'Credit' or 'Debit'
 * @param {number} amount - The amount to append/deduct
 * @param {string} desc - A descriptive label for the ledger
 */
async function syncGroupFund(db, date, type, amount, desc) {
  // Get latest balance
  const [lastRow] = await db.query('SELECT balance_after FROM group_fund ORDER BY fund_id DESC LIMIT 1');
  let lastBalance = lastRow.length > 0 ? parseFloat(lastRow[0].balance_after) : 0;

  const amt = parseFloat(amount || 0);
  const balance_after = type === 'Credit' ? (lastBalance + amt) : (lastBalance - amt);

  // Safely grab a new ID inside the same transaction
  const fund_id = await generateId('group_fund', 'fund_id', 'F', db);

  await db.query(
    'INSERT INTO group_fund (fund_id, transaction_date, transaction_type, amount, description, balance_after) VALUES (?, ?, ?, ?, ?, ?)',
    [fund_id, date, type, amt, desc, balance_after]
  );
  
  return { fund_id, balance_after };
}

module.exports = { syncGroupFund };
