const express = require('express');
require('dotenv').config();
const rateLimit = require('express-rate-limit');
const cors = require('cors');
const helmet = require('helmet');
const { sequelizeInit } = require('../bd/sequelizeInit');

const authRoutes = require('./routes/auth');
const apiRoutes = require('./routes/api');

const PORT = process.env.PORT || 3300;
const app = express();

// Only JSON
app.use(express.json());
app.disable('x-powered-by');
app.use(helmet());

// CORS (if Electron refers to localhost)
app.use(cors({
  origin: '*', // specify exact origin if needed
  methods: ['GET', 'POST'],
  allowedHeaders: ['Authorization', 'Content-Type']
}));

// Rate limiting
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests, slow down.' },
}));

app.use('/auth', authRoutes);
app.use('/api', apiRoutes);

app.get(['/', '/favicon.ico'], (req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

sequelizeInit();

app.listen(PORT, () => {
  console.log(`API Server started on port ${PORT}`);
});
