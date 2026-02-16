const express = require("express");
const {
  getHistory,
  getHistoryItem,
  getYearlyMovement,
  createHistoryHandler,
  updateHistoryHandler,
  deleteHistoryHandler
} = require("../controllers/history.controller");
const { requireAuth } = require("../../auth/middlewares/auth.middleware");
const { validateRequest } = require("../../../middlewares/validate-request");
const {
  listHistoryValidator,
  getHistoryByIdValidator,
  createHistoryValidator,
  updateHistoryValidator,
  deleteHistoryValidator
} = require("../validators/history.validator");

const router = express.Router();

router.get("/", listHistoryValidator, validateRequest, getHistory);
router.get("/:id", getHistoryByIdValidator, validateRequest, getHistoryItem);
router.get("/:id/yearly-movement", getHistoryByIdValidator, validateRequest, getYearlyMovement);
router.post("/", requireAuth, createHistoryValidator, validateRequest, createHistoryHandler);
router.put("/:id", requireAuth, updateHistoryValidator, validateRequest, updateHistoryHandler);
router.delete("/:id", requireAuth, deleteHistoryValidator, validateRequest, deleteHistoryHandler);

module.exports = router;
