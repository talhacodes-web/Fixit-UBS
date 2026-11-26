const assignedStaffByCategory = Object.freeze({
  'Bathroom / Cleanliness': 'Sanitary Staff',
  'Electrical Problems': 'Electrical Staff',
  'Furniture Problems': 'Furniture / Maintenance Staff',
  'Internet / Computer Issues': 'IT Staff',
  'Classroom Infrastructure': 'Infrastructure Staff',
})

const complaintCategories = Object.freeze(
  Object.keys(assignedStaffByCategory),
)

function getAssignedStaffName(category) {
  return assignedStaffByCategory[category] || null
}

module.exports = {
  assignedStaffByCategory,
  complaintCategories,
  getAssignedStaffName,
}
