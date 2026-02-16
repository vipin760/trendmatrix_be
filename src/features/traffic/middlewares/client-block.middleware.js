const BlockedClient = require("../models/blocked-client.model");
const { buildClientIdentity } = require("../services/traffic.service");

async function blockIfClientBlocked(req, res, next) {
  try {
    if (req.path === "/health") return next();

    const identity = buildClientIdentity(req);
    const now = new Date();

    const blocked = await BlockedClient.findOne({
      active: true,
      $and: [
        { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
        {
          $or: [
            { type: "ipHash", value: identity.ipHash },
            { type: "fingerprint", value: identity.fingerprint }
          ]
        }
      ]
    })
      .select("reason")
      .lean();

    if (blocked) {
      return res.status(403).json({ message: blocked.reason || "Client blocked by admin policy" });
    }

    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  blockIfClientBlocked
};
