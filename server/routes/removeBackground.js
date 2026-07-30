const express = require('express');
const router = express.Router();
const { uploadImage } = require('../middleware/upload');
const { removeBackgroundController } = require('../controllers/removeBackgroundController');

router.post('/', uploadImage, removeBackgroundController);

module.exports = router;
