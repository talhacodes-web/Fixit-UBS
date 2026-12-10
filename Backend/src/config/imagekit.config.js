const ImageKit = require('imagekit')

let imagekit

function getImageKit() {
  if (imagekit) return imagekit

  const { IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, IMAGEKIT_URL_ENDPOINT } =
    process.env
  if (!IMAGEKIT_PUBLIC_KEY || !IMAGEKIT_PRIVATE_KEY || !IMAGEKIT_URL_ENDPOINT) {
    throw new Error(
      'IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, and IMAGEKIT_URL_ENDPOINT are required to upload complaint images.',
    )
  }

  imagekit = new ImageKit({
    publicKey: IMAGEKIT_PUBLIC_KEY,
    privateKey: IMAGEKIT_PRIVATE_KEY,
    urlEndpoint: IMAGEKIT_URL_ENDPOINT,
  })
  return imagekit
}

module.exports = {
  deleteFile(fileId) {
    return getImageKit().deleteFile(fileId)
  },
  upload(options) {
    return getImageKit().upload(options)
  },
}