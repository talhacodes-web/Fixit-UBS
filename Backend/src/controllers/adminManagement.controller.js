const {
  createDepartment,
  createManagedAccount,
  listDepartments,
  listManagedAccounts,
  setManagedAccountPassword,
  updateDepartment,
  updateManagedAccount,
  deleteDepartment,
  deleteManagedAccount,
  listSubcategories,
  createSubcategory,
  updateSubcategory,
  deleteSubcategory,
} = require('../services/accountManagement.service')

async function listDepartmentsEndpoint(req, res) {
  const result = await listDepartments(req.query)
  res.status(200).json({ success: true, data: result })
}

async function createDepartmentEndpoint(req, res) {
  const department = await createDepartment(req.body)
  res.status(201).json({ success: true, data: { department } })
}

async function updateDepartmentEndpoint(req, res) {
  const department = await updateDepartment(req.params.departmentId, req.body)
  res.status(200).json({ success: true, data: { department } })
}

async function createAccountEndpoint(req, res) {
  const result = await createManagedAccount(req.body)
  res.status(201).json({
    success: true,
    data: {
      account: result.account,
    },
  })
}

async function updateAccountEndpoint(req, res) {
  const account = await updateManagedAccount(req.params.accountId, req.body)
  res.status(200).json({ success: true, data: { account } })
}

async function setAccountPasswordEndpoint(req, res) {
  await setManagedAccountPassword(req.params.accountId, req.body.newPassword)
  res.status(200).json({ success: true, message: 'Account password updated.' })
}

async function listAccountsEndpoint(req, res) {
  const result = await listManagedAccounts(req.query)
  res.status(200).json({ success: true, data: result })
}

async function deleteDepartmentEndpoint(req, res) {
  const result = await deleteDepartment(req.params.departmentId)
  res.status(200).json({ success: true, data: result })
}

async function deleteAccountEndpoint(req, res) {
  const account = await deleteManagedAccount(req.params.accountId)
  res.status(200).json({ success: true, data: { account } })
}

async function listSubcategoriesEndpoint(req, res) {
  const result = await listSubcategories(req.query)
  res.status(200).json({ success: true, data: result })
}

async function createSubcategoryEndpoint(req, res) {
  const subcategory = await createSubcategory(req.body)
  res.status(201).json({ success: true, data: { subcategory } })
}

async function updateSubcategoryEndpoint(req, res) {
  const subcategory = await updateSubcategory(req.params.subcategoryId, req.body)
  res.status(200).json({ success: true, data: { subcategory } })
}

async function deleteSubcategoryEndpoint(req, res) {
  const result = await deleteSubcategory(req.params.subcategoryId)
  res.status(200).json({ success: true, data: result })
}

module.exports = {
  createAccountEndpoint,
  createDepartmentEndpoint,
  setAccountPasswordEndpoint,
  listAccountsEndpoint,
  listDepartmentsEndpoint,
  updateAccountEndpoint,
  updateDepartmentEndpoint,
  deleteDepartmentEndpoint,
  deleteAccountEndpoint,
  listSubcategoriesEndpoint,
  createSubcategoryEndpoint,
  updateSubcategoryEndpoint,
  deleteSubcategoryEndpoint,
}
