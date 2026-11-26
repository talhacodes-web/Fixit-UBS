export const complaintCategories = [
  { category: 'Bathroom / Cleanliness', assignedStaff: 'Sanitary Staff' },
  { category: 'Electrical Problems', assignedStaff: 'Electrical Staff' },
  { category: 'Furniture Problems', assignedStaff: 'Furniture / Maintenance Staff' },
  { category: 'Internet / Computer Issues', assignedStaff: 'IT Staff' },
  { category: 'Classroom Infrastructure', assignedStaff: 'Infrastructure Staff' },
]

export const staffAccountsSeed = [
  {
    id: 'STAFF-001',
    name: 'Sanitary Staff',
    email: 'sanitary@fixit-ubs.edu',
    role: 'Staff',
    category: 'Bathroom / Cleanliness',
    department: 'Facilities',
    active: true,
  },
  {
    id: 'STAFF-002',
    name: 'Electrical Staff',
    email: 'electrical@fixit-ubs.edu',
    role: 'Staff',
    category: 'Electrical Problems',
    department: 'Facilities',
    active: true,
  },
  {
    id: 'STAFF-003',
    name: 'Furniture / Maintenance Staff',
    email: 'maintenance@fixit-ubs.edu',
    role: 'Staff',
    category: 'Furniture Problems',
    department: 'Facilities',
    active: true,
  },
  {
    id: 'STAFF-004',
    name: 'IT Staff',
    email: 'it@fixit-ubs.edu',
    role: 'Staff',
    category: 'Internet / Computer Issues',
    department: 'Information Technology',
    active: true,
  },
  {
    id: 'STAFF-005',
    name: 'Infrastructure Staff',
    email: 'infrastructure@fixit-ubs.edu',
    role: 'Staff',
    category: 'Classroom Infrastructure',
    department: 'Facilities',
    active: true,
  },
]

export const mockUsersSeed = [
  {
    id: 'STD-2041',
    name: 'Aisha Rahman',
    email: 'student@fixit-ubs.edu',
    role: 'Student',
    department: 'UBS Department',
    active: true,
  },
  {
    id: 'ADMIN-001',
    name: 'Adebayo Daniels',
    email: 'admin@fixit-ubs.edu',
    role: 'Admin',
    department: 'Administration',
    active: true,
  },
  ...staffAccountsSeed,
]
