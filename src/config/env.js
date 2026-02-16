const dotenv = require("dotenv");

dotenv.config();

module.exports = {
  NODE_ENV: process.env.NODE_ENV || "development",
  PORT: Number(process.env.PORT) || 4000,
  MONGODB_URI: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/protrend",
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET || "change_me_access_secret",
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || "change_me_refresh_secret",
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  REFRESH_COOKIE_NAME: process.env.REFRESH_COOKIE_NAME || "refreshToken",
  CORS_ORIGINS: process.env.CORS_ORIGINS || "http://localhost:3000,http://localhost:5173",
  DEFAULT_ADMIN_NAME: process.env.DEFAULT_ADMIN_NAME || "Default Admin",
  DEFAULT_ADMIN_EMAIL: process.env.DEFAULT_ADMIN_EMAIL || "admin@gmail.com",
  DEFAULT_ADMIN_PASSWORD: process.env.DEFAULT_ADMIN_PASSWORD || "admin@123",
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || "",
  OPENAI_MODEL: process.env.OPENAI_MODEL || "gpt-4.1-mini",
  TRAFFIC_HASH_SALT: process.env.TRAFFIC_HASH_SALT || "traffic_salt_change_me",
  TRAFFIC_BURST_THRESHOLD_PER_MIN: Number(process.env.TRAFFIC_BURST_THRESHOLD_PER_MIN) || 80
};
