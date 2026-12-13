
const mongoose = require('mongoose')
const { mongoUri } = require('./env.config')

let connectionPromise

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(mongoUri, { serverSelectionTimeoutMS: 10000 })
      .then(() => {
        console.log('MongoDB connected successfully.')
        return mongoose.connection
      })
      .catch((error) => {
        connectionPromise = undefined
        throw error
      })
  }

  return connectionPromise
}

module.exports = connectDB
