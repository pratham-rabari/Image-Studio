const express = require('express');
const router = express.Router();
const { uploadImage, uploadErrorHandler } = require('../middleware/upload');
const { convertToJpgController } = require('../controllers/convertToJpgController');

router.post('/', uploadImage, convertToJpgController, uploadErrorHandler);

module.exports = router;
