const openTextStream = (req, res, cors) => {
  req.socket?.setNoDelay(true);
  res.writeHead(200, {
    ...cors,
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
  });
};

// Writes each chunk. end() lives only in this finally, after the first byte.
const writeTextStream = async (req, res, chunks, cors) => {
  let opened = false;

  try {
    for await (const chunk of chunks) {
      if (res.writableEnded || res.destroyed) {
        break;
      }

      if (!opened) {
        openTextStream(req, res, cors);
        opened = true;
      }

      if (!chunk) {
        continue;
      }

      if (!res.write(chunk)) {
        await new Promise((resolve) => {
          res.once('drain', resolve);
          res.once('close', resolve);
        });
      }
    }
  } finally {
    if (opened && !res.writableEnded) {
      try {
        res.end();
      } catch (error) {
        console.error('Falha ao encerrar /questions:', error.name, error.code || '');
      }
    }
  }
};

module.exports = { openTextStream, writeTextStream };
