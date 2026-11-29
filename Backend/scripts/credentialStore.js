const { execFileSync } = require('node:child_process')
const fs = require('node:fs/promises')
const path = require('node:path')
const { randomBytes } = require('node:crypto')

const credentialsDirectory = path.resolve(__dirname, '..', '.local')
const credentialsFile = path.join(
  credentialsDirectory,
  'initial-team-credentials.json',
)

function restrictWindowsAccess(target, isDirectory) {
  const account = execFileSync('whoami.exe', [], { encoding: 'utf8' }).trim()
  const grant = isDirectory
    ? `${account}:(OI)(CI)F`
    : `${account}:F`
  execFileSync(
    'icacls.exe',
    [target, '/inheritance:r', '/grant:r', grant],
    { stdio: 'pipe' },
  )
}

async function ensurePrivateDirectory() {
  await fs.mkdir(credentialsDirectory, { recursive: true, mode: 0o700 })
  if (process.platform === 'win32') {
    restrictWindowsAccess(credentialsDirectory, true)
  } else {
    await fs.chmod(credentialsDirectory, 0o700)
  }
}

async function restrictFileAccess(target) {
  if (process.platform === 'win32') {
    restrictWindowsAccess(target, false)
  } else {
    await fs.chmod(target, 0o600)
  }
}

async function readCredentialRecords() {
  await ensurePrivateDirectory()
  try {
    await fs.access(credentialsFile)
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }

  await restrictFileAccess(credentialsFile)
  const content = await fs.readFile(credentialsFile, 'utf8')
  const records = JSON.parse(content)
  if (!Array.isArray(records)) {
    throw new Error('The local credentials file must contain a JSON array.')
  }
  return records
}

async function writeCredentialRecords(records) {
  await ensurePrivateDirectory()

  const temporaryFile = `${credentialsFile}.${randomBytes(8).toString('hex')}.tmp`

  try {
    await fs.writeFile(
      temporaryFile,
      `${JSON.stringify(records, null, 2)}\n`,
      { encoding: 'utf8', flag: 'wx', mode: 0o600 },
    )

    await restrictFileAccess(temporaryFile)

    if (process.platform === 'win32') {
      await fs.copyFile(temporaryFile, credentialsFile)
      await fs.unlink(temporaryFile)
    } else {
      await fs.rename(temporaryFile, credentialsFile)
    }

    await restrictFileAccess(credentialsFile)
  } catch (error) {
    try {
      await fs.unlink(temporaryFile)
    } catch (cleanupError) {
      if (cleanupError.code !== 'ENOENT') {
        error.cleanupError = cleanupError
      }
    }

    throw error
  }
}

async function getCredentialRecord(email) {
  const records = await readCredentialRecords()
  return records.find((record) => record.email === email) || null
}

async function saveCredentialRecord(record) {
  const records = await readCredentialRecords()
  const existingIndex = records.findIndex(
    (existing) => existing.email === record.email,
  )
  if (existingIndex === -1) {
    records.push(record)
  } else {
    records[existingIndex] = record
  }
  await writeCredentialRecords(records)
}

module.exports = {
  credentialsFile,
  getCredentialRecord,
  readCredentialRecords,
  saveCredentialRecord,
}
