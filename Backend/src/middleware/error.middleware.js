function notFound(req, res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`)
  error.statusCode = 404
  next(error)
}

function errorHandler(error, req, res, next) {
  const statusCode = error.statusCode || error.status || 500
  const message =
    statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error.'
      : error.message

  if (process.env.NODE_ENV === 'production') {
    console.error('Request failed.', {
      name: error.name,
      code: error.code,
      statusCode,
      method: req.method,
      path: req.path,
    })
  } else {
    console.error(error)
  }

  res.status(statusCode).json({
    success: false,
    message,
  })
}

module.exports = { errorHandler, notFound }
