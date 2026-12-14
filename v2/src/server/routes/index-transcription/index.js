const { indexTranscription } = require('../../indexTranscription');
const { httpError, isPlainObject, sendJson } = require('../../httpReply');

const path = '/indexes';

const handle = async (req, res, body, cors) => {
  if (
    !isPlainObject(body) ||
    typeof body.sourceId !== 'string' ||
    typeof body.text !== 'string'
  ) {
    throw httpError(400, 'Envie sourceId e text como texto.');
  }

  const result = await indexTranscription({
    sourceId: body.sourceId,
    text: body.text,
  });
  sendJson(res, 200, result, cors);
};

module.exports = { path, handle };
