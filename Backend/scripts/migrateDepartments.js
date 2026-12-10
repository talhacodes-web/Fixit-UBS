require('dotenv').config()
const mongoose = require('mongoose')
const connectDB = require('../src/config/db.config')
const Department = require('../src/models/department.model')
const User = require('../src/models/user.model')
const Complaint = require('../src/models/complaint.model')
const { teamByCategory, teamIds } = require('../src/constants/complaintCategories')

async function migrateDepartments({ connect = true } = {}) {
  if (connect) await connectDB()

  for (const teamId of teamIds) {
    const teamEntry = Object.values(teamByCategory).find((team) => team.id === teamId)
    const categories = Object.entries(teamByCategory)
      .filter(([, team]) => team.id === teamId)
      .map(([category]) => category)

    const department = await Department.findOneAndUpdate(
      { $or: [{ legacyTeamId: teamId }, { code: teamId }] },
      {
        $set: {
          name: teamEntry.name,
          code: teamId.toUpperCase(),
          description: `${teamEntry.name} complaint department.`,
          legacyTeamId: teamId,
          isActive: true,
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    )

    const supervisor = await User.findOne({
      role: 'Supervisor',
      teamId,
    }).sort({ isActive: -1, createdAt: 1 })

    if (supervisor) {
      department.supervisor = supervisor._id
      supervisor.department = department._id
      await Promise.all([department.save(), supervisor.save()])
    }

    await User.updateMany(
      { teamId, role: { $in: ['Supervisor', 'Staff Member'] } },
      { $set: { department: department._id } },
    )

    await Complaint.updateMany(
      { category: { $in: categories } },
      { $set: { department: department._id } },
    )
  }

  const supervisors = await User.find({ role: 'Supervisor' })
  for (const supervisor of supervisors) {
    if (supervisor.department) {
      const department = await Department.findById(supervisor.department)
      if (department && String(department.supervisor) !== String(supervisor._id)) {
        department.supervisor = supervisor.isActive ? supervisor._id : department.supervisor
        await department.save()
      }
    }
  }

  console.log('Department migration completed.')
}

if (require.main === module) {
  migrateDepartments()
    .catch((error) => {
      console.error(`Department migration failed: ${error.message}`)
      process.exitCode = 1
    })
    .finally(async () => {
      if (mongoose.connection.readyState !== 0) await mongoose.disconnect()
    })
}

module.exports = migrateDepartments
