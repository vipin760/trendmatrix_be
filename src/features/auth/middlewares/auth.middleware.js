const jwt = require("jsonwebtoken");
const { JWT_ACCESS_SECRET } = require("../../../config/env");
const User = require("../models/user.model");

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Access token missing" });
    }

    const token = authHeader.split(" ")[1];
    const payload = jwt.verify(token, JWT_ACCESS_SECRET);

    if (payload.type !== "access") {
      return res.status(401).json({ message: "Invalid token type" });
    }

    const user = await User.findById(payload.sub).select("name email role isBlocked blockedReason");

    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    if (user.isBlocked) {
      return res.status(403).json({ message: user.blockedReason || "Account is blocked" });
    }

    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired access token" });
  }
}

module.exports = {
  requireAuth,
  requireAdmin(req, res, next) {
    if (!req.user || req.user.role !== "admin") {
      return res.status(403).json({ message: "Admin access required" });
    }

    return next();
  }
};
