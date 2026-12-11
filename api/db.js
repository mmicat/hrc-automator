const { Pool, types } = require('pg');
require('dotenv').config();

const requiredEnvironment = ['PGHOST', 'PGUSER', 'PGPASSWORD'];
const missingEnvironment = requiredEnvironment.filter((name) => !process.env[name]);

if (missingEnvironment.length > 0) {
  throw new Error(`Missing PostgreSQL environment variables: ${missingEnvironment.join(', ')}`);
}

const port = Number(process.env.PGPORT || 5432);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PGPORT must be a valid TCP port');
}

types.setTypeParser(1082, (value) => value);

const pool = new Pool({
  host: process.env.PGHOST,
  port,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  database: process.env.PGDATABASE || 'defaultdb',
  max: 10,
  ssl: process.env.PGSSL_CA
    ? { ca: process.env.PGSSL_CA, rejectUnauthorized: true }
    : { rejectUnauthorized: false }
});

function toPostgresPlaceholders(sql) {
  let position = 0;
  // Existing route queries use question marks only for bind parameters.
  return sql.replace(/\?/g, () => `$${++position}`);
}

function adaptResult(result) {
  // Preserve the result shape consumed by the existing API routes.
  if (result.command === 'SELECT') {
    return [result.rows, result.fields];
  }

  const metadata = { affectedRows: result.rowCount || 0 };
  if (result.command === 'INSERT' && result.rows.length > 0) {
    metadata.insertId = Object.values(result.rows[0])[0];
  }

  return [metadata, result.fields];
}

async function query(sql, values = []) {
  const result = await pool.query(toPostgresPlaceholders(sql), values);
  return adaptResult(result);
}

async function getConnection() {
  const client = await pool.connect();
  return {
    query: async (sql, values = []) => {
      const result = await client.query(toPostgresPlaceholders(sql), values);
      return adaptResult(result);
    },
    beginTransaction: () => client.query('BEGIN'),
    commit: () => client.query('COMMIT'),
    rollback: () => client.query('ROLLBACK'),
    release: () => client.release()
  };
}

module.exports = {
  query,
  getConnection,
  end: () => pool.end()
};
