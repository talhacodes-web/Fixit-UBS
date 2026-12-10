const dotenv = require('dotenv')
const path = require('node:path')

dotenv.config({
  path: path.resolve(__dirname, '../../.env'),
})

const nodeEnv = process.env.NODE_ENV || 'development'
const port = Number(process.env.PORT || 3000)
const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI
const jwtSecret = process.env.JWT_SECRET || process.env.jwt_secret

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.')
}

if (!mongoUri) {
  throw new Error('MONGODB_URI is required to connect to MongoDB.')
}

if (!jwtSecret) {
  throw new Error('JWT_SECRET is required.')
}

if (Buffer.byteLength(jwtSecret, 'utf8') < 32) {
  throw new Error('JWT_SECRET must be at least 32 bytes long.')
}

if (!process.env.MONGODB_URI && process.env.MONGO_URI) {
  console.warn('MONGO_URI is deprecated; use MONGODB_URI instead.')
}

if (!process.env.JWT_SECRET && process.env.jwt_secret) {
  console.warn('jwt_secret is deprecated; use JWT_SECRET instead.')
}

const defaultClientOrigins =
  nodeEnv === 'production'
    ? ''
    : 'http://localhost:5173,http://127.0.0.1:5173'
const clientOrigins = (process.env.CLIENT_URL || defaultClientOrigins)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)
  .map((origin) => {
    try {
      return new URL(origin).origin
    } catch {
      throw new Error('CLIENT_URL must contain valid comma-separated URLs.')
    }
  })

if (!clientOrigins.length) {
  throw new Error('CLIENT_URL is required in production.')
}

module.exports = Object.freeze({
  clientOrigins,
  jwtSecret,
  mongoUri,
  nodeEnv,
  port,
})
