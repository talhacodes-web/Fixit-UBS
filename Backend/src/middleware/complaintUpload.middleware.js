const multer = require('multer')
const createHttpError = require('../utils/httpError.util')

const maximumImageSize = 5 * 1024 * 1024
const supportedImageTypes = new Set(['image/png', 'image/jpeg'])

const parseComplaintImage = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 1,
    fileSize: maximumImageSize,
  },
  fileFilter(req, file, callback) {
    if (!supportedImageTypes.has(file.mimetype)) {
      callback(createHttpError(400, 'Only PNG and JPEG images are allowed.'))
      return
    }
    callback(null, true)
  },
}).single('attachment')

function complaintUpload(req, res, next) {
  parseComplaintImage(req, res, (error) => {
    if (!error) {
      next()
      return
    }

    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        next(createHttpError(413, 'Complaint images must be 5 MB or smaller.'))
        return
      }
      if (error.code === 'LIMIT_UNEXPECTED_FILE') {
        next(createHttpError(400, 'Only one complaint image can be uploaded.'))
        return
      }
      next(createHttpError(400, 'Complaint image upload was invalid.'))
      return
    }

    next(error)
  })
}

module.exports = complaintUpload
