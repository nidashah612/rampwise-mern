// Same error shape as Assignment 2: { ok: false, error: { message, fields? } }
class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function sendError(res, status, message, fields) {
  const error = { message };
  if (fields && Object.keys(fields).length) error.fields = fields;
  return res.status(status).json({ ok: false, error });
}

module.exports = { HttpError, asyncHandler, sendError };
