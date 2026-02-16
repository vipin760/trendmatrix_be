const {
  listPredictions,
  getPredictionById,
  createPrediction,
  updatePredictionById,
  deletePredictionById
} = require("../services/prediction.service");

async function getPredictions(req, res, next) {
  try {
    const result = await listPredictions(req.query, req.user);
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}

async function getPrediction(req, res, next) {
  try {
    const item = await getPredictionById(req.params.id, req.user);
    return res.status(200).json({ item });
  } catch (error) {
    return next(error);
  }
}

async function createPredictionHandler(req, res, next) {
  try {
    const item = await createPrediction(req.body, req.user.id);
    return res.status(201).json({ message: "Prediction created", item });
  } catch (error) {
    return next(error);
  }
}

async function updatePredictionHandler(req, res, next) {
  try {
    const item = await updatePredictionById(req.params.id, req.body, req.user);
    return res.status(200).json({ message: "Prediction updated", item });
  } catch (error) {
    return next(error);
  }
}

async function deletePredictionHandler(req, res, next) {
  try {
    await deletePredictionById(req.params.id, req.user);
    return res.status(200).json({ message: "Prediction deleted" });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getPredictions,
  getPrediction,
  createPredictionHandler,
  updatePredictionHandler,
  deletePredictionHandler
};
