const fs = require('fs');
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');

const uploadDir = path.resolve(__dirname, '..', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
    const extension = path.extname(file.originalname).toLowerCase();
    cb(null, `${file.fieldname}-${uniqueSuffix}${extension}`);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedExtensions = /\.(jpe?g|png|webp|bmp|tiff?)$/i;
  const allowedMimeTypes = /^image\/(jpeg|png|webp|bmp|tiff)$/i;
  const extension = path.extname(file.originalname).toLowerCase();
  const mimetype = file.mimetype;

  if (allowedExtensions.test(extension) && allowedMimeTypes.test(mimetype)) {
    return cb(null, true);
  }

  cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'Only image files are allowed (jpg, jpeg, png, webp, bmp, tiff).'));
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024
  }
});

const uploadImage = upload.single('image');

const uploadErrorHandler = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    let message = err.message;

    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'File size exceeds the 10 MB limit.';
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      message = 'Only image files are allowed (jpg, jpeg, png, webp, bmp, tiff).';
    }

    return res.status(400).json({ error: message });
  }

  next(err);
};

module.exports = { uploadImage, uploadErrorHandler };
