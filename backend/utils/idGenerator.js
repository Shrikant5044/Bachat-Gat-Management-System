const pool = require('../db');

/**
 * Generates a string-based ID (e.g., M001, L001) for a table.
 * Does not rely on AUTO_INCREMENT.
 *
 * @param {string} table - The table name (e.g., 'member')
 * @param {string} idColumn - The primary key column name (e.g., 'member_id')
 * @param {string} prefix - The prefix character(s) (e.g., 'M')
 * @returns {Promise<string>} The newly generated ID
 */
async function generateId(table, idColumn, prefix, db = pool) {
  // Extract numerical part, order descending to get the max, limit 1
  const query = `
    SELECT ${idColumn} 
    FROM ${table} 
    WHERE ${idColumn} LIKE ?
    ORDER BY CAST(SUBSTRING(${idColumn}, ?) AS UNSIGNED) DESC 
    LIMIT 1
  `;
  
  const [rows] = await db.query(query, [`${prefix}%`, prefix.length + 1]);

  if (rows.length === 0 || !rows[0][idColumn]) {
    // If table is empty or no valid ID found, start with 001
    return `${prefix}001`;
  }

  const lastId = rows[0][idColumn];
  // Safe parsing by extracting everything past the prefix length
  const numericStr = lastId.substring(prefix.length);
  const nextNum = parseInt(numericStr, 10) + 1;

  // Make sure it pads back up to 3 digits (e.g., 001, 015, 104)
  return `${prefix}${nextNum.toString().padStart(3, '0')}`;
}

module.exports = generateId;
