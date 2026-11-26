const mongoose = require('mongoose')
const { mongoUri } = require('./env.config')

async function connectDB() {
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 })
  return mongoose.connection
}

module.exports = connectDB;