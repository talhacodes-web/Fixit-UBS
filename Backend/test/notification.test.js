const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const mongoose = require('mongoose')
const app = require('../src/app')
const Notification = require('../src/models/notification.model')
const {
  getRecipientNotificationSummary,
  insertNotificationBatch,
  listRecipientNotifications,
  markAllRecipientNotificationsRead,
  markRecipientNotificationRead,
} = require('../src/services/notification.service')

let server
let baseUrl

before(async () => {
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
})

test('notification inbox and summary endpoints require authentication', async () => {
  const inbox = await fetch(`${baseUrl}/api/notifications`)
  const summary = await fetch(`${baseUrl}/api/notifications/summary`)
  assert.equal(inbox.status, 401)
  assert.equal(summary.status, 401)
})

test('notification list filters and paginates only the recipient inbox', async () => {
  const recipient = new mongoose.Types.ObjectId()
  const originalFind = Notification.find
  const originalCountDocuments = Notification.countDocuments
  let capturedFilter
  let capturedSkip
  let capturedLimit
  const query = {
    sort() {
      return this
    },
    skip(value) {
      capturedSkip = value
      return this
    },
    limit(value) {
      capturedLimit = value
      return this
    },
    populate() {
      return this
    },
    then(resolve, reject) {
      return Promise.resolve([]).then(resolve, reject)
    },
  }
  Notification.find = (filter) => {
    capturedFilter = filter
    return query
  }
  Notification.countDocuments = async (filter) =>
    filter.isRead === false ? 3 : 7

  try {
    const result = await listRecipientNotifications(recipient, {
      page: 2,
      limit: 10,
      unreadOnly: true,
    })
    assert.deepEqual(capturedFilter, {
      recipient,
      isRead: false,
    })
    assert.equal(capturedSkip, 10)
    assert.equal(capturedLimit, 10)
    assert.equal(result.pagination.total, 3)
    assert.equal(result.unreadCount, 3)
  } finally {
    Notification.find = originalFind
    Notification.countDocuments = originalCountDocuments
  }
})

test('notification read operations remain scoped to the recipient', async () => {
  const recipient = new mongoose.Types.ObjectId()
  const notificationId = new mongoose.Types.ObjectId()
  const originalFindOneAndUpdate = Notification.findOneAndUpdate
  const originalUpdateMany = Notification.updateMany
  let readFilter
  let readAllFilter
  Notification.findOneAndUpdate = (filter) => {
    readFilter = filter
    return {
      populate() {
        return Promise.resolve({ _id: notificationId })
      },
    }
  }
  Notification.updateMany = async (filter) => {
    readAllFilter = filter
    return { modifiedCount: 2 }
  }

  try {
    await markRecipientNotificationRead(recipient, notificationId)
    const result = await markAllRecipientNotificationsRead(recipient)
    assert.deepEqual(readFilter, { _id: notificationId, recipient })
    assert.deepEqual(readAllFilter, { recipient, isRead: false })
    assert.equal(result.modifiedCount, 2)
  } finally {
    Notification.findOneAndUpdate = originalFindOneAndUpdate
    Notification.updateMany = originalUpdateMany
  }
})

test('notification summary counts unread messages for the recipient only', async () => {
  const recipient = new mongoose.Types.ObjectId()
  const originalCountDocuments = Notification.countDocuments
  let filter
  Notification.countDocuments = async (query) => {
    filter = query
    return 4
  }

  try {
    assert.deepEqual(await getRecipientNotificationSummary(recipient), {
      unreadCount: 4,
    })
    assert.deepEqual(filter, { recipient, isRead: false })
  } finally {
    Notification.countDocuments = originalCountDocuments
  }
})

test('notification batch removes partially written notifications on failure', async () => {
  const originalInsertMany = Notification.insertMany
  const originalDeleteMany = Notification.deleteMany
  let deletedIds
  Notification.insertMany = async () => {
    throw new Error('Notification store unavailable.')
  }
  Notification.deleteMany = async (filter) => {
    deletedIds = filter._id.$in
    return { deletedCount: 0 }
  }

  try {
    await assert.rejects(
      insertNotificationBatch([
        {
          recipient: new mongoose.Types.ObjectId(),
          title: 'Complaint update',
          message: 'A complaint changed.',
        },
      ]),
      /Notification store unavailable/,
    )
    assert.equal(deletedIds.length, 1)
  } finally {
    Notification.insertMany = originalInsertMany
    Notification.deleteMany = originalDeleteMany
  }
})
