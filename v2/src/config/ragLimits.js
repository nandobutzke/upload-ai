const MAX_TRANSCRIPT_CHARS = 12000;
const CHUNK_SIZE = 800;
const CHUNK_OVERLAP = 100;
const MAX_CHUNKS = 20;
const MAX_QUESTION_CHARS = 500;
const MAX_EMBED_CHARS = 8000;
const EMBEDDING_DIMENSIONS = 1024;
const TOP_K = 3;
const MAX_DISTANCE = 0.85;
const ANSWER_MAX_TOKENS = 400;
const ABSTAIN_MESSAGE = 'Não encontrei trechos suficientes para responder.';
const EMBEDDING_MODEL_ID = 'amazon.titan-embed-text-v2:0';

const RAG_LIMIT_ERROR_CODE = 'RAG_LIMIT';

const ragLimitError = (message) => {
  const error = new Error(message);
  error.code = RAG_LIMIT_ERROR_CODE;
  return error;
};

module.exports = {
  MAX_TRANSCRIPT_CHARS,
  CHUNK_SIZE,
  CHUNK_OVERLAP,
  MAX_CHUNKS,
  MAX_QUESTION_CHARS,
  MAX_EMBED_CHARS,
  EMBEDDING_DIMENSIONS,
  TOP_K,
  MAX_DISTANCE,
  ANSWER_MAX_TOKENS,
  ABSTAIN_MESSAGE,
  EMBEDDING_MODEL_ID,
  RAG_LIMIT_ERROR_CODE,
  ragLimitError,
};
