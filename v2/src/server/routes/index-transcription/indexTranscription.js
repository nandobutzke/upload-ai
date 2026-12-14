const { chunkText } = require('../utils/chunkText');
const { embed } = require('../utils/embed');
const { query, withTransaction, toVectorLiteral } = require('../db/db');
const { ragLimitError } = require('../config/ragLimits');

const MAX_SOURCE_ID_CHARS = 100;
const SOURCE_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

const normalizeSourceId = (sourceId) => {
  const value = typeof sourceId === 'string' ? sourceId.trim() : '';

  if (!value) {
    throw ragLimitError('O sourceId é obrigatório.');
  }

  if (value.length > MAX_SOURCE_ID_CHARS) {
    throw ragLimitError(
      `O sourceId passa do limite de ${MAX_SOURCE_ID_CHARS} caracteres.`,
    );
  }

  if (!SOURCE_ID_PATTERN.test(value)) {
    throw ragLimitError(
      'O sourceId só aceita letras, números, hífen e sublinhado.',
    );
  }

  return value;
};

// Input errors carry code 'RAG_LIMIT' and happen before any Bedrock call.
// Embeddings are computed before the transaction, so a failed embedding
// leaves the database untouched. The schema check runs first so a missing
// database fails before any Bedrock call.
const indexTranscription = async ({ sourceId, text } = {}) => {
  const id = normalizeSourceId(sourceId);
  const chunks = chunkText(text);

  if (chunks.length === 0) {
    throw ragLimitError('A transcrição está vazia.');
  }

  await query('SELECT 1 FROM documents LIMIT 0');
  await query('SELECT 1 FROM chunks LIMIT 0');

  const embeddings = [];

  for (const chunk of chunks) {
    embeddings.push(await embed(chunk));
  }

  await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO documents (source_id)
       VALUES ($1)
       ON CONFLICT (source_id) DO UPDATE SET updated_at = now()
       RETURNING id`,
      [id],
    );
    const documentId = rows[0].id;

    await client.query('DELETE FROM chunks WHERE document_id = $1', [
      documentId,
    ]);

    for (let position = 0; position < chunks.length; position += 1) {
      await client.query(
        `INSERT INTO chunks (document_id, position, content, embedding)
         VALUES ($1, $2, $3, $4::vector)`,
        [
          documentId,
          position,
          chunks[position],
          toVectorLiteral(embeddings[position]),
        ],
      );
    }
  });

  return { sourceId: id, chunks: chunks.length };
};

module.exports = { indexTranscription };
