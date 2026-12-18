const mongoose = require('mongoose');
const config = require('./config');
const { createApp } = require('./app');

async function main() {
  if (!config.mongoUri || !config.jwtSecret) {
    console.error('Missing MONGODB_URI or JWT_SECRET. Copy server/.env.example to server/.env and fill it in.');
    process.exit(1);
  }
  if (config.jwtSecret.length < 32) console.warn('Warning: JWT_SECRET should be at least 32 characters.');
  await mongoose.connect(config.mongoUri);
  createApp().listen(config.port, () => console.log(`RampWise API listening on http://localhost:${config.port}`));
}

main().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
