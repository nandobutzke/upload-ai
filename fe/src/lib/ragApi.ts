import axios, { isAxiosError } from 'axios';

const RAG_API_URL = import.meta.env.VITE_RAG_API_URL ?? 'http://127.0.0.1:3334';

export const ragApi = axios.create({
  baseURL: RAG_API_URL,
});

export class RagHttpError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RagHttpError';
  }
}

type IndexResponse = {
  sourceId: string;
  chunks: number;
};

export async function indexTranscription({ sourceId, text }: { sourceId: string; text: string }) {
  const { data } = await ragApi.post<IndexResponse>('/indexes', { sourceId, text });
  return data;
}

async function errorMessage(response: Response) {
  try {
    const data = (await response.json()) as { message?: unknown };

    if (typeof data.message === 'string' && data.message.trim()) {
      return data.message.trim();
    }
  } catch {
    return '';
  }

  return '';
}

export async function askQuestion(
  question: string,
  onChunk: (chunk: string) => void,
  signal?: AbortSignal,
) {
  const response = await fetch(`${RAG_API_URL}/questions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/plain',
    },
    body: JSON.stringify({ question }),
    signal,
  });

  if (!response.ok) {
    const message = await errorMessage(response);
    throw new RagHttpError(message || 'Não foi possível falar com o servidor RAG local.');
  }

  if (!response.body) {
    throw new RagHttpError('Não foi possível falar com o servidor RAG local.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      const text = decoder.decode(value, { stream: true });

      if (text) {
        onChunk(text);
      }
    }

    const tail = decoder.decode();

    if (tail) {
      onChunk(tail);
    }
  } finally {
    reader.releaseLock();
  }
}

export function ragErrorMessage(error: unknown, fallback = 'Não foi possível falar com o servidor RAG local.') {
  if (error instanceof RagHttpError && error.message.trim()) {
    return error.message;
  }

  if (isAxiosError(error)) {
    const message = (error.response?.data as { message?: unknown } | undefined)?.message;

    if (typeof message === 'string' && message.trim()) {
      return message;
    }
  }

  return fallback;
}
