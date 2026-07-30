exports.uploadController = (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded. Please provide an image file.' });
  }

  res.status(200).json({
    message: 'Image uploaded successfully.',
    filename: req.file.filename,
    path: req.file.path
  });
};
