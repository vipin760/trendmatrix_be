const express = require("express");
const { hit } = require("../controllers/traffic.controller");
const { trafficHitValidator } = require("../validators/traffic.validator");
const { validateRequest } = require("../../../middlewares/validate-request");

const router = express.Router();

router.post("/hit", trafficHitValidator, validateRequest, hit);

module.exports = router;