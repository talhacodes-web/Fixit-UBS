const express = require('express')
const { body, param, query } = require('express-validator')
const {
  addStaff,
  addTeamAccount,
  changeComplaintStatus,
  editStaff,
  editTeamAccount,
  getComplaintDetails,
  getDashboard,
  listComplaints,
  listNotifications,
  listStaff,
  listStaffComplaints,
  listStudents,
  listTeamAccounts,
  listTeamComplaints,
  listTeams,
  markAllNotificationsRead,
  markNotificationRead,
} = require('../controllers/admin.controller')
const {
  authorizeRoles,
  requireAuth,
} = require('../middleware/auth.middleware')
const verifyRequestOrigin = require('../middleware/requestOrigin.middleware')
const validateRequest = require('../middleware/validation.middleware')
const {
  complaintCategories,
  teamIds,
} = require('../constants/complaintCategories')
const {
  complaintPriorities,
  complaintStatuses,
} = require('../services/admin.service')
const validatePassword = require('../validators/password.validator')
const isAuthorizedStudentEmail = require('../validators/studentEmail.validator')
const {
  createAccountEndpoint,
  createDepartmentEndpoint,
  listAccountsEndpoint,
  setAccountPasswordEndpoint,
  listDepartmentsEndpoint,
  updateAccountEndpoint,
  updateDepartmentEndpoint,
  deleteDepartmentEndpoint,
  deleteAccountEndpoint,
  listSubcategoriesEndpoint,
  createSubcategoryEndpoint,
  updateSubcategoryEndpoint,
  deleteSubcategoryEndpoint,
} = require('../controllers/adminManagement.controller')
const rateLimit = require('express-rate-limit')

const router = express.Router()
router.use(requireAuth, authorizeRoles('Admin'))

const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many password reset requests. Please try again later.',
  },
})

function validateBodyFields(req, allowedFields, requireFields = false) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    throw new Error('Request body must be an object.')
  }
  const keys = Object.keys(req.body)
  if (requireFields && !keys.length) {
    throw new Error('Provide at least one account update.')
  }
  if (keys.some((key) => !allowedFields.includes(key))) {
    throw new Error('Request contains unsupported fields.')
  }
  return true
}

const validComplaintId = param('complaintId')
  .isMongoId()
  .withMessage('Complaint ID is invalid.')
const validStaffId = param('staffId')
  .isMongoId()
  .withMessage('Staff ID is invalid.')
const validAccountId = param('accountId')
  .isMongoId()
  .withMessage('Account ID is invalid.')
const validTeamId = param('teamId')
  .isIn(teamIds)
  .withMessage('Team ID is invalid.')
const validNotificationId = param('notificationId')
  .isMongoId()
  .withMessage('Notification ID is invalid.')
const paginationRules = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('q').optional().isString().trim().isLength({ max: 100 }),
]
const complaintFilterRules = [
  ...paginationRules,
  query('status').optional().isIn(complaintStatuses),
  query('category').optional().isIn(complaintCategories),
  query('priority').optional().isIn(complaintPriorities),
  query('assignedStaff').optional().isMongoId(),
  query('assignedSupervisor').optional().isMongoId(),
  query('assignedStaffMember').optional().isMongoId(),
  query('teamId').optional().isIn(teamIds),
  query('department').optional().isMongoId(),
  query('subcategory').optional().isMongoId(),
  query('dateFrom').optional().isISO8601(),
  query('dateTo').optional().isISO8601(),
  query('student').optional().isMongoId(),
]
const staffComplaintFilterRules = [
  ...paginationRules,
  query('status').optional().isIn(complaintStatuses),
  query('category').optional().isIn(complaintCategories),
  query('priority').optional().isIn(complaintPriorities),
  query('student').optional().isMongoId(),
]

