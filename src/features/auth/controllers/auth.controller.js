const {
  NODE_ENV,
  REFRESH_COOKIE_NAME,
  JWT_REFRESH_EXPIRES_IN,
  DEFAULT_ADMIN_NAME,
  DEFAULT_ADMIN_EMAIL,
  DEFAULT_ADMIN_PASSWORD
} = require("../../../config/env");
const {
  createUser,
  validateCredentials,
  issueTokens,
  rotateRefreshToken,
  clearRefreshToken,
  decodeRefreshToken,
  ensureDefaultAdmin
} = require("../services/auth.service");

function refreshTokenMaxAgeMs() {
  const unit = JWT_REFRESH_EXPIRES_IN.slice(-1);
  const value = Number(JWT_REFRESH_EXPIRES_IN.slice(0, -1));

  if (!value || Number.isNaN(value)) {
    return 7 * 24 * 60 * 60 * 1000;
  }

  if (unit === "d") {
    return value * 24 * 60 * 60 * 1000;
  }

  if (unit === "h") {
    return value * 60 * 60 * 1000;
  }

  if (unit === "m") {
    return value * 60 * 1000;
  }

  return 7 * 24 * 60 * 60 * 1000;
}

function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: NODE_ENV === "production",
    sameSite: "strict",
    maxAge: refreshTokenMaxAgeMs(),
    path: "/api/auth"
  });
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/auth"
  });
}

async function register(req, res, next) {
  try {
    const user = await createUser(req.body);
    const { accessToken, refreshToken } = await issueTokens(user.id);

    setRefreshCookie(res, refreshToken);

    return res.status(201).json({
      message: "User registered successfully",
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const user = await validateCredentials(req.body);
    const { accessToken, refreshToken } = await issueTokens(user.id);

    setRefreshCookie(res, refreshToken);

    return res.status(200).json({
      message: "Login successful",
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    return next(error);
  }
}

async function refresh(req, res, next) {
  try {
    const token = req.cookies[REFRESH_COOKIE_NAME];

    if (!token) {
      return res.status(401).json({ message: "Refresh token missing" });
    }

    const { accessToken, refreshToken } = await rotateRefreshToken(token);

    setRefreshCookie(res, refreshToken);

    return res.status(200).json({
      message: "Token refreshed",
      accessToken
    });
  } catch (error) {
    return next(error);
  }
}

async function logout(req, res, next) {
  try {
    const token = req.cookies[REFRESH_COOKIE_NAME];

    if (token) {
      try {
        const payload = decodeRefreshToken(token);
        await clearRefreshToken(payload.sub);
      } catch (err) {
      }
    }

    clearRefreshCookie(res);

    return res.status(200).json({ message: "Logged out" });
  } catch (error) {
    return next(error);
  }
}

function me(req, res) {
  return res.status(200).json({
    message: "Token is valid",
    user: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role
    }
  });
}

async function createDefaultAdmin(req, res, next) {
  try {
    const result = await ensureDefaultAdmin({
      name: DEFAULT_ADMIN_NAME,
      email: DEFAULT_ADMIN_EMAIL,
      password: DEFAULT_ADMIN_PASSWORD
    });

    const message = result.created
      ? "Default admin created"
      : result.promoted
        ? "Existing user promoted to admin"
        : "Default admin already exists";

    return res.status(200).json({
      message,
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        role: result.user.role
      }
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  me,
  createDefaultAdmin
};
