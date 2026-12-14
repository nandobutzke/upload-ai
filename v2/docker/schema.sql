CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS documents (
  id bigserial PRIMARY KEY,
  source_id text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 1024 dimensões: Amazon Titan Text Embeddings v2 (amazon.titan-embed-text-v2:0).
CREATE TABLE IF NOT EXISTS chunks (
  id bigserial PRIMARY KEY,
  document_id bigint NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  position int NOT NULL,
  content text NOT NULL,
  embedding vector(1024) NOT NULL,
  UNIQUE (document_id, position)
);

CREATE INDEX IF NOT EXISTS chunks_document_id_idx ON chunks (document_id);
