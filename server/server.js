const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');
const healthRoutes = require('./routes/health');
const uploadRoutes = require('./routes/upload');
const removeBackgroundRoutes = require('./routes/removeBackground');
const convertToJpgRoutes = require('./routes/convertToJpg');
const compressImageRoutes = require('./routes/compressImage');
const generateImageDescriptionRoutes = require('./routes/generateImageDescription');
const generateDescriptionRoutes = require('./routes/generateDescription');
const { requestLogger } = require('./middleware/logger');

dotenv.config({ path: path.resolve(__dirname, '.env') });

const app = express();
app.set('trust proxy', 1);
const port = Number(process.env.PORT) || 4000;

const allowedOrigins = [
    "http://localhost:4200",
    "https://image-studio-pr.netlify.app"
];

app.use(cors({
    origin: function (origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error("Not allowed by CORS"));
        }
    },
    credentials: true
}));
app.use(express.json());
app.use(requestLogger);
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/processed', express.static(path.join(__dirname, 'processed')));

app.use('/api/health', healthRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/remove-background', removeBackgroundRoutes);
app.use('/api/convert-to-jpg', convertToJpgRoutes);
app.use('/api/compress-image', compressImageRoutes);
app.use('/api/generate-image-description', generateImageDescriptionRoutes);
app.use('/api/generate-description', generateDescriptionRoutes);

app.use((req, res) => {
  res.status(404).json({ message: 'Not found' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({
    message: err.message || 'Internal Server Error'
  });
});

const startServer = (selectedPort, retryCount = 0) => {
  const server = app.listen(selectedPort, () => {
    console.log(`Server running on port ${selectedPort}`);
  });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      const fallbackPort = Number(selectedPort) + 1;

      if (retryCount < 10) {
        console.warn(`Port ${selectedPort} is already in use. Retrying on port ${fallbackPort}...`);
        startServer(fallbackPort, retryCount + 1);
        return;
      }

      console.error(`Unable to start the server because ports ${selectedPort} and above are unavailable.`);
      process.exit(1);
    }

    throw error;
  });
};

startServer(port);
