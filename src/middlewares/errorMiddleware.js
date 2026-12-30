export function notFoundHandler(req, res) {
  res.status(404).json({
    ok: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  })
}

export function errorHandler(err, req, res, _next) {
  void _next
  const status = err.statusCode || 500
  res.status(status).json({
    ok: false,
    message: err.message || 'Internal Server Error',
  })
}
