const {
  getTeamForCategory,
} = require('../constants/complaintCategories')

const teams = Object.freeze([
  {
    category: 'Bathroom / Cleanliness',
    memberAccounts: [
      { name: 'Sanitary Staff Member 1', email: '2024-STS-001@uvas.edu.pk' },
      { name: 'Sanitary Staff Member 2', email: '2024-STS-002@uvas.edu.pk' },
      { name: 'Sanitary Staff Member 3', email: '2024-STS-003@uvas.edu.pk' },
      { name: 'Sanitary Staff Member 4', email: '2024-STS-004@uvas.edu.pk' },
    ],
  },
  {
    category: 'Electrical Problems',
    memberAccounts: [
      { name: 'Electrical Staff Member 1', email: '2020-ETS-001@uvas.edu.pk' },
      { name: 'Electrical Staff Member 2', email: '2020-ETS-002@uvas.edu.pk' },
      { name: 'Electrical Staff Member 3', email: '2020-ETS-003@uvas.edu.pk' },
      { name: 'Electrical Staff Member 4', email: '2020-ETS-004@uvas.edu.pk' },
    ],
  },
  {
    category: 'Furniture Problems',
    memberAccounts: [
      {
        name: 'Furniture Staff Member 1',
        email: '2020-FTS-001@uvas.edu.pk',
        emailEnvironmentKey: 'INITIAL_FURNITURE_MEMBER_1_EMAIL',
      },
      { name: 'Furniture Staff Member 2', email: '2020-FTS-002@uvas.edu.pk' },
      { name: 'Furniture Staff Member 3', email: '2020-FTS-003@uvas.edu.pk' },
      { name: 'Furniture Staff Member 4', email: '2020-FTS-004@uvas.edu.pk' },
    ],
  },
  {
    category: 'Internet / Computer Issues',
    memberAccounts: [
      { name: 'IT Staff Member 1', email: '2020-ITS-001@uvas.edu.pk' },
      { name: 'IT Staff Member 2', email: '2020-ITS-002@uvas.edu.pk' },
      { name: 'IT Staff Member 3', email: '2020-ITS-003@uvas.edu.pk' },
      { name: 'IT Staff Member 4', email: '2020-ITS-004@uvas.edu.pk' },
    ],
  },
  {
    category: 'Classroom Infrastructure',
    memberAccounts: [
      { name: 'Infrastructure Staff Member 1', email: '2020-IFS-001@uvas.edu.pk' },
      { name: 'Infrastructure Staff Member 2', email: '2020-IFS-002@uvas.edu.pk' },
      { name: 'Infrastructure Staff Member 3', email: '2020-IFS-003@uvas.edu.pk' },
      { name: 'Infrastructure Staff Member 4', email: '2020-IFS-004@uvas.edu.pk' },
    ],
  },
])

class StaffAccountConfigurationError extends Error {
  constructor(message) {
    super(message)
    this.name = 'StaffAccountConfigurationError'
  }
}

function requiredValue(environment, key) {
  const value = environment[key]
  if (typeof value !== 'string' || !value.trim()) {
    throw new StaffAccountConfigurationError(
      `Set ${key} to an approved email value before seeding accounts.`,
    )
  }
  return value.trim()
}

function normalizeEmail(value, key) {
  const email = requiredValue({ [key]: value }, key).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new StaffAccountConfigurationError(`${key} must be a valid email address.`)
  }
  return email
}

function buildTeamAccounts(environment) {
  const emailTemplate = requiredValue(
    environment,
    'SUPERVISOR_EMAIL_TEMPLATE',
  )
  if (!emailTemplate.includes('{team}')) {
    throw new StaffAccountConfigurationError(
      'SUPERVISOR_EMAIL_TEMPLATE must include the {team} placeholder.',
    )
  }

  const accounts = []
  for (const teamConfig of teams) {
    const team = getTeamForCategory(teamConfig.category)
    const supervisorName = `${team.name} Supervisor`
    const supervisorEmail = normalizeEmail(
      emailTemplate.split('{team}').join(team.id),
      `SUPERVISOR_EMAIL_TEMPLATE for ${team.name}`,
    )

    accounts.push({
      label: supervisorName,
      name: supervisorName,
      email: supervisorEmail,
      role: 'Supervisor',
      teamId: team.id,
    })

    for (const [index, member] of teamConfig.memberAccounts.entries()) {
      const email = member.emailEnvironmentKey
        ? requiredValue(environment, member.emailEnvironmentKey)
        : member.email
      accounts.push({
        label: member.name,
        name: member.name,
        email: normalizeEmail(
          email,
          member.emailEnvironmentKey || member.email,
        ),
        role: 'Staff Member',
        teamId: team.id,
        supervisorTeamId: team.id,
        teamMemberNumber: index + 1,
      })
    }
  }

  const distinctEmails = new Set(accounts.map((account) => account.email))
  if (distinctEmails.size !== accounts.length) {
    throw new StaffAccountConfigurationError(
      'Each Supervisor and Staff Member must use a distinct email address.',
    )
  }

  return accounts
}

module.exports = {
  StaffAccountConfigurationError,
  buildTeamAccounts,
  teams,
}
