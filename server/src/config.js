require('dotenv').config();

const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  tokenHours: Number(process.env.TOKEN_HOURS) || 2,
};
config.isProd = config.nodeEnv === 'production';
config.isTest = config.nodeEnv === 'test';

module.exports = config;