router.get('/dashboard', getDashboard)
router.get('/departments', paginationRules, validateRequest, listDepartmentsEndpoint)
router.post(
  '/departments',
  verifyRequestOrigin,
  body('name').isString().trim().isLength({ min: 2, max: 100 }),
  body('code').isString().trim().isLength({ min: 2, max: 30 }),
  body('description').optional().isString().trim().isLength({ max: 2000 }),
  body('supervisorId').optional().isMongoId(),
  body('isActive').optional().isBoolean().toBoolean(),
  body().custom((_, { req }) =>
    validateBodyFields(req, ['name', 'code', 'description', 'supervisorId', 'isActive']),
  ),
  validateRequest,
  createDepartmentEndpoint,
)
router.patch(
  '/departments/:departmentId',
  verifyRequestOrigin,
  param('departmentId').isMongoId(),
  body('name').optional().isString().trim().isLength({ min: 2, max: 100 }),
  body('code').optional().isString().trim().isLength({ min: 2, max: 30 }),
  body('description').optional().isString().trim().isLength({ max: 2000 }),
  body('supervisorId').optional().isMongoId(),
  body('isActive').optional().isBoolean().toBoolean(),
  body().custom((_, { req }) =>
    validateBodyFields(
      req,
      ['name', 'code', 'description', 'supervisorId', 'isActive'],
      true,
    ),
  ),
  validateRequest,
  updateDepartmentEndpoint,
)

router.delete(
  '/departments/:departmentId',
  verifyRequestOrigin,
  param('departmentId').isMongoId(),
  validateRequest,
  deleteDepartmentEndpoint,
)

router.get('/accounts', paginationRules, validateRequest, listAccountsEndpoint)
router.post(
  '/accounts',
  verifyRequestOrigin,
  body('name').isString().trim().isLength({ min: 2, max: 100 }),
  body('email').isEmail().normalizeEmail(),
  body('email')
    .if((_, { req }) => req.body.role === 'Student')
    .custom(isAuthorizedStudentEmail)
    .withMessage('Use an authorized UVAS student email address.'),
  body('role').isIn(['Student', 'Supervisor', 'Staff Member']),
  body('studentId')
    .if((_, { req }) => req.body.role === 'Student')
    .isString()
    .trim()
    .isLength({ min: 1, max: 50 }),
  body('departmentId')
    .if((_, { req }) => req.body.role !== 'Student')
    .isMongoId(),
  validatePassword('password'),
  body().custom((_, { req }) =>
    validateBodyFields(req, ['name', 'email', 'role', 'studentId', 'departmentId', 'password']),
  ),
  validateRequest,
  createAccountEndpoint,
)
router.patch(
  '/accounts/:accountId',
  verifyRequestOrigin,
  validAccountId,
  body('name').optional().isString().trim().isLength({ min: 2, max: 100 }),
  body('studentId').optional({ nullable: true }).isString().trim().isLength({ max: 50 }),
  body('email').optional().isEmail().normalizeEmail(),
  body('departmentId').optional().isMongoId(),
  body('isActive').optional().isBoolean().toBoolean(),
  body().custom((_, { req }) =>
    validateBodyFields(req, ['name', 'email', 'studentId', 'departmentId', 'isActive'], true),
  ),
  validateRequest,
  updateAccountEndpoint,
)
router.delete(
  '/accounts/:accountId',
  verifyRequestOrigin,
  validAccountId,
  validateRequest,
  deleteAccountEndpoint,
)
router.post(
  '/accounts/:accountId/reset-password',
  verifyRequestOrigin,
  passwordResetLimiter,
  validAccountId,
  validatePassword('newPassword'),
  body().custom((_, { req }) => validateBodyFields(req, ['newPassword'])),
  validateRequest,
  setAccountPasswordEndpoint,
)

