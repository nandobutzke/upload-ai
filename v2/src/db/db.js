const { Pool } = require('pg');

const DEFAULT_DATABASE_URL =
  'postgresql://upload_ai:upload_ai@127.0.0.1:5480/upload_ai';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || DEFAULT_DATABASE_URL,
  max: 5,
});

pool.on('error', (error) => {
  console.error('Erro em conexão ociosa do Postgres:', error.message);
});

const query = (text, params) => pool.query(text, params);

const withTransaction = async (fn) => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
};

// Bind the result as $n::vector.
const toVectorLiteral = (numbers) => {
  if (
    !Array.isArray(numbers) ||
    numbers.length === 0 ||
    !numbers.every((value) => Number.isFinite(value))
  ) {
    throw new Error('Vetor inválido para o pgvector.');
  }

  return `[${numbers.join(',')}]`;
};

module.exports = { pool, query, withTransaction, toVectorLiteral };
