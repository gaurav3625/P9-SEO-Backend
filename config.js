require('dotenv').config();

module.exports = {
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGO_URI,
  corsOrigin: process.env.CORS_ORIGIN,
  logLevel: process.env.LOG_LEVEL || 'info',
  env: process.env.NODE_ENV || 'development',
  cronSchedule: process.env.CRON_SCHEDULE || '0 9 * * 0' // every Sunday at 9AM
  //Format: minute hour day-of-month month day-of-week
};
