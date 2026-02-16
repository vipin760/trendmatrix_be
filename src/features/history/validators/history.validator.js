const { body, query, param } = require("express-validator");
const { ALLOWED_MARKETS, normalizeMarket } = require("../../../shared/constants/market");

const listHistoryValidator = [
  query("page").optional().isInt({ min: 1 }).withMessage("page must be >= 1"),
  query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("limit must be 1-100"),
  query("symbol").optional().isString().trim().isLength({ min: 2, max: 20 }),
  query("market").optional().customSanitizer(normalizeMarket).isIn(ALLOWED_MARKETS),
  query("timeframe").optional().isIn(["1m", "5m", "15m", "1h", "4h", "1d", "1w"]),
  query("direction").optional().isIn(["long", "short"]),
  query("outcome").optional().isIn(["win", "loss", "breakeven"]),
  query("strategyTag").optional().isString().trim().isLength({ min: 1, max: 120 }),
  query("sort").optional().isString().trim().isLength({ min: 1, max: 100 })
];

const historyBodyRules = [
  body("predictionId").optional().isMongoId().withMessage("predictionId must be valid id"),
  body("symbol").trim().notEmpty().withMessage("symbol is required").isLength({ min: 2, max: 20 }),
  body("market").optional().customSanitizer(normalizeMarket).isIn(ALLOWED_MARKETS),
  body("timeframe").notEmpty().withMessage("timeframe is required").isIn(["1m", "5m", "15m", "1h", "4h", "1d", "1w"]),
  body("direction").notEmpty().withMessage("direction is required").isIn(["long", "short"]),
  body("entryPrice").isFloat({ min: 0 }).withMessage("entryPrice must be >= 0"),
  body("exitPrice").isFloat({ min: 0 }).withMessage("exitPrice must be >= 0"),
  body("quantity").isFloat({ min: 0.000001 }).withMessage("quantity must be > 0"),
  body("fees").optional().isFloat({ min: 0 }).withMessage("fees must be >= 0"),
  body("strategyTag").optional().isLength({ max: 120 }),
  body("notes").optional().isLength({ max: 2000 }),
  body("moveReason").optional().isString().isLength({ max: 500 }),
  body("technicalAnalysis").optional().isString().isLength({ max: 5000 }),
  body("technicalPoints").optional().isArray({ max: 50 }),
  body("technicalPoints.*").optional().isString().isLength({ max: 300 }),
  body("latestNews").optional().isArray({ max: 50 }),
  body("latestNews.*").optional().isString().isLength({ max: 300 }),
  body("yearlyMovement").optional().isArray({ max: 50 }),
  body("yearlyMovement.*").optional().isString().isLength({ max: 300 }),
  body("chartImageUrl").optional().isString().isLength({ max: 500 }),
  body("openedAt").isISO8601().withMessage("openedAt must be ISO date"),
  body("closedAt").isISO8601().withMessage("closedAt must be ISO date")
];

const createHistoryValidator = [...historyBodyRules];

const updateHistoryValidator = [
  param("id").isMongoId().withMessage("Invalid id"),
  ...historyBodyRules.map((rule) => rule.optional())
];

const deleteHistoryValidator = [
  param("id").isMongoId().withMessage("Invalid id")
];

const getHistoryByIdValidator = [
  param("id").isMongoId().withMessage("Invalid id")
];

module.exports = {
  listHistoryValidator,
  createHistoryValidator,
  updateHistoryValidator,
  deleteHistoryValidator,
  getHistoryByIdValidator
};