router.get('/subcategories', paginationRules, validateRequest, listSubcategoriesEndpoint)
router.post(
  '/subcategories',
  verifyRequestOrigin,
  body('name').isString().trim().isLength({ min: 2, max: 100 }),
  body('description').optional().isString().trim().isLength({ max: 1000 }),
  body('departmentId').isMongoId(),
  body().custom((_, { req }) =>
    validateBodyFields(req, ['name', 'description', 'departmentId']),
  ),
  validateRequest,
  createSubcategoryEndpoint,
)
router.patch(
  '/subcategories/:subcategoryId',
  verifyRequestOrigin,
  param('subcategoryId').isMongoId(),
  body('name').optional().isString().trim().isLength({ min: 2, max: 100 }),
  body('description').optional().isString().trim().isLength({ max: 1000 }),
  body('departmentId').optional().isMongoId(),
  body('isActive').optional().isBoolean().toBoolean(),
  body().custom((_, { req }) =>
    validateBodyFields(req, ['name', 'description', 'departmentId', 'isActive'], true),
  ),
  validateRequest,
  updateSubcategoryEndpoint,
)
router.delete(
  '/subcategories/:subcategoryId',
  verifyRequestOrigin,
  param('subcategoryId').isMongoId(),
  validateRequest,
  deleteSubcategoryEndpoint,
)
router.get('/complaints', complaintFilterRules, validateRequest, listComplaints)
router.get(
  '/complaints/:complaintId',
  validComplaintId,
  validateRequest,
  getComplaintDetails,
)
router.patch(
  '/complaints/:complaintId/status',
  verifyRequestOrigin,
  validComplaintId,
  body('status').isIn(complaintStatuses).withMessage('Complaint status is invalid.'),
  body('note').optional().isString().trim().isLength({ max: 5000 }),
  body().custom((_, { req }) =>
    validateBodyFields(req, ['status', 'note']),
  ),
  validateRequest,
  changeComplaintStatus,
)
router.get('/teams', listTeams)
router.get(
  '/teams/:teamId/complaints',
  validTeamId,
  complaintFilterRules,
  validateRequest,
  listTeamComplaints,
)
router.get('/team-accounts', listTeamAccounts)
router.post(
  '/team-accounts',
  verifyRequestOrigin,
  body('name').isString().trim().isLength({ min: 2, max: 100 }),
  body('email').isEmail().withMessage('A valid email address is required.'),
  validatePassword('password', 12),
  body('role')
    .isIn(['Supervisor', 'Staff Member'])
    .withMessage('Account role must be Supervisor or Staff Member.'),
  body('teamId').isIn(teamIds).withMessage('Select a supported team.'),
  body('supervisorId').optional().isMongoId(),
  body().custom((_, { req }) =>
    validateBodyFields(req, [
      'name',
      'email',
      'password',
      'role',
      'teamId',
      'supervisorId',
    ]),
  ),
  validateRequest,
  addTeamAccount,
)
router.patch(
  '/team-accounts/:accountId',
  verifyRequestOrigin,
  validAccountId,
  body('name').optional().isString().trim().isLength({ min: 2, max: 100 }),
  body('teamId').optional().isIn(teamIds),
  body('supervisorId').optional().isMongoId(),
  body('isActive').optional().isBoolean().toBoolean(),
  body().custom((_, { req }) =>
    validateBodyFields(
      req,
      ['name', 'teamId', 'supervisorId', 'isActive'],
      true,
    ),
  ),
  validateRequest,
  editTeamAccount,
)

router.get('/staff', listStaff)
router.get(
  '/staff/:staffId/complaints',
  validStaffId,
  staffComplaintFilterRules,
  validateRequest,
  listStaffComplaints,
)
router.post(
  '/staff',
  verifyRequestOrigin,
  body('name').isString().trim().isLength({ min: 2, max: 100 }),
  body('email').isEmail().withMessage('A valid email address is required.'),
  validatePassword('password', 12),
  body('assignedCategories')
    .isArray({ min: 1, max: complaintCategories.length })
    .withMessage('Assign at least one supported complaint category.'),
  body('assignedCategories.*').isIn(complaintCategories),
  body().custom((_, { req }) =>
    validateBodyFields(req, [
      'name',
      'email',
      'password',
      'assignedCategories',
    ]),
  ),
  validateRequest,
  addStaff,
)
router.patch(
  '/staff/:staffId',
  verifyRequestOrigin,
  validStaffId,
  body('name').optional().isString().trim().isLength({ min: 2, max: 100 }),
  body('assignedCategories')
    .optional()
    .isArray({ min: 1, max: complaintCategories.length }),
  body('assignedCategories.*').optional().isIn(complaintCategories),
  body('isActive').optional().isBoolean().toBoolean(),
  body().custom((_, { req }) => {
    return validateBodyFields(
      req,
      ['name', 'assignedCategories', 'isActive'],
      true,
    )
  }),
  validateRequest,
  editStaff,
)
router.get('/students', paginationRules, validateRequest, listStudents)

router.get('/notifications', listNotifications)
router.patch(
  '/notifications/read-all',
  verifyRequestOrigin,
  markAllNotificationsRead,
)
router.patch(
  '/notifications/:notificationId/read',
  verifyRequestOrigin,
  validNotificationId,
  validateRequest,
  markNotificationRead,
)

module.exports = router
