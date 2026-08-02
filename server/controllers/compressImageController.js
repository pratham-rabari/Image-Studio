const fs = require('fs');
const fsPromises = fs.promises;
const path = require('path');
const crypto = require('crypto');
const sharp = require('sharp');

const removeFileSafely = async (filePath) => {
  try {
    await fsPromises.unlink(filePath);
  } catch (cleanupError) {
    if (cleanupError.code !== 'ENOENT') {
      console.error(`Cleanup failed for ${filePath}:`, cleanupError);
    }
  }
};

const getOutputConfiguration = (format) => {
  switch (format) {
    case 'jpeg':
      return { extension: 'jpg', options: { jpeg: { quality: 80, mozjpeg: true } } };
    case 'png':
      return { extension: 'png', options: { png: { compressionLevel: 9, quality: 80 } } };
    case 'webp':
      return { extension: 'webp', options: { webp: { quality: 80 } } };
    case 'tiff':
      return { extension: 'tiff', options: { tiff: { compression: 'lzw', quality: 80 } } };
    default:
      return { extension: 'webp', options: { webp: { quality: 80 } } };
  }
};

exports.compressImageController = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No image uploaded. Please provide an image file.' });
  }

  const sourcePath = path.resolve(req.file.path);
  const outputDir = path.resolve(__dirname, '..', 'processed');
  let outputPath;

  try {
    const image = sharp(sourcePath);
    const metadata = await image.metadata();
    const { extension, options } = getOutputConfiguration(metadata.format);
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    let outputFilename = `compressed-${uniqueSuffix}.${extension}`;
    outputPath = path.join(outputDir, outputFilename);

    await fsPromises.mkdir(outputDir, { recursive: true });
    await image.toFormat(Object.keys(options)[0], Object.values(options)[0]).toFile(outputPath);

    const [originalStats, initialCompressedStats] = await Promise.all([
      fsPromises.stat(sourcePath),
      fsPromises.stat(outputPath)
    ]);

    let compressedStats = initialCompressedStats;

    if (compressedStats.size >= originalStats.size) {
      const fallbackFilename = `compressed-${uniqueSuffix}-fallback.webp`;
      const fallbackPath = path.join(outputDir, fallbackFilename);

      await sharp(sourcePath)
        .webp({ quality: 65, effort: 6 })
        .toFile(fallbackPath);

      const fallbackStats = await fsPromises.stat(fallbackPath);

      if (fallbackStats.size < compressedStats.size) {
        await removeFileSafely(outputPath);
        outputFilename = fallbackFilename;
        outputPath = fallbackPath;
        compressedStats = fallbackStats;
      } else {
        await removeFileSafely(fallbackPath);
      }
    }

    if (compressedStats.size >= originalStats.size) {
      await removeFileSafely(outputPath);
      await removeFileSafely(sourcePath);
      return res.status(422).json({
        error: 'This image is already optimized and could not be reduced without lowering its quality further.'
      });
    }

    await removeFileSafely(sourcePath);

    const compressionPercentage = originalStats.size > 0
      ? Number((((originalStats.size - compressedStats.size) / originalStats.size) * 100).toFixed(2))
      : 0;

    const forwardedProto = req.headers['x-forwarded-proto'];
    const protocol = Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto;
    const secureProtocol = protocol?.split(',')[0].trim() || (req.secure ? 'https' : 'http');
    const host = req.get('host');
    const deployedBaseUrl = process.env.RENDER_EXTERNAL_URL?.replace(/\/$/, '')
      || process.env.BACKEND_URL?.replace(/\/$/, '')
      || `${secureProtocol}://${host}`;

    if (!deployedBaseUrl) {
      await removeFileSafely(outputPath);
      return res.status(500).json({ error: 'Deployed backend URL is not configured for the compressed image response.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Image compressed successfully.',
      filename: outputFilename,
      url: `${deployedBaseUrl}/processed/${outputFilename}`,
      originalSize: originalStats.size,
      compressedSize: compressedStats.size,
      compressionPercentage
    });
  } catch (error) {
    await removeFileSafely(sourcePath);
    if (outputPath) {
      await removeFileSafely(outputPath);
    }

    if (error instanceof Error && /unsupported image format|Input file contains unsupported image format/i.test(error.message)) {
      return res.status(400).json({
        error: 'Unsupported image format. Please upload a JPG, PNG, WEBP, BMP, or TIFF image.'
      });
    }

    console.error('Image compression failed:', error);
    return res.status(500).json({ error: 'Image compression failed.' });
  }
};
