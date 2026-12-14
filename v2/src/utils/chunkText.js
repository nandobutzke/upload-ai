const {
  MAX_TRANSCRIPT_CHARS,
  CHUNK_SIZE,
  CHUNK_OVERLAP,
  MAX_CHUNKS,
  ragLimitError,
} = require('../config/ragLimits');

const MIN_CUT = Math.floor(CHUNK_SIZE / 2);

// Throws an error with code 'RAG_LIMIT' when the text is over
// MAX_TRANSCRIPT_CHARS or would produce more than MAX_CHUNKS chunks.
const chunkText = (text) => {
  const normalized = String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) {
    return [];
  }

  if (normalized.length > MAX_TRANSCRIPT_CHARS) {
    throw ragLimitError(
      `A transcrição passa do limite de ${MAX_TRANSCRIPT_CHARS} caracteres.`,
    );
  }

  const chunks = [];
  let start = 0;

  while (start < normalized.length) {
    let end = Math.min(start + CHUNK_SIZE, normalized.length);

    if (end < normalized.length) {
      const space = normalized.lastIndexOf(' ', end);

      if (space > start + MIN_CUT) {
        end = space;
      }
    }

    const chunk = normalized.slice(start, end).trim();

    if (chunk) {
      chunks.push(chunk);
    }

    if (chunks.length > MAX_CHUNKS) {
      throw ragLimitError(
        `A transcrição geraria mais de ${MAX_CHUNKS} trechos.`,
      );
    }

    if (end >= normalized.length) {
      break;
    }

    let next = end - CHUNK_OVERLAP;

    if (normalized[next - 1] !== ' ') {
      const space = normalized.indexOf(' ', next);

      if (space !== -1 && space < end) {
        next = space + 1;
      }
    }

    start = Math.max(next, start + 1);
  }

  return chunks;
};

module.exports = { chunkText };
