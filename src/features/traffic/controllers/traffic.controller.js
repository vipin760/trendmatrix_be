const { registerTrafficHit } = require("../services/traffic.service");

async function hit(req, res, next) {
  try {
    const payload = await registerTrafficHit(req, req.body);
    return res.status(201).json({ message: "Traffic recorded", item: payload.traffic });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  hit
};
