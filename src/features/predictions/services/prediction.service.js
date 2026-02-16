const mongoose = require("mongoose");
const Prediction = require("../models/prediction.model");
const History = require("../../history/models/history.model");
const { fetchYahooYearlySnapshot } = require("../../history/services/history.service");
const { parsePagination, parseSort } = require("../../../shared/utils/query");
const { normalizeMarket } = require("../../../shared/constants/market");

const LIST_ALLOWED_SORTS = ["createdAt", "updatedAt", "expiresAt", "confidence", "riskReward", "symbol"];

function buildPredictionFilter(query) {
  const filter = {};

  if (query.status) {
    filter.status = query.status;
  }

  if (query.symbol) {
    filter.symbol = query.symbol.toUpperCase();
  }

  if (query.market) {
    filter.market = normalizeMarket(query.market);
  }

  if (query.timeframe) {
    filter.timeframe = query.timeframe;
  }

  if (query.direction) {
    filter.direction = query.direction;
  }

  if (query.today) {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    filter.expiresAt = { $gte: start, $lt: end };
  }

  return filter;
}

async function listPredictions(query, actor) {
  const filter = buildPredictionFilter(query);
  if (actor && actor.role !== "admin") {
    filter.createdBy = actor.id;
  }
  const { page, limit, skip } = parsePagination(query);
  const sort = parseSort(query.sort, LIST_ALLOWED_SORTS, "-createdAt");

  const [items, total] = await Promise.all([
    Prediction.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .select("symbol market timeframe direction confidence entryPrice stopLoss targets status upsideReason reasoning technicalAnalysis technicalPoints analysis indicators riskReward expiresAt createdAt createdBy")
      .populate("createdBy", "name email role")
      .lean(),
    Prediction.countDocuments(filter)
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      pages: Math.max(Math.ceil(total / limit), 1)
    }
  };
}

async function getPredictionById(id, actor) {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error("Prediction not found");
    error.status = 404;
    throw error;
  }

  const filter = { _id: id };
  if (actor && actor.role !== "admin") {
    filter.createdBy = actor.id;
  }

  const item = await Prediction.findOne(filter)
    .select("symbol market timeframe direction confidence entryPrice stopLoss targets status upsideReason reasoning technicalAnalysis technicalPoints analysis indicators riskReward expiresAt createdAt createdBy")
    .populate("createdBy", "name email role")
    .lean();

  if (!item) {
    const error = new Error("Prediction not found");
    error.status = 404;
    throw error;
  }

  return item;
}

async function createPrediction(payload, actorId, options = {}) {
  const createDoc = { ...payload, createdBy: actorId };
  if (options.createdAtOverride instanceof Date && !Number.isNaN(options.createdAtOverride.getTime())) {
    createDoc.createdAt = options.createdAtOverride;
  }
  const prediction = await Prediction.create(createDoc);

  try {
    const openedAt = prediction.createdAt || new Date();
    const closedAt = new Date(openedAt.getTime() + 24 * 60 * 60 * 1000);
    const yearlySnapshot = await fetchYahooYearlySnapshot(prediction.symbol, prediction.market);

    await History.create({
      predictionId: prediction._id,
      symbol: prediction.symbol,
      market: prediction.market,
      timeframe: prediction.timeframe,
      direction: prediction.direction,
      entryPrice: prediction.entryPrice,
      exitPrice: prediction.entryPrice,
      quantity: 1,
      fees: 0,
      strategyTag: "auto-nextday",
      notes: "Auto-created from prediction",
      yearlyMovement: yearlySnapshot.movements,
      yearlySeries: yearlySnapshot.points,
      yahooSymbol: yearlySnapshot.yahooSymbol,
      yearlyFetchedAt: yearlySnapshot.points.length > 0 ? new Date() : null,
      openedAt,
      closedAt,
      createdBy: actorId
    });
  } catch (error) {
    await Prediction.findByIdAndDelete(prediction._id);
    throw error;
  }

  return prediction.toObject();
}

async function updatePredictionById(id, payload, actor) {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error("Prediction not found");
    error.status = 404;
    throw error;
  }

  const filter = { _id: id };
  if (actor?.role !== "admin") {
    filter.createdBy = actor.id;
  }

  const updated = await Prediction.findOneAndUpdate(filter, payload, {
    new: true,
    runValidators: true
  })
    .select("symbol market timeframe direction confidence entryPrice stopLoss targets status upsideReason reasoning technicalAnalysis technicalPoints analysis indicators riskReward expiresAt createdAt updatedAt createdBy")
    .populate("createdBy", "name email role")
    .lean();

  if (!updated) {
    const error = new Error("Prediction not found");
    error.status = 404;
    throw error;
  }

  return updated;
}

async function deletePredictionById(id, actor) {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error("Prediction not found");
    error.status = 404;
    throw error;
  }

  const filter = { _id: id };
  if (actor?.role !== "admin") {
    filter.createdBy = actor.id;
  }

  const deleted = await Prediction.findOneAndDelete(filter).lean();

  if (!deleted) {
    const error = new Error("Prediction not found");
    error.status = 404;
    throw error;
  }
}

module.exports = {
  listPredictions,
  getPredictionById,
  createPrediction,
  updatePredictionById,
  deletePredictionById
};
