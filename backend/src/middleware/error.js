'use strict';

/** Central API error type + Express error plumbing. */

class ApiError extends Error {
  constructor(statusCode, message, code = 'ERROR', details = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.expose = true;
  }
}

/** Wrap an async route handler so rejections reach the error middleware. */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function notFoundHandler(req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${req.originalUrl}` } });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.statusCode || (err.status && err.status >= 400 ? err.status : null) || 500;
  if (status >= 500) {
    console.error(`[error] ${req.method} ${req.originalUrl} ->`, err);
  }
  const payload = {
    error: {
      code: err.code || 'INTERNAL',
      message: err.expose || status < 500 ? err.message : 'Something went wrong on our side. Please try again.',
    },
  };
  if (err.details) payload.error.details = err.details;
  res.status(status).json(payload);
}

module.exports = { ApiError, asyncHandler, notFoundHandler, errorHandler };
