const express = require('express');
const router = express.Router();
const { uploadImage, uploadErrorHandler } = require('../middleware/upload');
const { uploadController } = require('../controllers/uploadController');

router.post('/', uploadImage, uploadController, uploadErrorHandler);

module.exports = router;
