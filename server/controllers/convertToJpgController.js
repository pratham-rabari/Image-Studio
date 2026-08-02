const fs = require('fs');
const fsPromises = fs.promises;
const path = require('path');
const crypto = require('crypto');
const sharp = require('sharp');

const removeFileSafely = async (filePath, attemptsRemaining = 3) => {
  try {
    await fsPromises.unlink(filePath);
  } catch (cleanupError) {
    if (cleanupError.code === 'ENOENT') {
      return;
    }

    const isTemporaryLock = cleanupError.code === 'EBUSY' || cleanupError.code === 'EPERM';
    if (isTemporaryLock && attemptsRemaining > 0) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      return removeFileSafely(filePath, attemptsRemaining - 1);
    }

    console.error(`Cleanup failed for ${filePath}:`, cleanupError);
  }
};

exports.convertToJpgController = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No image uploaded. Please provide an image file.' });
  }

  const sourcePath = path.resolve(req.file.path);
  const outputDir = path.resolve(__dirname, '..', 'processed');
  const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const outputFilename = `converted-${uniqueSuffix}.jpg`;
  const outputPath = path.join(outputDir, outputFilename);

  try {
    await fsPromises.access(sourcePath);
  } catch (accessError) {
    const message = accessError.code === 'ENOENT'
      ? 'Uploaded image was not saved to disk before conversion.'
      : 'Unable to access the uploaded image file.';

    return res.status(500).json({ error: message });
  }

  try {
    await fsPromises.mkdir(outputDir, { recursive: true });
    await sharp(sourcePath)
      .jpeg({ quality: 90 })
      .toFile(outputPath);

    await removeFileSafely(sourcePath);

    const forwardedProto = req.headers['x-forwarded-proto'];
    const protocol = Array.isArray(forwardedProto)
      ? forwardedProto[0]
      : forwardedProto;

    const secureProtocol = protocol?.split(',')[0].trim() || (req.secure ? 'https' : 'http');
    const host = req.get('host');
    const deployedBaseUrl = process.env.RENDER_EXTERNAL_URL?.replace(/\/$/, '')
      || process.env.BACKEND_URL?.replace(/\/$/, '')
      || `${secureProtocol}://${host}`;

    if (!deployedBaseUrl) {
      await removeFileSafely(outputPath);
      return res.status(500).json({ error: 'Deployed backend URL is not configured for the converted image response.' });
    }

    const url = `${deployedBaseUrl}/processed/${outputFilename}`;

    return res.status(200).json({
      message: 'Image converted to JPG successfully.',
      filename: outputFilename,
      url
    });
  } catch (error) {
    await removeFileSafely(sourcePath);
    await removeFileSafely(outputPath);

    if (error instanceof Error && /unsupported image format|Input file contains unsupported image format/i.test(error.message)) {
      return res.status(400).json({
        error: 'Unsupported image format. Please upload a JPG, PNG, WEBP, BMP, or TIFF image.'
      });
    }

    if (error && typeof error === 'object' && 'code' in error) {
      return res.status(500).json({
        error: 'File system error occurred while converting the image.'
      });
    }

    console.error('JPEG conversion failed:', error);
    return res.status(500).json({ error: 'Image conversion to JPG failed.' });
  }
};
