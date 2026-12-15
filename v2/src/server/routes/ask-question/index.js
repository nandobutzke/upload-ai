const { ask } = require('./ask');
const { httpError, isPlainObject } = require('../../httpReply');
const { writeTextStream } = require('./textStream');

const path = '/questions';

const handle = async (req, res, body, cors) => {
  if (!isPlainObject(body) || typeof body.question !== 'string') {
    throw httpError(400, 'Envie question como texto.');
  }

  const controller = new AbortController();
  const answers = ask({ question: body.question, signal: controller.signal });

  const stop = () => {
    controller.abort();
    answers.return(undefined).catch(() => {});
  };

  res.once('close', stop);

  try {
    await writeTextStream(req, res, answers, cors);
  } catch (error) {
    if (controller.signal.aborted) {
      return;
    }

    if (!res.headersSent) {
      throw error;
    }

    console.error('Falha em /questions:', error.name, error.code || '');
  } finally {
    res.removeListener('close', stop);
  }
};

module.exports = { path, handle };
