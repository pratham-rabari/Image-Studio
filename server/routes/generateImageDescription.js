const express = require('express');
const router = express.Router();
const { uploadImage, uploadErrorHandler } = require('../middleware/upload');
const { generateImageDescriptionController } = require('../controllers/generateImageDescriptionController');

router.post('/', uploadImage, generateImageDescriptionController, uploadErrorHandler);

module.exports = router;
