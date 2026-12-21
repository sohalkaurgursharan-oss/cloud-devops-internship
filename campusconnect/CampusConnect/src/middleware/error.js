const logger = require('../utils/logger');

module.exports = function errorHandler(err, req, res, _next) {
  const status = err.status || 500;
  const message = err.message || 'Internal server error';
  if (status >= 500) logger.error(message, { requestId: req.requestId, stack: err.stack, path: req.path });
  else logger.warn(message, { requestId: req.requestId, path: req.path, status, details: err.details });
  res.status(status).json({ error: message, details: err.details || undefined, requestId: req.requestId });
};
