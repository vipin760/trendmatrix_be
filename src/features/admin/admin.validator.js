const { query, param, body } = require("express-validator");

const adminStatsValidator = [
  query("days")
    .optional()
    .isInt({ min: 1, max: 365 })
    .withMessage("days must be 1-365")
];

const trafficInsightsValidator = [
  query("days")
    .optional()
    .isInt({ min: 1, max: 365 })
    .withMessage("days must be 1-365")
];

const adminUsersListValidator = [
  query("page").optional().isInt({ min: 1 }).withMessage("page must be >= 1"),
  query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("limit must be 1-100"),
  query("search").optional().isString().isLength({ max: 120 }).withMessage("search max length is 120")
];

const adminUserBlockValidator = [
  param("id").isMongoId().withMessage("Invalid user id"),
  body("blocked").isBoolean().withMessage("blocked must be boolean"),
  body("reason").optional().isString().isLength({ max: 500 }).withMessage("reason max length is 500")
];

const adminTrafficActorsListValidator = [
  query("page").optional().isInt({ min: 1 }).withMessage("page must be >= 1"),
  query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("limit must be 1-100"),
  query("days").optional().isInt({ min: 1, max: 365 }).withMessage("days must be 1-365"),
  query("risk").optional().isIn(["all", "low", "medium", "high", "critical"]).withMessage("Invalid risk"),
  query("search").optional().isString().isLength({ max: 120 }).withMessage("search max length is 120")
];

const adminTrafficActorBlockValidator = [
  param("id").isMongoId().withMessage("Invalid actor id"),
  body("blocked").isBoolean().withMessage("blocked must be boolean"),
  body("reason").optional().isString().isLength({ max: 500 }).withMessage("reason max length is 500"),
  body("durationHours").optional().isInt({ min: 1, max: 24 * 365 }).withMessage("durationHours must be 1-8760")
];

const blockedClientsListValidator = [
  query("page").optional().isInt({ min: 1 }).withMessage("page must be >= 1"),
  query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("limit must be 1-100")
];

module.exports = {
  adminStatsValidator,
  trafficInsightsValidator,
  adminUsersListValidator,
  adminUserBlockValidator,
  adminTrafficActorsListValidator,
  adminTrafficActorBlockValidator,
  blockedClientsListValidator
};
