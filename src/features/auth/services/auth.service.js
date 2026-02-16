const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

const {
  JWT_ACCESS_SECRET,
  JWT_REFRESH_SECRET,
  JWT_ACCESS_EXPIRES_IN,
  JWT_REFRESH_EXPIRES_IN
} = require("../../../config/env");

const User = require("../models/user.model");

function signAccessToken(userId) {
  return jwt.sign({ sub: userId, type: "access" }, JWT_ACCESS_SECRET, {
    expiresIn: JWT_ACCESS_EXPIRES_IN
  });
}

function signRefreshToken(userId) {
  return jwt.sign({ sub: userId, type: "refresh" }, JWT_REFRESH_SECRET, {
    expiresIn: JWT_REFRESH_EXPIRES_IN
  });
}

function decodeRefreshToken(token) {
  return jwt.verify(token, JWT_REFRESH_SECRET);
}

async function createUser({ name, email, password }) {
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail });

  if (existing) {
    const error = new Error("Email already in use");
    error.status = 409;
    throw error;
  }

  const user = await User.create({ name, email: normalizedEmail, password });
  return user;
}

async function ensureDefaultAdmin({ name, email, password }) {
  const normalizedEmail = email.toLowerCase().trim();
  let user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    user = await User.create({
      name,
      email: normalizedEmail,
      password,
      role: "admin"
    });

    return { created: true, promoted: false, user };
  }

  if (user.role !== "admin") {
    user.role = "admin";
    await user.save();
    return { created: false, promoted: true, user };
  }

  return { created: false, promoted: false, user };
}

async function validateCredentials({ email, password }) {
  const user = await User.findOne({ email }).select("+password +refreshTokenHash isBlocked blockedReason");

  if (!user) {
    const error = new Error("Invalid email or password");
    error.status = 401;
    throw error;
  }

  const validPassword = await user.isPasswordValid(password);

  if (!validPassword) {
    const error = new Error("Invalid email or password");
    error.status = 401;
    throw error;
  }

  if (user.isBlocked) {
    const error = new Error(user.blockedReason || "Your account is blocked. Contact admin.");
    error.status = 403;
    throw error;
  }

  return user;
}

async function issueTokens(userId) {
  const accessToken = signAccessToken(userId);
  const refreshToken = signRefreshToken(userId);
  const refreshTokenHash = await bcrypt.hash(refreshToken, 12);

  await User.findByIdAndUpdate(userId, { refreshTokenHash });

  return { accessToken, refreshToken };
}

async function rotateRefreshToken(refreshToken) {
  const payload = decodeRefreshToken(refreshToken);

  if (payload.type !== "refresh") {
    const error = new Error("Invalid token type");
    error.status = 401;
    throw error;
  }

  const user = await User.findById(payload.sub).select("+refreshTokenHash isBlocked blockedReason");

  if (!user || !user.refreshTokenHash) {
    const error = new Error("Invalid refresh token");
    error.status = 401;
    throw error;
  }

  const isMatch = await bcrypt.compare(refreshToken, user.refreshTokenHash);

  if (!isMatch) {
    const error = new Error("Invalid refresh token");
    error.status = 401;
    throw error;
  }

  if (user.isBlocked) {
    const error = new Error(user.blockedReason || "Your account is blocked. Contact admin.");
    error.status = 403;
    throw error;
  }

  return issueTokens(user.id);
}

async function clearRefreshToken(userId) {
  await User.findByIdAndUpdate(userId, { refreshTokenHash: null });
}

module.exports = {
  createUser,
  validateCredentials,
  issueTokens,
  rotateRefreshToken,
  clearRefreshToken,
  decodeRefreshToken,
  ensureDefaultAdmin
};
