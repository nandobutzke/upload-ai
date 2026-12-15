const httpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const isPlainObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const sendJson = (res, statusCode, body, headers = {}) => {
  if (res.headersSent) {
    return;
  }

  res.writeHead(statusCode, {
    ...headers,
    'Content-Type': 'application/json; charset=utf-8',
  });
  res.end(JSON.stringify(body));
};

module.exports = { httpError, isPlainObject, sendJson };
