const { HttpError, sendError } = require('../lib/http');

// eslint-disable-next-line no-unused-vars
module.exports = function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) return sendError(res, err.status, err.message, err.fields);
  if (err.type === 'entity.parse.failed') return sendError(res, 400, 'The request body is not valid JSON.');
  if (err.type === 'entity.too.large') return sendError(res, 413, 'The request body is too large.');
  if (err.name === 'ValidationError') {
    const fields = Object.fromEntries(Object.entries(err.errors).map(([k, e]) => [k, e.message]));
    return sendError(res, 422, 'Please fix the highlighted fields.', fields);
  }
  if (err.name === 'CastError') return sendError(res, 400, 'Invalid id or value.');
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'value';
    return sendError(res, 409, 'That already exists.', { [field]: 'This value is already in use.' });
  }
  console.error(err); // full detail stays in the server log
  return sendError(res, 500, 'Something went wrong on the server.');
};
