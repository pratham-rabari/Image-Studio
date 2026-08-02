const fs = require('fs');
const fsPromises = fs.promises;
const path = require('path');
const sharp = require('sharp');
const { GoogleGenAI, createPartFromBase64 } = require('@google/genai');

const removeFileSafely = async (filePath) => {
  try {
    await fsPromises.unlink(filePath);
  } catch (cleanupError) {
    if (cleanupError.code !== 'ENOENT') {
      console.error(`Cleanup failed for ${filePath}:`, cleanupError);
    }
  }
};

exports.generateImageDescriptionController = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      error: 'No image uploaded. Please provide an image file.'
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const sourcePath = path.resolve(req.file.path);

  if (!apiKey) {
    await removeFileSafely(sourcePath);
    console.error('GEMINI_API_KEY is not configured.');
    return res.status(500).json({
      success: false,
      error: 'GEMINI_API_KEY is not configured. Please add the Gemini API key to the server environment.'
    });
  }

  try {
    await fsPromises.access(sourcePath);

    const descriptionImageBuffer = await sharp(sourcePath)
      .rotate()
      .resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 75, mozjpeg: true })
      .toBuffer();
    const base64 = descriptionImageBuffer.toString('base64');

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: [
        {
          text: 'Describe the image in natural language using 40 to 80 words. Mention the main subject, important objects, relevant colors, the background, the environment, and any visible actions. Do not invent details that are not clearly visible. Keep the response factual, concise, and easy to read.'
        },
        createPartFromBase64(base64, 'image/jpeg')
      ],
      config: {
        maxOutputTokens: 160,
        temperature: 0.2
      }
    });

    const description = response?.text?.trim();

    if (!description) {
      return res.status(502).json({
        success: false,
        error: 'Gemini returned an empty image description. Please try a different image.'
      });
    }

    return res.status(200).json({
      success: true,
      description
    });
  } catch (error) {
    console.error('Gemini image description generation failed:', error);

    if (error?.code === 'ENOENT') {
      return res.status(500).json({
        success: false,
        error: 'Uploaded image was not saved to disk before description generation.'
      });
    }

    if (error?.message?.includes('API key')) {
      return res.status(500).json({
        success: false,
        error: 'GEMINI_API_KEY is invalid or missing. Please check the server configuration.'
      });
    }

    if (error?.status === 400) {
      return res.status(400).json({
        success: false,
        error: 'Gemini could not process the uploaded image. Please try another image.'
      });
    }

    if (error?.status === 404) {
      return res.status(404).json({
        success: false,
        error: 'The configured Gemini model is unavailable. Please update the backend model selection.'
      });
    }

    if (error?.status === 429) {
      return res.status(429).json({
        success: false,
        error: 'Gemini is temporarily rate-limited. Please try again in a moment.'
      });
    }

    return res.status(500).json({
      success: false,
      error: 'Failed to generate image description due to an unexpected server error.'
    });
  } finally {
    await removeFileSafely(sourcePath);
  }
};
