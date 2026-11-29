const teamByCategory = Object.freeze({
  'Bathroom / Cleanliness': Object.freeze({
    id: 'sanitary',
    name: 'Sanitary Team',
    legacyStaffName: 'Sanitary Staff',
  }),
  'Electrical Problems': Object.freeze({
    id: 'electrical',
    name: 'Electrical Team',
    legacyStaffName: 'Electrical Staff',
  }),
  'Furniture Problems': Object.freeze({
    id: 'furniture-maintenance',
    name: 'Furniture / Maintenance Team',
    legacyStaffName: 'Furniture / Maintenance Staff',
  }),
  'Internet / Computer Issues': Object.freeze({
    id: 'it',
    name: 'IT Team',
    legacyStaffName: 'IT Staff',
  }),
  'Classroom Infrastructure': Object.freeze({
    id: 'infrastructure',
    name: 'Infrastructure Team',
    legacyStaffName: 'Infrastructure Staff',
  }),
})

const complaintCategories = Object.freeze(Object.keys(teamByCategory))
const teamIds = Object.freeze([
  ...new Set(Object.values(teamByCategory).map((team) => team.id)),
])
const assignedStaffByCategory = Object.freeze(
  Object.fromEntries(
    Object.entries(teamByCategory).map(([category, team]) => [
      category,
      team.legacyStaffName,
    ]),
  ),
)

function getAssignedStaffName(category) {
  return assignedStaffByCategory[category] || null
}

function getTeamForCategory(category) {
  return teamByCategory[category] || null
}

module.exports = {
  assignedStaffByCategory,
  complaintCategories,
  getAssignedStaffName,
  getTeamForCategory,
  teamByCategory,
  teamIds,
}
