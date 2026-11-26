const { body } = require('express-validator')

function validatePassword(field, minimumLength = 8) {
  return body(field)
    .isString()
    .withMessage('Password must be a string.')
    .bail()
    .isLength({ min: minimumLength })
    .withMessage(`Password must be at least ${minimumLength} characters long.`)
    .bail()
    .custom((value) => Buffer.byteLength(value, 'utf8') <= 72)
    .withMessage('Password must not exceed 72 UTF-8 bytes.')
}

module.exports = validatePassword
