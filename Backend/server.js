const mongoose = require('mongoose')
const app = require('./src/app')
const connectDB = require('./src/config/db.config')
const { port } = require('./src/config/env.config')

async function startServer() {
  await connectDB()

  const server = app.listen(port, () => {
    console.log(`FixIt-UBS API listening on port ${port}.`)
  })

  function shutdown(signal) {
    server.close(async () => {
      try {
        await mongoose.disconnect()
        console.log(`Server closed after ${signal}.`)
      } catch (error) {
        console.error(`Database shutdown failed (${error.name}).`)
        process.exitCode = 1
      }
    })
  }

  process.once('SIGINT', () => shutdown('SIGINT'))
  process.once('SIGTERM', () => shutdown('SIGTERM'))
}

if (require.main === module && !process.env.VERCEL) {
  startServer().catch((error) => {
    const code = error.code ? ` (${error.code})` : ''
    console.error(
      `Backend startup failed: ${error.name}${code}. Check required environment settings and MongoDB availability.`,
    )
    process.exitCode = 1
  })
}

module.exports = app