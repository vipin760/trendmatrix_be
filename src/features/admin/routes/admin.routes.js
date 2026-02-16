const express = require("express");
const {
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
} = require("../controllers/admin.controller");
const {
  adminStatsValidator,
  trafficInsightsValidator,
  adminUsersListValidator,
  adminUserBlockValidator,
  adminTrafficActorsListValidator,
  adminTrafficActorBlockValidator,
  blockedClientsListValidator
} = require("../admin.validator");
const { validateRequest } = require("../../../middlewares/validate-request");
const { requireAuth, requireAdmin } = require("../../auth/middlewares/auth.middleware");

const router = express.Router();

router.get("/stats", requireAuth, requireAdmin, adminStatsValidator, validateRequest, getStats);
router.get("/intraday-update-status", requireAuth, requireAdmin, getManualUpdateStatus);
router.post("/intraday-auto-update", requireAuth, requireAdmin, postAutomaticIntradayUpdate);
router.get("/traffic-insights", requireAuth, requireAdmin, trafficInsightsValidator, validateRequest, getTrafficInsightsHandler);
router.get("/visitor-overview", requireAuth, requireAdmin, getVisitorOverviewHandler);
router.get("/traffic-actors", requireAuth, requireAdmin, adminTrafficActorsListValidator, validateRequest, getTrafficActorsHandler);
router.patch("/traffic-actors/:id/block", requireAuth, requireAdmin, adminTrafficActorBlockValidator, validateRequest, patchTrafficActorBlockHandler);
router.get("/blocked-clients", requireAuth, requireAdmin, blockedClientsListValidator, validateRequest, getBlockedClientsHandler);
router.get("/users", requireAuth, requireAdmin, adminUsersListValidator, validateRequest, getUsersHandler);
router.patch("/users/:id/block", requireAuth, requireAdmin, adminUserBlockValidator, validateRequest, patchUserBlockHandler);

module.exports = router;
