const { randomUUID } = require('node:crypto')
const path = require('node:path')
const imagekit = require('../config/imagekit.config')
const createHttpError = require('../utils/httpError.util')

const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function isSupportedImage(file) {
  if (!file?.buffer || !Buffer.isBuffer(file.buffer)) return false
  if (file.mimetype === 'image/png') {
    return file.buffer.subarray(0, pngSignature.length).equals(pngSignature)
  }
  if (file.mimetype === 'image/jpeg') {
    return (
      file.buffer.length >= 3 &&
      file.buffer[0] === 0xff &&
      file.buffer[1] === 0xd8 &&
      file.buffer[2] === 0xff
    )
  }
  return false
}

async function uploadComplaintImage(file) {
  if (!isSupportedImage(file)) {
    throw createHttpError(400, 'The uploaded file is not a valid PNG or JPEG image.')
  }

  const extension = file.mimetype === 'image/png' ? 'png' : 'jpg'
  const uploadedFile = await imagekit.upload({
    file: file.buffer,
    fileName: `${randomUUID()}.${extension}`,
    folder: '/complaint-attachments',
  })
  if (!uploadedFile?.fileId || !uploadedFile.url) {
    throw new Error('ImageKit did not return a file ID and URL for the uploaded image.')
  }

  return {
    storageKey: uploadedFile.fileId,
    url: uploadedFile.url,
    originalName: path.basename(file.originalname).slice(0, 255),
    mimeType: file.mimetype,
    size: file.size,
  }
}

function deleteComplaintImage(fileId) {
  return imagekit.deleteFile(fileId)
}

module.exports = {
  deleteComplaintImage,
  isSupportedImage,
  uploadComplaintImage,
}
