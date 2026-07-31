const fs = require('fs');
const fsPromises = fs.promises;
const path = require('path');
const axios = require('axios');
const FormData = require('form-data');

const removeFileSafely = async (filePath) => {
  try {
    await fsPromises.unlink(filePath);
  } catch (cleanupError) {
    if (cleanupError.code !== 'ENOENT') {
      console.error(`Cleanup failed for ${filePath}:`, cleanupError);
    }
  }
};

exports.removeBackgroundController = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No image uploaded. Please provide an image file.' });
  }

  const apiKey = process.env.REMOVE_BG_API_KEY;
  if (!apiKey) {
    await removeFileSafely(req.file.path);
    return res.status(500).json({ error: 'REMOVE_BG_API_KEY is not configured.' });
  }

  const sourcePath = path.resolve(req.file.path);
  const outputDir = path.resolve(__dirname, '..', 'uploads');
  const outputFilename = `removed-${path.basename(req.file.filename, path.extname(req.file.filename))}.png`;
  const outputPath = path.join(outputDir, outputFilename);

  console.log('Uploaded file path:', sourcePath);
  console.log('Uploaded file exists before read:', fs.existsSync(sourcePath));

  if (!fs.existsSync(sourcePath)) {
    return res.status(500).json({ error: 'Uploaded file was not written to disk before background removal.' });
  }

  await fsPromises.mkdir(outputDir, { recursive: true });

  const form = new FormData();
  form.append('image_file', fs.createReadStream(sourcePath));
  form.append('format', 'png');

  try {
    const response = await axios({
      method: 'post',
      url: 'https://api.remove.bg/v1.0/removebg',
      data: form,
      responseType: 'arraybuffer',
      headers: {
        ...form.getHeaders(),
        'X-Api-Key': apiKey
      },
      maxBodyLength: Infinity,
      maxContentLength: Infinity
    });

    if (response.status !== 200) {
      await removeFileSafely(sourcePath);
      return res.status(response.status).json({ error: 'Background removal service returned an unexpected response.' });
    }

    await fsPromises.writeFile(outputPath, response.data);
    await removeFileSafely(sourcePath);

    const forwardedProto = req.headers['x-forwarded-proto'];
    const protocol = Array.isArray(forwardedProto)
      ? forwardedProto[0]
      : forwardedProto;

    const secureProtocol = protocol?.split(',')[0].trim() || (req.secure ? 'https' : 'http');
    const host = req.get('host');
    const renderOrigin = process.env.RENDER_EXTERNAL_URL?.replace(/\/$/, '');
    const baseUrl = renderOrigin || `${secureProtocol}://${host}`;
    const url = `${baseUrl}/uploads/${outputFilename}`;

    return res.status(200).json({
      message: 'Background removed successfully.',
      filename: outputFilename,
      url
    });
  } catch (err) {
    await removeFileSafely(sourcePath);

    if (err.response && err.response.data) {
      let message = 'Remove.bg API error.';
      const data = err.response.data;

      if (data.errors && Array.isArray(data.errors) && data.errors.length > 0) {
        message = data.errors[0].title || data.errors[0].detail || message;
      }

      return res.status(err.response.status || 502).json({ error: message });
    }

    return res.status(500).json({ error: 'Background removal failed.' });
  }
};
