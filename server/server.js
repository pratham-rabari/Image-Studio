const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');
const healthRoutes = require('./routes/health');
const uploadRoutes = require('./routes/upload');
const removeBackgroundRoutes = require('./routes/removeBackground');
const { requestLogger } = require('./middleware/logger');

dotenv.config();

const app = express();
const port = process.env.PORT || 4000;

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

app.use('/api/health', healthRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/remove-background', removeBackgroundRoutes);

app.use((req, res) => {
  res.status(404).json({ message: 'Not found' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({
    message: err.message || 'Internal Server Error'
  });
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
