require('dotenv').config()
const mongoose = require('mongoose')
const connectDB = require('../src/config/db.config')

async function migrateSupervisorIndex() {
  await connectDB()
  const collection = mongoose.connection.collection('users')
  const indexes = await collection.indexes()
  const teamSupervisorIndex = indexes.find(
    (index) =>
      index.key.role === 1 &&
      index.key.teamId === 1 &&
      index.unique === true &&
      index.partialFilterExpression?.role === 'Supervisor',
  )

  if (
    teamSupervisorIndex &&
    teamSupervisorIndex.partialFilterExpression?.isActive !== true
  ) {
    const duplicateActiveTeams = await collection
      .aggregate([
        { $match: { role: 'Supervisor', isActive: true } },
        { $group: { _id: '$teamId', count: { $sum: 1 } } },
        { $match: { count: { $gt: 1 } } },
      ])
      .toArray()
    if (duplicateActiveTeams.length) {
      throw new Error(
        'Resolve duplicate active Supervisors per team before rebuilding the index.',
      )
    }
    await collection.dropIndex(teamSupervisorIndex.name)
  }

  await collection.createIndex(
    { role: 1, teamId: 1 },
    {
      unique: true,
      partialFilterExpression: { role: 'Supervisor', isActive: true },
    },
  )
}

migrateSupervisorIndex()
  .catch((error) => {
    console.error('Supervisor index migration failed:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await mongoose.disconnect()
  })
