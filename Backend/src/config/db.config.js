const mongoose = require('mongoose')
const { mongoUri } = require('./env.config')

let connectionPromise

async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose.connection
  if (mongoose.connection.readyState === 2 && connectionPromise) {
    return connectionPromise
  }

  connectionPromise = mongoose
    .connect(mongoUri, {
      maxPoolSize: 5,
      minPoolSize: 0,
      maxIdleTimeMS: 45000,
      serverSelectionTimeoutMS: 10000,
    })
    .then(() => mongoose.connection)
    .catch((error) => {
      connectionPromise = undefined
      throw error
    })

  return connectionPromise
}

module.exports = connectDB;