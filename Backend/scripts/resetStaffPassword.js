const { randomBytes } = require('node:crypto')
const mongoose = require('mongoose')
const User = require('../src/models/user.model')
const { hashPassword } = require('../src/utils/password.util')
const {
  credentialsFile,
  saveCredentialRecord,
} = require('./credentialStore')

async function resetStaffPassword(emailInput) {
  const email = String(emailInput || '').trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Provide a valid Supervisor or Staff Member email address.')
  }

  require('../src/config/env.config')
  const connectDB = require('../src/config/db.config')
  try {
    await connectDB()
    const user = await User.findOne({
      email,
      role: { $in: ['Supervisor', 'Staff Member'] },
    })
    if (!user) {
      throw new Error('No Supervisor or Staff Member account matches that email.')
    }

    const password = randomBytes(32).toString('base64url')
    const credential = {
      email: user.email,
      name: user.name,
      password,
      role: user.role,
      teamId: user.teamId,
      status: 'pending',
    }
    await saveCredentialRecord(credential)
    user.password = await hashPassword(password)
    await user.save()
    await saveCredentialRecord({ ...credential, status: 'ready' })
    console.log(`Password reset for ${user.email}. Credentials are in ${credentialsFile}.`)
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect()
    }
  }
}

if (require.main === module) {
  resetStaffPassword(process.argv[2]).catch((error) => {
    const code = error.code ? ` (${error.code})` : ''
    console.error(`Staff password reset failed (${error.name}${code}).`)
    process.exitCode = 1
  })
}

module.exports = { resetStaffPassword }
