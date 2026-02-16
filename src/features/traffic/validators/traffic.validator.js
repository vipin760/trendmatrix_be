const { body } = require("express-validator");

const trafficHitValidator = [
  body("route")
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage("route must be 1-200 characters"),
  body("method")
    .optional()
    .isString()
    .trim()
    .isLength({ min: 3, max: 10 })
    .withMessage("method must be 3-10 characters"),
  body("visitorId")
    .optional()
    .isString()
    .trim()
    .isLength({ min: 4, max: 120 })
    .withMessage("visitorId must be 4-120 characters")
];

module.exports = {
  trafficHitValidator
};