require('dotenv').config()
const mongoose = require('mongoose')
const connectDB = require('../src/config/db.config')
const Department = require('../src/models/department.model')
const Subcategory = require('../src/models/subcategory.model')
const migrateDepartments = require('./migrateDepartments')

const departmentDefinitions = [
  {
    name: 'Electrical Department',
    code: 'ELECTRICAL',
    legacyTeamId: 'electrical',
    description: 'Electrical systems, lighting, power, and backup services.',
    subcategories: [
      'Lights & Bulbs',
      'Fans & Ventilation',
      'Electrical Wiring',
      'Switches & Sockets',
      'Power Outlets',
      'Power Failure',
      'Circuit Breakers',
      'Electrical Short Circuit',
      'Voltage Fluctuation',
      'Generator & Backup Power',
    ],
  },
  {
    name: 'IT Department',
    code: 'IT',
    legacyTeamId: 'it',
    description: 'Information technology, connectivity, and computing equipment.',
    subcategories: [
      'Internet Connectivity',
      'Wi-Fi Issues',
      'Computer Hardware',
      'Computer Software',
      'Printer & Scanner',
      'Projector & Display',
      'Network Connectivity',
      'Computer Lab Equipment',
      'Login & Account Issues',
      'Audio & Microphone Equipment',
    ],
  },
  {
    name: 'Sanitary Department',
    code: 'SANITARY',
    legacyTeamId: 'sanitary',
    description: 'Washroom, water supply, drainage, and sanitation services.',
    subcategories: [
      'Washroom Cleanliness',
      'Water Supply',
      'Water Leakage',
      'Drainage Problems',
      'Blocked Drains',
      'Toilets & Flush Systems',
      'Washbasins & Sinks',
      'Water Taps & Faucets',
      'Sewerage Problems',
      'Water Dispenser Issues',
    ],
  },
  {
    name: 'Furniture and Maintenance Department',
    code: 'FURNITURE-MAINTENANCE',
    legacyTeamId: 'furniture-maintenance',
    description: 'Furniture repairs and building fixtures maintenance.',
    subcategories: [
      'Broken Chairs',
      'Broken Tables',
      'Student Desks',
      'Office Furniture',
      'Broken Cupboards',
      'Doors & Locks',
      'Windows & Glass',
      'Whiteboards & Notice Boards',
      'Furniture Repair',
      'Furniture Replacement',
    ],
  },
  {
    name: 'Infrastructure Department',
    code: 'INFRASTRUCTURE',
    legacyTeamId: 'infrastructure',
    description: 'Buildings, classrooms, grounds, and outdoor facilities.',
    subcategories: [
      'Classroom Maintenance',
      'Ceiling Damage',
      'Wall Damage & Cracks',
      'Floor & Tiles',
      'Roof Leakage',
      'Doors & Building Structure',
      'Stairs & Railings',
      'Parking Area',
      'Corridor Maintenance',
      'Outdoor Facilities',
    ],
  },
]

async function seedComplaintDepartments() {
  await connectDB()
  await migrateDepartments({ connect: false })

  for (const definition of departmentDefinitions) {
    let department = await Department.findOne({
      $or: [{ code: definition.code }, { name: definition.name }],
    })

    if (!department) {
      department = new Department({
        name: definition.name,
        code: definition.code,
        description: definition.description,
        legacyTeamId: definition.legacyTeamId,
        isActive: true,
      })
    } else {
      department.name = definition.name
      department.code = definition.code
      department.description = definition.description
      if (!department.legacyTeamId) {
        department.legacyTeamId = definition.legacyTeamId
      }
    }

    await department.save()

    for (const name of definition.subcategories) {
      await Subcategory.updateOne(
        { department: department._id, name },
        {
          $setOnInsert: {
            name,
            department: department._id,
            isActive: true,
          },
        },
        { upsert: true },
      )
    }
  }

  console.log('Departments and complaint subcategories are ready.')
}

if (require.main === module) {
  seedComplaintDepartments()
    .catch((error) => {
      console.error(`Department seed failed: ${error.message}`)
      process.exitCode = 1
    })
    .finally(async () => {
      if (mongoose.connection.readyState !== 0) await mongoose.disconnect()
    })
}

module.exports = { departmentDefinitions, seedComplaintDepartments }
