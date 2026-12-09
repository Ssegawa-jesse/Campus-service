const config = require('../config');

function notFound(req, res) {
  res.status(404).json({ error: `Not found: ${req.method} ${req.path}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
  // Postgres constraint errors -> readable messages
  if (err.code === '23505') return res.status(409).json({ error: 'That value is already in use', detail: err.detail });
  if (err.code === '23503') return res.status(409).json({ error: 'This record is linked to other records', detail: err.detail });
  if (err.code === '23514' || err.code === '22P02') return res.status(400).json({ error: 'Invalid value', detail: err.detail });
  const status = err.status || 500;
  if (status >= 500) console.error('[error]', req.method, req.path, err);
  res.status(status).json({
    error: status >= 500 && config.env === 'production' ? 'Something went wrong' : err.message,
    ...(err.details ? { details: err.details } : {}),
  });
}

module.exports = { notFound, errorHandler };
