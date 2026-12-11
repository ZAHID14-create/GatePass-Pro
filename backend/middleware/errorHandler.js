function notFoundHandler(req, res) {
  res.status(404).json({ success: false, message: `Endpoint not found: ${req.originalUrl}` });
}

function errorHandler(err, req, res, next) {
  const isProduction = process.env.NODE_ENV === 'production';

  let statusCode = err.statusCode || 500;
  let clientMessage = err.message || 'Internal server error';

  // Normalize common Mongoose/MongoDB errors into safe client responses
  if (!err.statusCode) {
    if (err.name === 'CastError') {
      statusCode = 400;
      clientMessage = 'Invalid identifier or parameter format.';
    } else if (err.name === 'ValidationError') {
      statusCode = 400;
      const messages = Object.values(err.errors || {})
        .map((e) => e.message)
        .filter(Boolean);
      clientMessage = messages.length > 0 ? messages.join(' ') : 'Request validation failed.';
    } else if (err.code === 11000) {
      statusCode = 409;
      clientMessage = 'A record with the same unique identifier already exists.';
    }
  }

  if (statusCode >= 500) {
    console.error('[Server Error]', {
      method: req.method,
      path: req.originalUrl,
      message: err.message,
      stack: err.stack
    });
    if (isProduction) {
      clientMessage = 'An unexpected internal server error occurred. Please try again later.';
    }
  }

  const payload = {
    success: false,
    message: clientMessage
  };
  if (err.accessDenied) {
    payload.accessDenied = true;
  }
  res.status(statusCode).json(payload);
}

module.exports = { notFoundHandler, errorHandler };
