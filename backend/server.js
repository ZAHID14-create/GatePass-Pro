const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { connectDatabase } = require('./config/db');
const { seedInitialData } = require('./config/seedData');
const { validateEncryptionConfig } = require('./utils/idEncryptionUtil');
const { validateJwtConfig } = require('./utils/jwtUtil');
const gatePassRoutes = require('./routes/gatePassRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);

function parseCorsOrigins() {
  const raw = process.env.CORS_ORIGIN;
  if (!raw || !raw.trim()) {
    return ['http://localhost:5173', 'http://localhost:3000'];
  }
  const origins = raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  if (origins.length === 0) {
    return ['http://localhost:5173', 'http://localhost:3000'];
  }
  return origins.length === 1 ? origins[0] : origins;
}

app.use(
  cors({
    origin: parseCorsOrigins(),
    credentials: true
  })
);
app.use(express.json());

app.use('/api', gatePassRoutes);

// Serve built React frontend if available in ../frontend/dist
const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

async function startServer() {
  validateEncryptionConfig();
  validateJwtConfig();
  await connectDatabase();
  await seedInitialData();

  const port = Number(process.env.PORT) || 5000;
  return new Promise((resolve) => {
    const server = app.listen(port, () => {
      console.log(`[GatePass Pro Backend] Express server listening on http://localhost:${port}`);
      resolve(server);
    });
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('[Startup Failed]', err.message);
    process.exit(1);
  });
}

module.exports = { app, startServer };
