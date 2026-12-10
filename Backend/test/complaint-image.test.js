const assert = require('node:assert/strict')
const test = require('node:test')
const imagekit = require('../src/config/imagekit.config')
const {
  isSupportedImage,
  uploadComplaintImage,
} = require('../src/services/complaintImage.service')

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

test('complaint images validate their declared type against the file signature', () => {
  assert.equal(
    isSupportedImage({
      buffer: png,
      mimetype: 'image/png',
    }),
    true,
  )
  assert.equal(
    isSupportedImage({
      buffer: Buffer.from([0xff, 0xd8, 0xff, 0x00]),
      mimetype: 'image/jpeg',
    }),
    true,
  )
  assert.equal(
    isSupportedImage({
      buffer: Buffer.from('not an image'),
      mimetype: 'image/png',
    }),
    false,
  )
})

test('complaint image upload stores an ImageKit file and returns its metadata', async () => {
  const originalUpload = imagekit.upload
  let uploadOptions
  imagekit.upload = async (options) => {
    uploadOptions = options
    return {
      fileId: 'imagekit-file-id',
      url: 'https://ik.imagekit.io/test/complaint.png',
    }
  }

  try {
    const attachment = await uploadComplaintImage({
      buffer: png,
      mimetype: 'image/png',
      originalname: 'room.png',
      size: png.length,
    })

    assert.equal(uploadOptions.file, png)
    assert.match(uploadOptions.fileName, /^[0-9a-f-]+\.png$/)
    assert.equal(uploadOptions.folder, '/complaint-attachments')
    assert.deepEqual(attachment, {
      storageKey: 'imagekit-file-id',
      url: 'https://ik.imagekit.io/test/complaint.png',
      originalName: 'room.png',
      mimeType: 'image/png',
      size: png.length,
    })
  } finally {
    imagekit.upload = originalUpload
  }
})

test('invalid image content is rejected before contacting ImageKit', async () => {
  await assert.rejects(
    uploadComplaintImage({
      buffer: Buffer.from('not a PNG'),
      mimetype: 'image/png',
      originalname: 'room.png',
      size: 9,
    }),
    (error) => error.statusCode === 400,
  )
})
