const express = require('express');
const router = express.Router();
const { uploadImage, uploadErrorHandler } = require('../middleware/upload');
const { compressImageController } = require('../controllers/compressImageController');

router.post('/', uploadImage, compressImageController, uploadErrorHandler);

module.exports = router;
