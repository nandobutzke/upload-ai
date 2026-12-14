const {
  BedrockRuntimeClient,
  InvokeModelCommand,
} = require('@aws-sdk/client-bedrock-runtime');
const {
  MAX_EMBED_CHARS,
  EMBEDDING_DIMENSIONS,
  EMBEDDING_MODEL_ID,
  ragLimitError,
} = require('../config/ragLimits');

const bedrock = new BedrockRuntimeClient({ maxAttempts: 1 });

// Throws an error with code 'RAG_LIMIT' before any request when the text
// is empty or longer than MAX_EMBED_CHARS.
const embed = async (text) => {
  const inputText = typeof text === 'string' ? text.trim() : '';

  if (!inputText) {
    throw ragLimitError('O texto para embedding está vazio.');
  }

  if (inputText.length > MAX_EMBED_CHARS) {
    throw ragLimitError(
      `O texto para embedding passa do limite de ${MAX_EMBED_CHARS} caracteres.`,
    );
  }

  const response = await bedrock.send(
    new InvokeModelCommand({
      modelId: process.env.EMBEDDING_MODEL_ID || EMBEDDING_MODEL_ID,
      contentType: 'application/json',
      accept: 'application/json',
      body: JSON.stringify({
        inputText,
        dimensions: EMBEDDING_DIMENSIONS,
        normalize: true,
      }),
    }),
  );

  const payload = JSON.parse(new TextDecoder().decode(response.body));
  const embedding = payload?.embedding;

  if (
    !Array.isArray(embedding) ||
    embedding.length !== EMBEDDING_DIMENSIONS ||
    !embedding.every((value) => Number.isFinite(value))
  ) {
    throw new Error('O modelo de embedding devolveu um vetor inválido.');
  }

  return embedding;
};

module.exports = { embed };
