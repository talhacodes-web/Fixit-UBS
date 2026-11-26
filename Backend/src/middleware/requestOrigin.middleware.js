const { clientOrigins } = require('../config/env.config')

function verifyRequestOrigin(req, res, next) {
  const origin = req.get('origin')

  if (origin && !clientOrigins.includes(origin)) {
    res.status(403).json({
      success: false,
      message: 'Requests from this origin are not allowed.',
    })
    return
  }

  next()
}

module.exports = verifyRequestOrigin
