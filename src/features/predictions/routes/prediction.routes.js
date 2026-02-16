const express = require("express");
const {
  getPredictions,
  getPrediction,
  createPredictionHandler,
  updatePredictionHandler,
  deletePredictionHandler
} = require("../controllers/prediction.controller");
const { requireAuth } = require("../../auth/middlewares/auth.middleware");
const { validateRequest } = require("../../../middlewares/validate-request");
const {
  listPredictionsValidator,
  getPredictionByIdValidator,
  createPredictionValidator,
  updatePredictionValidator,
  deletePredictionValidator
} = require("../validators/prediction.validator");

const router = express.Router();

router.get("/", listPredictionsValidator, validateRequest, getPredictions);
router.get("/:id", getPredictionByIdValidator, validateRequest, getPrediction);
router.post("/", requireAuth, createPredictionValidator, validateRequest, createPredictionHandler);
router.put("/:id", requireAuth, updatePredictionValidator, validateRequest, updatePredictionHandler);
router.delete("/:id", requireAuth, deletePredictionValidator, validateRequest, deletePredictionHandler);

module.exports = router;
