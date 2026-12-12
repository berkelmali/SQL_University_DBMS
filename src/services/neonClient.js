import dbManager from './dbManager.js';

/**
 * Backwards-compatible SQL tagged template client.
 * Routes all existing controllers, migrations, and tests through the
 * active DatabaseManager engine (Embedded PostgreSQL, Standard pg, or Neon Serverless).
 */
async function sql(strings, ...values) {
  return dbManager.taggedSql(strings, ...values);
}

sql.query = async (queryText, params = []) => {
  const res = await dbManager.rawQuery(queryText, params, { source: 'raw' });
  return res.rows;
};

export default sql;
