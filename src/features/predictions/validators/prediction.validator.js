const { body, query, param } = require("express-validator");
const { ALLOWED_MARKETS, normalizeMarket } = require("../../../shared/constants/market");

const allowedStatuses = ["active", "hit", "stopped", "expired", "cancelled"];

const listPredictionsValidator = [
  query("page").optional().isInt({ min: 1 }).withMessage("page must be >= 1"),
  query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("limit must be 1-100"),
  query("status").optional().isIn(allowedStatuses).withMessage("Invalid status"),
  query("symbol").optional().isString().trim().isLength({ min: 2, max: 20 }),
  query("market").optional().customSanitizer(normalizeMarket).isIn(ALLOWED_MARKETS),
  query("timeframe").optional().isIn(["1m", "5m", "15m", "1h", "4h", "1d", "1w"]),
  query("direction").optional().isIn(["long", "short"]),
  query("today").optional().isBoolean().toBoolean(),
  query("sort").optional().isString().trim().isLength({ min: 1, max: 100 })
];

const predictionBodyRules = [
  body("symbol").trim().notEmpty().withMessage("symbol is required").isLength({ min: 2, max: 20 }),
  body("market").optional().customSanitizer(normalizeMarket).isIn(ALLOWED_MARKETS),
  body("timeframe").notEmpty().withMessage("timeframe is required").isIn(["1m", "5m", "15m", "1h", "4h", "1d", "1w"]),
  body("direction").notEmpty().withMessage("direction is required").isIn(["long", "short"]),
  body("confidence").isFloat({ min: 0, max: 100 }).withMessage("confidence must be 0-100"),
  body("entryPrice").isFloat({ min: 0 }).withMessage("entryPrice must be >= 0"),
  body("stopLoss").isFloat({ min: 0 }).withMessage("stopLoss must be >= 0"),
  body("targets").isArray({ min: 1 }).withMessage("targets must be a non-empty array"),
  body("targets.*.price").isFloat({ min: 0 }).withMessage("target price must be >= 0"),
  body("upsideReason").optional().isLength({ max: 1000 }).withMessage("upsideReason max length is 1000"),
  body("reasoning").optional().isLength({ max: 2000 }),
  body("technicalAnalysis").optional().isString().isLength({ max: 5000 }),
  body("technicalPoints").optional().isArray({ max: 50 }).withMessage("technicalPoints must be an array"),
  body("technicalPoints.*").optional().isString().isLength({ max: 300 }).withMessage("technical point max length is 300"),
  body("status").optional().isIn(allowedStatuses),
  body("expiresAt")
    .optional()
    .custom((value) => {
      const parsed = new Date(String(value));
      return !Number.isNaN(parsed.getTime());
    })
    .withMessage("expiresAt must be a valid date")
    .customSanitizer((value) => {
      const parsed = new Date(String(value));
      return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
    })
];

const createPredictionValidator = [...predictionBodyRules];

const updatePredictionValidator = [
  param("id").isMongoId().withMessage("Invalid id"),
  ...predictionBodyRules.map((rule) => rule.optional())
];

const deletePredictionValidator = [
  param("id").isMongoId().withMessage("Invalid id")
];

const getPredictionByIdValidator = [
  param("id").isMongoId().withMessage("Invalid id")
];

module.exports = {
  listPredictionsValidator,
  createPredictionValidator,
  updatePredictionValidator,
  deletePredictionValidator,
  getPredictionByIdValidator
};
