const http = require('node:http');
const { pool } = require('../db/db');
const { RAG_LIMIT_ERROR_CODE } = require('../config/ragLimits');
const { httpError, sendJson } = require('./httpReply');
const indexTranscriptionRoute = require('./routes/index-transcription');
const askQuestionRoute = require('./routes/ask-question');

const HOST = '127.0.0.1';
const PORT = Number(process.env.RAG_PORT) || 3334;
const MAX_BODY_BYTES = 64 * 1024;
const ALLOWED_ORIGIN_PATTERN = /^http:\/\/(localhost|127\.0\.0\.1):\d{1,5}$/;
const ALLOWED_HOSTS = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);

const routes = Object.fromEntries(
  [indexTranscriptionRoute, askQuestionRoute].map((route) => [route.path, route.handle]),
);

const corsHeaders = (origin) => {
  const headers = { Vary: 'Origin' };

  if (typeof origin === 'string' && ALLOWED_ORIGIN_PATTERN.test(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }

  return headers;
};

const rejectUnsafeRequest = (req) => {
  if (!ALLOWED_HOSTS.has(req.headers.host)) {
    return httpError(403, 'Host não permitido.');
  }

  const { origin } = req.headers;

  if (origin !== undefined && !ALLOWED_ORIGIN_PATTERN.test(origin)) {
    return httpError(403, 'Origem não permitida.');
  }

  const mediaType = (req.headers['content-type'] || '')
    .split(';')[0]
    .trim()
    .toLowerCase();

  if (mediaType !== 'application/json') {
    return httpError(415, 'Envie Content-Type: application/json.');
  }

  return null;
};

const readJsonBody = (req) =>
  new Promise((resolve, reject) => {
    if (Number(req.headers['content-length']) > MAX_BODY_BYTES) {
      reject(httpError(413, 'O corpo da requisição passa de 64 KB.'));
      return;
    }

    const parts = [];
    let size = 0;
    let settled = false;

    const fail = (error) => {
      if (settled) {
        return;
      }

      settled = true;
      req.removeListener('data', onData);
      req.pause();
      reject(error);
    };

    const onData = (chunk) => {
      size += chunk.length;

      if (size > MAX_BODY_BYTES) {
        fail(httpError(413, 'O corpo da requisição passa de 64 KB.'));
        return;
      }

      parts.push(chunk);
    };

    req.on('data', onData);
    req.on('error', fail);
    req.on('end', () => {
      if (settled) {
        return;
      }

      settled = true;

      try {
        resolve(JSON.parse(Buffer.concat(parts).toString('utf8')));
      } catch {
        reject(httpError(400, 'JSON inválido.'));
      }
    });
  });

const handleRequest = async (req, res) => {
  const cors = corsHeaders(req.headers.origin);
  const path = (req.url || '').split('?')[0];
  const route = Object.hasOwn(routes, path) ? routes[path] : null;

  if (!route) {
    sendJson(res, 404, { message: 'Rota não encontrada.' }, cors);
    return;
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      ...cors,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(
      res,
      405,
      { message: 'Método não permitido.' },
      { ...cors, Allow: 'POST, OPTIONS' },
    );
    return;
  }

  const unsafe = rejectUnsafeRequest(req);

  if (unsafe) {
    sendJson(res, unsafe.statusCode, { message: unsafe.message }, cors);
    return;
  }

  try {
    const body = await readJsonBody(req);
    await route(req, res, body, cors);
  } catch (error) {
    if (error.statusCode === 413) {
      sendJson(res, 413, { message: error.message }, {
        ...cors,
        Connection: 'close',
      });
      return;
    }

    if (error.statusCode) {
      sendJson(res, error.statusCode, { message: error.message }, cors);
      return;
    }

    if (error.code === RAG_LIMIT_ERROR_CODE) {
      sendJson(res, 400, { message: error.message }, cors);
      return;
    }

    console.error(`Falha em ${path}:`, error.name, error.code || '');
    sendJson(
      res,
      500,
      { message: 'Erro interno ao processar a requisição.' },
      cors,
    );
  }
};

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch((error) => {
    console.error('Falha inesperada:', error.name, error.code || '');
    sendJson(res, 500, { message: 'Erro interno ao processar a requisição.' });
  });
});

server.on('error', (error) => {
  console.error('Não foi possível iniciar o servidor RAG:', error.code || error.name);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`Servidor RAG em http://${HOST}:${PORT}`);
});

const shutdown = () => {
  server.close(() => {
    pool.end().finally(() => process.exit(0));
  });
};

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
