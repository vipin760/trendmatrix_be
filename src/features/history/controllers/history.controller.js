const {
  listHistory,
  getHistoryById,
  createHistory,
  updateHistoryById,
  deleteHistoryById,
  getYearlyMovementByHistoryId
} = require("../services/history.service");

async function getHistory(req, res, next) {
  try {
    const result = await listHistory(req.query, req.user);
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}

async function getHistoryItem(req, res, next) {
  try {
    const item = await getHistoryById(req.params.id, req.user);
    return res.status(200).json({ item });
  } catch (error) {
    return next(error);
  }
}

async function createHistoryHandler(req, res, next) {
  try {
    const item = await createHistory(req.body, req.user.id);
    return res.status(201).json({ message: "History created", item });
  } catch (error) {
    return next(error);
  }
}

async function updateHistoryHandler(req, res, next) {
  try {
    const item = await updateHistoryById(req.params.id, req.body, req.user);
    return res.status(200).json({ message: "History updated", item });
  } catch (error) {
    return next(error);
  }
}

async function deleteHistoryHandler(req, res, next) {
  try {
    await deleteHistoryById(req.params.id, req.user);
    return res.status(200).json({ message: "History deleted" });
  } catch (error) {
    return next(error);
  }
}

async function getYearlyMovement(req, res, next) {
  try {
    const result = await getYearlyMovementByHistoryId(req.params.id, req.user);
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getHistory,
  getHistoryItem,
  createHistoryHandler,
  updateHistoryHandler,
  deleteHistoryHandler,
  getYearlyMovement
};
