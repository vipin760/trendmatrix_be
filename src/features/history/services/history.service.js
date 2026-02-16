const mongoose = require("mongoose");
const History = require("../models/history.model");
const { parsePagination, parseSort } = require("../../../shared/utils/query");
const { normalizeMarket } = require("../../../shared/constants/market");

const LIST_ALLOWED_SORTS = ["createdAt", "closedAt", "pnlAmount", "pnlPercent", "symbol"];

function buildHistoryFilter(query) {
  const filter = {};

  if (query.symbol) {
    filter.symbol = query.symbol.toUpperCase();
  }

  if (query.outcome) {
    filter.outcome = query.outcome;
  }

  if (query.strategyTag) {
    filter.strategyTag = query.strategyTag;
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

  return filter;
}

async function listHistory(query, actor) {
  const filter = buildHistoryFilter(query);
  if (actor && actor.role !== "admin") {
    filter.createdBy = actor.id;
  }
  const { page, limit, skip } = parsePagination(query);
  const sort = parseSort(query.sort, LIST_ALLOWED_SORTS, "-closedAt");

  const [items, total] = await Promise.all([
    History.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .select("predictionId symbol market timeframe direction entryPrice exitPrice quantity fees pnlAmount pnlPercent outcome strategyTag notes moveReason technicalAnalysis technicalPoints latestNews yearlyMovement yearlySeries yahooSymbol yearlyFetchedAt chartImageUrl openedAt closedAt createdAt updatedAt createdBy")
      .populate("createdBy", "name email role")
      .populate("predictionId", "symbol market timeframe direction confidence entryPrice stopLoss targets status upsideReason reasoning technicalAnalysis technicalPoints indicators expiresAt riskReward createdAt createdBy")
      .lean(),
    History.countDocuments(filter)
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

async function getHistoryById(id, actor) {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error("History record not found");
    error.status = 404;
    throw error;
  }

  const filter = { _id: id };
  if (actor && actor.role !== "admin") {
    filter.createdBy = actor.id;
  }

  const item = await History.findOne(filter)
    .select("predictionId symbol market timeframe direction entryPrice exitPrice quantity fees pnlAmount pnlPercent outcome strategyTag notes moveReason technicalAnalysis technicalPoints latestNews yearlyMovement yearlySeries yahooSymbol yearlyFetchedAt chartImageUrl openedAt closedAt createdAt updatedAt createdBy")
    .populate("createdBy", "name email role")
    .populate("predictionId", "symbol market timeframe direction confidence entryPrice stopLoss targets status upsideReason reasoning technicalAnalysis technicalPoints indicators expiresAt riskReward createdAt createdBy")
    .lean();

  if (!item) {
    const error = new Error("History record not found");
    error.status = 404;
    throw error;
  }

  return item;
}

async function createHistory(payload, actorId) {
  const yearlySnapshot = await fetchYahooYearlySnapshot(payload.symbol, payload.market);
  const record = await History.create({
    ...payload,
    yearlyMovement: yearlySnapshot.movements.length > 0 ? yearlySnapshot.movements : payload.yearlyMovement,
    yearlySeries: yearlySnapshot.points,
    yahooSymbol: yearlySnapshot.yahooSymbol,
    yearlyFetchedAt: yearlySnapshot.points.length > 0 ? new Date() : null,
    createdBy: actorId
  });
  return record.toObject();
}

async function updateHistoryById(id, payload, actor) {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error("History record not found");
    error.status = 404;
    throw error;
  }

  const filter = { _id: id };
  if (actor?.role !== "admin") {
    filter.createdBy = actor.id;
  }

  const updated = await History.findOneAndUpdate(filter, payload, {
    new: true,
    runValidators: true
  })
    .populate("createdBy", "name email role")
    .populate("predictionId", "symbol timeframe direction status")
    .lean();

  if (!updated) {
    const error = new Error("History record not found");
    error.status = 404;
    throw error;
  }

  return updated;
}

async function deleteHistoryById(id, actor) {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error("History record not found");
    error.status = 404;
    throw error;
  }

  const filter = { _id: id };
  if (actor?.role !== "admin") {
    filter.createdBy = actor.id;
  }

  const deleted = await History.findOneAndDelete(filter).lean();

  if (!deleted) {
    const error = new Error("History record not found");
    error.status = 404;
    throw error;
  }
}

function resolveYahooSymbol(symbol, market) {
  const clean = String(symbol || "").trim().toUpperCase();
  if (!clean) return "";
  if (market === "stocks") return `${clean}.NS`;
  return clean;
}

function toNum(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function buildYearlyMovementSummary(points) {
  if (!Array.isArray(points) || points.length < 2) {
    return {
      movements: [],
      stats: null
    };
  }

  const first = points[0];
  const last = points[points.length - 1];
  const closes = points.map((p) => p.close);
  const low = Math.min(...closes);
  const high = Math.max(...closes);
  const change = last.close - first.close;
  const changePct = first.close ? (change / first.close) * 100 : 0;
  const volatilityPct = first.close ? ((high - low) / first.close) * 100 : 0;

  const trend = changePct > 0 ? "uptrend" : changePct < 0 ? "downtrend" : "sideways";
  const movements = [
    `1Y trend: ${trend} (${changePct >= 0 ? "+" : ""}${changePct.toFixed(2)}%)`,
    `1Y range: low ${low.toFixed(2)} to high ${high.toFixed(2)}`,
    `Latest close: ${last.close.toFixed(2)} on ${last.date}`,
    `Approx range volatility: ${volatilityPct.toFixed(2)}%`
  ];

  return {
    movements,
    stats: {
      startClose: Number(first.close.toFixed(4)),
      lastClose: Number(last.close.toFixed(4)),
      low: Number(low.toFixed(4)),
      high: Number(high.toFixed(4)),
      change: Number(change.toFixed(4)),
      changePct: Number(changePct.toFixed(4)),
      volatilityPct: Number(volatilityPct.toFixed(4))
    }
  };
}

async function getYearlyMovementByHistoryId(id, actor) {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error("History record not found");
    error.status = 404;
    throw error;
  }

  const filter = { _id: id };
  if (actor && actor.role !== "admin") {
    filter.createdBy = actor.id;
  }

  const item = await History.findOne(filter).select("symbol yahooSymbol yearlyMovement yearlySeries yearlyFetchedAt").lean();
  if (!item) {
    const error = new Error("History record not found");
    error.status = 404;
    throw error;
  }

  const points = Array.isArray(item.yearlySeries) ? item.yearlySeries : [];
  const movements = Array.isArray(item.yearlyMovement) ? item.yearlyMovement : [];
  const { stats } = buildYearlyMovementSummary(points);
  return {
    symbol: item.symbol,
    yahooSymbol: item.yahooSymbol || "",
    points,
    movements,
    stats,
    fetchedAt: item.yearlyFetchedAt
  };
}

async function fetchYahooYearlySnapshot(symbol, market) {
  const yahooSymbol = resolveYahooSymbol(symbol, market);
  if (!yahooSymbol) {
    return { yahooSymbol: "", points: [], movements: [] };
  }

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?range=1y&interval=1d`;
    const response = await fetch(url);
    if (!response.ok) {
      return { yahooSymbol, points: [], movements: [] };
    }

    const data = await response.json();
    const result = data?.chart?.result?.[0];
    const timestamps = Array.isArray(result?.timestamp) ? result.timestamp : [];
    const closes = Array.isArray(result?.indicators?.quote?.[0]?.close) ? result.indicators.quote[0].close : [];

    const points = [];
    for (let i = 0; i < timestamps.length && i < closes.length; i += 1) {
      const close = toNum(closes[i]);
      if (close === null) continue;
      const date = new Date(Number(timestamps[i]) * 1000);
      if (Number.isNaN(date.getTime())) continue;
      points.push({
        date: date.toISOString().slice(0, 10),
        close: Number(close.toFixed(4))
      });
    }

    const { movements } = buildYearlyMovementSummary(points);
    return { yahooSymbol, points, movements };
  } catch {
    return { yahooSymbol, points: [], movements: [] };
  }
}

module.exports = {
  listHistory,
  getHistoryById,
  createHistory,
  updateHistoryById,
  deleteHistoryById,
  getYearlyMovementByHistoryId,
  fetchYahooYearlySnapshot
};
