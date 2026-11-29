const dns = require("dns");

dns.setServers(["8.8.8.8", "8.8.4.4"]);
const mongoose = require('mongoose')
const { mongoUri } = require('./env.config')

async function connectDB() {
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 })
  console.log('MongoDB connected successfully.')
  return mongoose.connection
}

module.exports = connectDB;