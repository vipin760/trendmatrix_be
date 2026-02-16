const {
  getAdminStats,
  getManualIntradayUpdateStatus,
  runAutomaticIntradayUpdate,
  getTrafficInsights,
  listUsers,
  setUserBlockedStatus,
  listTrafficActors,
  setTrafficActorBlockedStatus,
  listBlockedClients,
  getVisitorOverview
} = require("../services/admin.service");

async function getStats(req, res, next) {
  try {
    const days = Number(req.query.days) || 30;
    const stats = await getAdminStats(days);
    return res.status(200).json(stats);
  } catch (error) {
    return next(error);
  }
}

async function getManualUpdateStatus(req, res, next) {
  try {
    const payload = await getManualIntradayUpdateStatus();
    return res.status(200).json(payload);
  } catch (error) {
    return next(error);
  }
}

async function postAutomaticIntradayUpdate(req, res, next) {
  try {
    const payload = await runAutomaticIntradayUpdate(req.user.id);
    return res.status(200).json(payload);
  } catch (error) {
    return next(error);
  }
}

async function getTrafficInsightsHandler(req, res, next) {
  try {
    const days = Number(req.query.days) || 30;
    const payload = await getTrafficInsights(days);
    return res.status(200).json(payload);
  } catch (error) {
    return next(error);
  }
}

async function getUsersHandler(req, res, next) {
  try {
    const payload = await listUsers(req.query);
    return res.status(200).json(payload);
  } catch (error) {
    return next(error);
  }
}

async function patchUserBlockHandler(req, res, next) {
  try {
    const blocked = Boolean(req.body.blocked);
    const payload = await setUserBlockedStatus(req.params.id, blocked, req.body.reason, req.user);
    return res.status(200).json({ message: blocked ? "User blocked" : "User unblocked", item: payload });
  } catch (error) {
    return next(error);
  }
}

async function getTrafficActorsHandler(req, res, next) {
  try {
    const payload = await listTrafficActors(req.query);
    return res.status(200).json(payload);
  } catch (error) {
    return next(error);
  }
}

async function patchTrafficActorBlockHandler(req, res, next) {
  try {
    const blocked = Boolean(req.body.blocked);
    const payload = await setTrafficActorBlockedStatus(
      req.params.id,
      blocked,
      req.body.reason,
      req.body.durationHours,
      req.user
    );
    return res.status(200).json({ message: blocked ? "Client blocked" : "Client unblocked", item: payload });
  } catch (error) {
    return next(error);
  }
}

async function getBlockedClientsHandler(req, res, next) {
  try {
    const payload = await listBlockedClients(req.query);
    return res.status(200).json(payload);
  } catch (error) {
    return next(error);
  }
}

async function getVisitorOverviewHandler(req, res, next) {
  try {
    const payload = await getVisitorOverview();
    return res.status(200).json(payload);
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getStats,
  getManualUpdateStatus,
  postAutomaticIntradayUpdate,
  getTrafficInsightsHandler,
  getUsersHandler,
  patchUserBlockHandler,
  getTrafficActorsHandler,
  patchTrafficActorBlockHandler,
  getBlockedClientsHandler,
  getVisitorOverviewHandler
};
