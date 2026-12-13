const cookieParser = require('cookie-parser')
const cors = require('cors')
const express = require('express')
const helmet = require('helmet')
const mongoose = require('mongoose')
const { clientOrigins, nodeEnv } = require('./config/env.config')
const { errorHandler, notFound } = require('./middleware/error.middleware')
const connectDB = require('./config/db.config')
const authRoutes = require('./routes/auth.routes')
const adminRoutes = require('./routes/admin.routes')
const complaintRoutes = require('./routes/complaint.routes')
const notificationRoutes = require('./routes/notification.routes')
const staffRoutes = require('./routes/staff.routes')
const supervisorRoutes = require('./routes/supervisor.routes')

const app = express()

app.disable('x-powered-by')
app.use(helmet())
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || clientOrigins.includes(origin)) {
        return callback(null, true)
      }

      return callback(new Error('Not allowed by CORS'))
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
)
if (process.env.VERCEL) {
  app.use(async (req, res, next) => {
    try {
      await connectDB()
      next()
    } catch (error) {
      error.statusCode = 503
      next(error)
    }
  })
}
app.use(express.json({ limit: '20kb' }))
app.use(cookieParser())
app.use('/api/auth', authRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/complaints', complaintRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/staff', staffRoutes)
app.use('/api/supervisor', supervisorRoutes)

app.get('/api/health', (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1
  const status = databaseConnected ? 'ok' : 'degraded'

  res.status(databaseConnected ? 200 : 503).json({
    status,
    environment: nodeEnv,
    database: databaseConnected ? 'connected' : 'disconnected',
  })
})

app.use(notFound)
app.use(errorHandler)

module.exports = app;