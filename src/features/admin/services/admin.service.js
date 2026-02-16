const Prediction = require("../../predictions/models/prediction.model");
const History = require("../../history/models/history.model");
const Traffic = require("../../traffic/models/traffic.model");
const TrafficActor = require("../../traffic/models/traffic-actor.model");
const BlockedClient = require("../../traffic/models/blocked-client.model");
const { createPrediction } = require("../../predictions/services/prediction.service");
const { OPENAI_API_KEY, OPENAI_MODEL } = require("../../../config/env");
const User = require("../../auth/models/user.model");

const IST_OFFSET_MINUTES = 330;
const REQUIRED_DAILY_PREDICTIONS = 3;
const OPENAI_TIMEOUT_MS = 45000;
const GENERATION_SYSTEM_PROMPT = "You are an institutional-level Indian equity intraday trading engine. Return only strict JSON.";
const GENERATION_USER_PROMPT = `You are an institutional-level Indian equity intraday trading engine.

Objective:
Select exactly 3 NSE stocks under ₹700 suitable for tomorrow's intraday trading session with maximum probability breakout and controlled risk.

Market:
NSE (India)

Timeframe:
Intraday (1-hour to full session hold)

Capital Strategy:
Equal allocation across all 3 trades.
Risk per trade must not exceed 1.5% of total capital.
Minimum risk-reward ratio must be 1:2.

Stock Selection Rules:
- Price must be below ₹700
- High liquidity (average daily volume > 1M shares preferred)
- No penny stocks
- No operator-driven stocks
- No major result/news risk scheduled tomorrow

Technical Filters (Mandatory):
- Strong previous day breakout OR compression setup
- Relative volume ≥ 1.5x average
- RSI between 55–70 (momentum zone)
- MACD bullish crossover or histogram expansion
- Price above VWAP and 20 EMA (intraday structure)
- Clear support level for stop-loss placement

Price Action Confirmation:
- Opening Range Breakout (ORB) potential
- Strong closing candle structure
- Sector strength aligned with Nifty / Bank Nifty bias

If conditions are not satisfied for 3 stocks, return only those meeting strict criteria.

--------------------------------------

OUTPUT FORMAT (STRICT JSON ONLY)

{
  "predictionDate": "MM/DD/YYYY HH:MM IST",
  "predictions": [
    {
      "symbol": "",
      "timeframe": "1H",
      "bias": "LONG",
      "confidenceScore": 0-100,
      "entryPrice": 0,
      "stopLoss": 0,
      "target1": 0,
      "target2": 0,
      "expectedReturnPercentage": "X–Y%",
      "riskRewardRatio": "1:2 or higher",
      "whyStockMayMoveUp": "Short user-visible explanation",
      "technicalReasoning": "Professional technical explanation",
      "technicalAnalysis": "Detailed structured technical explanation",
      "technicalPoints": [
        "Bullet point 1",
        "Bullet point 2",
        "Bullet point 3",
        "Bullet point 4"
      ]
    }
  ]
}

Rules:
- Exactly 3 stocks.
- No theory outside JSON.
- No disclaimers.
- No generic explanations.
- All price levels must be realistic and technically justified.
- Stop loss must be placed below clear structural support.
- Targets must align with volatility range (ATR aware).`;

function getIstWindow(now = new Date()) {
  const istNowMs = now.getTime() + IST_OFFSET_MINUTES * 60 * 1000;
  const istNow = new Date(istNowMs);
  const year = istNow.getUTCFullYear();
  const month = istNow.getUTCMonth();
  const day = istNow.getUTCDate();

  const dayStartUtcMs = Date.UTC(year, month, day, 0, 0, 0) - IST_OFFSET_MINUTES * 60 * 1000;
  const dayEndUtcMs = Date.UTC(year, month, day + 1, 0, 0, 0) - IST_OFFSET_MINUTES * 60 * 1000;
  const cutoffUtcMs = Date.UTC(year, month, day, 16, 0, 0) - IST_OFFSET_MINUTES * 60 * 1000;

  const predictionDate = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return {
    now,
    predictionDate,
    dayStartUtc: new Date(dayStartUtcMs),
    dayEndUtc: new Date(dayEndUtcMs),
    cutoffUtc: new Date(cutoffUtcMs)
  };
}

function getIstWindowByDayOffset(dayOffset, now = new Date()) {
  const istNowMs = now.getTime() + IST_OFFSET_MINUTES * 60 * 1000;
  const istNow = new Date(istNowMs);
  const year = istNow.getUTCFullYear();
  const month = istNow.getUTCMonth();
  const day = istNow.getUTCDate() + dayOffset;
  const dayStartUtcMs = Date.UTC(year, month, day, 0, 0, 0) - IST_OFFSET_MINUTES * 60 * 1000;
  const dayEndUtcMs = Date.UTC(year, month, day + 1, 0, 0, 0) - IST_OFFSET_MINUTES * 60 * 1000;
  const cutoffUtcMs = Date.UTC(year, month, day, 16, 0, 0) - IST_OFFSET_MINUTES * 60 * 1000;
  const date = new Date(Date.UTC(year, month, day, 0, 0, 0));
  const predictionDate = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
  return {
    predictionDate,
    dayStartUtc: new Date(dayStartUtcMs),
    dayEndUtc: new Date(dayEndUtcMs),
    cutoffUtc: new Date(cutoffUtcMs)
  };
}

function buildBackfillCreatedAt(predictionDate, index = 0) {
  const [y, m, d] = String(predictionDate || "").split("-").map((x) => Number(x));
  if (!y || !m || !d) return null;
  const utcMs = Date.UTC(y, m - 1, d, 16, 5 + index, 0) - IST_OFFSET_MINUTES * 60 * 1000;
  const value = new Date(utcMs);
  return Number.isNaN(value.getTime()) ? null : value;
}

async function countPostClosePredictions(window) {
  return Prediction.countDocuments({
    market: "stocks",
    createdAt: { $gte: window.cutoffUtc, $lt: window.dayEndUtc }
  });
}

function getNextSessionExpiryUtc(now = new Date()) {
  const istNowMs = now.getTime() + IST_OFFSET_MINUTES * 60 * 1000;
  const istNow = new Date(istNowMs);
  const y = istNow.getUTCFullYear();
  const m = istNow.getUTCMonth();
  const d = istNow.getUTCDate();
  const nextTradingDayUtcMs = Date.UTC(y, m, d + 1, 15, 30, 0) - IST_OFFSET_MINUTES * 60 * 1000;
  return new Date(nextTradingDayUtcMs);
}

function parseJsonFromText(text) {
  if (!text || typeof text !== "string") return null;
  const trimmed = text.trim();
  const plainStart = trimmed.indexOf("{");
  const plainEnd = trimmed.lastIndexOf("}");
  if (plainStart >= 0 && plainEnd > plainStart) {
    const candidate = trimmed.slice(plainStart, plainEnd + 1);
    try {
      return JSON.parse(candidate);
    } catch {
      return null;
    }
  }
  return null;
}

function safeNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : NaN;
}

function normalizeGeneratedPrediction(item, expiresAt) {
  if (!item || typeof item !== "object") return null;
  const symbol = String(item.symbol || "").trim().toUpperCase();
  const bias = String(item.bias || "").trim().toUpperCase();
  const direction = bias === "SHORT" ? "short" : "long";
  const timeframeText = String(item.timeframe || "1H").trim().toLowerCase();
  const timeframe = timeframeText === "1h" || timeframeText === "60m" ? "1h" : "1h";
  const entryPrice = safeNumber(item.entryPrice);
  const stopLoss = safeNumber(item.stopLoss);
  const target1 = safeNumber(item.target1);
  const target2 = safeNumber(item.target2);
  const confidence = Math.max(0, Math.min(100, Math.round(safeNumber(item.confidenceScore))));

  if (!symbol || !Number.isFinite(entryPrice) || !Number.isFinite(stopLoss) || !Number.isFinite(target1) || !Number.isFinite(target2)) {
    return null;
  }
  if (entryPrice <= 0 || stopLoss <= 0 || target1 <= 0 || target2 <= 0 || entryPrice > 700) {
    return null;
  }

  const isLong = direction === "long";
  if (isLong && !(stopLoss < entryPrice && target1 > entryPrice && target2 >= target1)) {
    return null;
  }
  if (!isLong && !(stopLoss > entryPrice && target1 < entryPrice && target2 <= target1)) {
    return null;
  }

  const risk = Math.abs(entryPrice - stopLoss);
  const reward = Math.abs(target1 - entryPrice);
  if (risk <= 0 || reward / risk < 2) {
    return null;
  }

  const technicalPoints = Array.isArray(item.technicalPoints)
    ? item.technicalPoints.map((x) => String(x).trim()).filter(Boolean).slice(0, 20)
    : [];

  return {
    symbol,
    market: "stocks",
    timeframe,
    direction,
    confidence,
    entryPrice: Number(entryPrice.toFixed(2)),
    stopLoss: Number(stopLoss.toFixed(2)),
    targets: [{ price: Number(target1.toFixed(2)) }, { price: Number(target2.toFixed(2)) }],
    upsideReason: String(item.whyStockMayMoveUp || "").trim().slice(0, 1000),
    reasoning: String(item.technicalReasoning || "").trim().slice(0, 2000),
    technicalAnalysis: String(item.technicalAnalysis || "").trim().slice(0, 5000),
    technicalPoints,
    indicators: [],
    status: "active",
    expiresAt
  };
}

async function generatePredictionsWithOpenAI() {
  if (!OPENAI_API_KEY) {
    const error = new Error("OPENAI_API_KEY is not configured");
    error.status = 500;
    throw error;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OPENAI_TIMEOUT_MS);
  let response;
  try {
    response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: GENERATION_SYSTEM_PROMPT },
          { role: "user", content: GENERATION_USER_PROMPT }
        ]
      })
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const details = await response.text().catch(() => "");
    const error = new Error(`OpenAI request failed (${response.status}): ${details.slice(0, 300)}`);
    error.status = 502;
    throw error;
  }

  const payload = await response.json();
  const text = payload?.choices?.[0]?.message?.content;
  const parsed = parseJsonFromText(text);
  if (!parsed || !Array.isArray(parsed.predictions)) {
    const error = new Error("OpenAI response did not include valid predictions JSON");
    error.status = 502;
    throw error;
  }

  const expiresAt = getNextSessionExpiryUtc();
  const normalized = parsed.predictions
    .map((item) => normalizeGeneratedPrediction(item, expiresAt))
    .filter(Boolean)
    .slice(0, REQUIRED_DAILY_PREDICTIONS);

  if (normalized.length === 0) {
    const error = new Error("OpenAI generated no valid predictions after validation");
    error.status = 502;
    throw error;
  }

  return {
    predictionDate: typeof parsed.predictionDate === "string" ? parsed.predictionDate : null,
    predictions: normalized
  };
}

async function getManualIntradayUpdateStatus() {
  const window = getIstWindow();
  const isBeforeCutoff = window.now < window.cutoffUtc;
  const todayCount = await countPostClosePredictions(window);

  if (isBeforeCutoff) {
    const previousWindow = getIstWindowByDayOffset(-1, window.now);
    const previousCount = await countPostClosePredictions(previousWindow);
    const previousPending = Math.max(REQUIRED_DAILY_PREDICTIONS - previousCount, 0);

    if (previousPending > 0) {
      return {
        status: "NEEDS_UPDATE",
        predictionDate: previousWindow.predictionDate,
        message: `Previous session (${previousWindow.predictionDate}) intraday close records are incomplete.`,
        updatedRecordsCount: previousCount,
        requiredRecordsCount: REQUIRED_DAILY_PREDICTIONS,
        pendingRecordsCount: previousPending
      };
    }

    return {
      status: "NOT_READY",
      predictionDate: window.predictionDate,
      message: "Manual intraday close update is evaluated only after 4:00 PM IST.",
      updatedRecordsCount: todayCount,
      requiredRecordsCount: REQUIRED_DAILY_PREDICTIONS,
      pendingRecordsCount: Math.max(REQUIRED_DAILY_PREDICTIONS - todayCount, 0)
    };
  }

  if (todayCount >= REQUIRED_DAILY_PREDICTIONS) {
    return {
      status: "ALREADY_UPDATED",
      predictionDate: window.predictionDate,
      message: "Today's intraday records have already been updated.",
      updatedRecordsCount: todayCount,
      requiredRecordsCount: REQUIRED_DAILY_PREDICTIONS,
      pendingRecordsCount: 0
    };
  }

  return {
    status: "NEEDS_UPDATE",
    predictionDate: window.predictionDate,
    message: "Today's intraday close records are not updated yet.",
    updatedRecordsCount: todayCount,
    requiredRecordsCount: REQUIRED_DAILY_PREDICTIONS,
    pendingRecordsCount: Math.max(REQUIRED_DAILY_PREDICTIONS - todayCount, 0)
  };
}

async function runAutomaticIntradayUpdate(actorId) {
  const status = await getManualIntradayUpdateStatus();
  if (status.status === "ALREADY_UPDATED") {
    return {
      status: "ALREADY_UPDATED",
      message: "Today's intraday records have already been updated.",
      predictionDate: status.predictionDate,
      createdCount: 0,
      createdSymbols: []
    };
  }

  if (status.status === "NOT_READY") {
    return {
      status: "NOT_READY",
      message: "Auto update can run only after 4:00 PM IST.",
      predictionDate: status.predictionDate,
      createdCount: 0,
      createdSymbols: []
    };
  }

  const generated = await generatePredictionsWithOpenAI();
  const pendingCount = Math.max(status.pendingRecordsCount || REQUIRED_DAILY_PREDICTIONS, 0);
  const toCreate = generated.predictions.slice(0, pendingCount);
  const created = [];
  for (let i = 0; i < toCreate.length; i += 1) {
    const payload = toCreate[i];
    const createdAtOverride = buildBackfillCreatedAt(status.predictionDate, i);
    const item = await createPrediction(payload, actorId, createdAtOverride ? { createdAtOverride } : {});
    created.push(item);
  }

  const latestStatus = await getManualIntradayUpdateStatus();
  return {
    status: "SUCCESS",
    predictionDate: latestStatus.predictionDate,
    modelPredictionDate: generated.predictionDate,
    message: "Automatic intraday update completed.",
    createdCount: created.length,
    createdSymbols: created.map((item) => item.symbol),
    items: created
  };
}

async function getAdminStats(days) {
  const now = new Date();
  const from = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

  const [predictionCounts, historySummary, trafficSummary, pnlByDay, topSymbols] = await Promise.all([
    Prediction.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 }
        }
      }
    ]),
    History.aggregate([
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                totalTrades: { $sum: 1 },
                winTrades: {
                  $sum: {
                    $cond: [{ $eq: ["$outcome", "win"] }, 1, 0]
                  }
                },
                lossTrades: {
                  $sum: {
                    $cond: [{ $eq: ["$outcome", "loss"] }, 1, 0]
                  }
                },
                totalPnl: { $sum: "$pnlAmount" }
              }
            }
          ],
          period: [
            { $match: { closedAt: { $gte: from } } },
            {
              $group: {
                _id: null,
                periodTrades: { $sum: 1 },
                periodPnl: { $sum: "$pnlAmount" }
              }
            }
          ]
        }
      }
    ]),
    Traffic.aggregate([
      { $match: { updatedAt: { $gte: from } } },
      {
        $group: {
          _id: null,
          totalHits: { $sum: "$totalHits" },
          uniqueUsers: { $sum: "$uniqueUsers" }
        }
      }
    ]),
    History.aggregate([
      { $match: { closedAt: { $gte: from } } },
      {
        $group: {
          _id: {
            y: { $year: "$closedAt" },
            m: { $month: "$closedAt" },
            d: { $dayOfMonth: "$closedAt" }
          },
          pnl: { $sum: "$pnlAmount" }
        }
      },
      { $sort: { "_id.y": 1, "_id.m": 1, "_id.d": 1 } }
    ]),
    History.aggregate([
      { $match: { closedAt: { $gte: from } } },
      {
        $group: {
          _id: "$symbol",
          trades: { $sum: 1 },
          pnl: { $sum: "$pnlAmount" }
        }
      },
      { $sort: { trades: -1 } },
      { $limit: 5 }
    ])
  ]);

  const predictionStatus = predictionCounts.reduce(
    (acc, item) => ({ ...acc, [item._id]: item.count }),
    {}
  );

  const summary = historySummary[0]?.summary?.[0] || {
    totalTrades: 0,
    winTrades: 0,
    lossTrades: 0,
    totalPnl: 0
  };

  const period = historySummary[0]?.period?.[0] || {
    periodTrades: 0,
    periodPnl: 0
  };

  const winRate =
    summary.totalTrades > 0
      ? Number(((summary.winTrades / summary.totalTrades) * 100).toFixed(2))
      : 0;

  return {
    periodDays: days,
    predictions: {
      total: Object.values(predictionStatus).reduce((a, b) => a + b, 0),
      byStatus: predictionStatus
    },
    history: {
      totalTrades: summary.totalTrades,
      winTrades: summary.winTrades,
      lossTrades: summary.lossTrades,
      winRate,
      totalPnl: Number(summary.totalPnl.toFixed(4)),
      periodTrades: period.periodTrades,
      periodPnl: Number(period.periodPnl.toFixed(4))
    },
    traffic: {
      totalHits: trafficSummary[0]?.totalHits || 0,
      uniqueUsers: trafficSummary[0]?.uniqueUsers || 0
    },
    pnlByDay: pnlByDay.map((item) => ({
      date: `${item._id.y}-${String(item._id.m).padStart(2, "0")}-${String(item._id.d).padStart(2, "0")}`,
      pnl: Number(item.pnl.toFixed(4))
    })),
    topSymbols: topSymbols.map((item) => ({
      symbol: item._id,
      trades: item.trades,
      pnl: Number(item.pnl.toFixed(4))
    }))
  };
}

async function getTrafficInsights(days = 30) {
  const now = new Date();
  const from = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

  const [dailyTraffic, routeTraffic, methodTraffic] = await Promise.all([
    Traffic.aggregate([
      { $match: { createdAt: { $gte: from } } },
      {
        $group: {
          _id: "$date",
          totalHits: { $sum: "$totalHits" },
          uniqueUsers: { $sum: "$uniqueUsers" }
        }
      },
      { $sort: { _id: 1 } }
    ]),
    Traffic.aggregate([
      { $match: { createdAt: { $gte: from } } },
      {
        $group: {
          _id: "$route",
          hits: { $sum: "$totalHits" },
          uniqueUsers: { $sum: "$uniqueUsers" },
          lastHitAt: { $max: "$lastHitAt" }
        }
      },
      { $sort: { hits: -1 } },
      { $limit: 20 }
    ]),
    Traffic.aggregate([
      { $match: { createdAt: { $gte: from } } },
      {
        $group: {
          _id: "$method",
          hits: { $sum: "$totalHits" }
        }
      },
      { $sort: { hits: -1 } }
    ])
  ]);

  return {
    periodDays: days,
    daily: dailyTraffic.map((item) => ({
      date: item._id,
      hits: item.totalHits,
      uniqueUsers: item.uniqueUsers
    })),
    routes: routeTraffic.map((item) => ({
      route: item._id,
      hits: item.hits,
      uniqueUsers: item.uniqueUsers,
      lastHitAt: item.lastHitAt
    })),
    methods: methodTraffic.map((item) => ({
      method: item._id,
      hits: item.hits
    }))
  };
}

async function listUsers({ page = 1, limit = 20, search = "" }) {
  const normalizedPage = Math.max(Number(page) || 1, 1);
  const normalizedLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const skip = (normalizedPage - 1) * normalizedLimit;
  const q = String(search || "").trim();

  const filter = q
    ? {
      $or: [
        { name: { $regex: q, $options: "i" } },
        { email: { $regex: q, $options: "i" } }
      ]
    }
    : {};

  const [items, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(normalizedLimit)
      .select("name email role isBlocked blockedAt blockedReason createdAt updatedAt")
      .lean(),
    User.countDocuments(filter)
  ]);

  return {
    items,
    pagination: {
      page: normalizedPage,
      limit: normalizedLimit,
      total,
      pages: Math.max(Math.ceil(total / normalizedLimit), 1)
    }
  };
}

async function setUserBlockedStatus(userId, blocked, reason, actor) {
  const user = await User.findById(userId).select("name email role isBlocked");
  if (!user) {
    const error = new Error("User not found");
    error.status = 404;
    throw error;
  }

  if (user.id === String(actor.id)) {
    const error = new Error("You cannot block your own account");
    error.status = 400;
    throw error;
  }

  user.isBlocked = Boolean(blocked);
  user.blockedAt = user.isBlocked ? new Date() : null;
  user.blockedReason = user.isBlocked ? String(reason || "").trim().slice(0, 500) : "";

  if (user.isBlocked) {
    user.refreshTokenHash = null;
  }

  await user.save();

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isBlocked: user.isBlocked,
    blockedAt: user.blockedAt,
    blockedReason: user.blockedReason
  };
}

async function listTrafficActors({ page = 1, limit = 20, days = 7, risk = "all", search = "" }) {
  const normalizedPage = Math.max(Number(page) || 1, 1);
  const normalizedLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const skip = (normalizedPage - 1) * normalizedLimit;
  const normalizedDays = Math.min(Math.max(Number(days) || 7, 1), 365);
  const normalizedRisk = String(risk || "all").toLowerCase();
  const q = String(search || "").trim();

  const from = new Date(Date.now() - normalizedDays * 24 * 60 * 60 * 1000);
  const fromDateKey = from.toISOString().slice(0, 10);

  const filter = {
    date: { $gte: fromDateKey }
  };

  if (normalizedRisk !== "all") {
    filter.riskLevel = normalizedRisk;
  }

  if (q) {
    filter.$or = [
      { userAgent: { $regex: q, $options: "i" } },
      { ipHash: { $regex: q, $options: "i" } },
      { fingerprint: { $regex: q, $options: "i" } }
    ];
  }

  const [items, total] = await Promise.all([
    TrafficActor.find(filter)
      .sort({ suspicionScore: -1, lastHitAt: -1 })
      .skip(skip)
      .limit(normalizedLimit)
      .select("date ipHash fingerprint userAgent totalHits hitsLastMinute suspicionScore riskLevel reasons isLikelyBot isBlocked blockedAt blockedReason uniqueRoutes lastHitAt")
      .lean(),
    TrafficActor.countDocuments(filter)
  ]);

  return {
    items,
    pagination: {
      page: normalizedPage,
      limit: normalizedLimit,
      total,
      pages: Math.max(Math.ceil(total / normalizedLimit), 1)
    }
  };
}

async function setTrafficActorBlockedStatus(actorId, blocked, reason, durationHours, actorUser) {
  const actor = await TrafficActor.findById(actorId);
  if (!actor) {
    const error = new Error("Traffic actor not found");
    error.status = 404;
    throw error;
  }

  if (blocked) {
    const normalizedReason = String(reason || "").trim().slice(0, 500);
    const duration = Math.min(Math.max(Number(durationHours) || 24, 1), 24 * 365);
    const expiresAt = new Date(Date.now() + duration * 60 * 60 * 1000);
    const upsertPayload = {
      active: true,
      reason: normalizedReason,
      source: "manual",
      expiresAt,
      createdBy: actorUser?.id || null
    };

    await Promise.all([
      BlockedClient.findOneAndUpdate(
        { type: "ipHash", value: actor.ipHash, active: true },
        { $set: upsertPayload },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      ),
      BlockedClient.findOneAndUpdate(
        { type: "fingerprint", value: actor.fingerprint, active: true },
        { $set: upsertPayload },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      )
    ]);

    actor.isBlocked = true;
    actor.blockedAt = new Date();
    actor.blockedReason = normalizedReason;
    await actor.save();
  } else {
    await BlockedClient.updateMany(
      {
        active: true,
        $or: [
          { type: "ipHash", value: actor.ipHash },
          { type: "fingerprint", value: actor.fingerprint }
        ]
      },
      { $set: { active: false } }
    );
    actor.isBlocked = false;
    actor.blockedAt = null;
    actor.blockedReason = "";
    await actor.save();
  }

  return {
    id: actor.id,
    isBlocked: actor.isBlocked,
    blockedAt: actor.blockedAt,
    blockedReason: actor.blockedReason
  };
}

async function listBlockedClients({ page = 1, limit = 20 }) {
  const normalizedPage = Math.max(Number(page) || 1, 1);
  const normalizedLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const skip = (normalizedPage - 1) * normalizedLimit;

  const [items, total] = await Promise.all([
    BlockedClient.find({ active: true })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(normalizedLimit)
      .select("type value reason source expiresAt createdAt")
      .lean(),
    BlockedClient.countDocuments({ active: true })
  ]);

  return {
    items,
    pagination: {
      page: normalizedPage,
      limit: normalizedLimit,
      total,
      pages: Math.max(Math.ceil(total / normalizedLimit), 1)
    }
  };
}

async function getVisitorOverview() {
  const now = new Date();
  const msInDay = 24 * 60 * 60 * 1000;
  const from7d = new Date(now.getTime() - 7 * msInDay);
  const from30d = new Date(now.getTime() - 30 * msInDay);
  const from365d = new Date(now.getTime() - 365 * msInDay);
  const todayKey = now.toISOString().slice(0, 10);

  const [todayUniqueVisitors, last7DaysUniqueVisitors, last30DaysUniqueVisitors, last365DaysUniqueVisitors] = await Promise.all([
    TrafficActor.aggregate([
      { $match: { date: todayKey } },
      { $group: { _id: "$fingerprint" } },
      { $count: "count" }
    ]),
    TrafficActor.aggregate([
      { $match: { lastHitAt: { $gte: from7d } } },
      { $group: { _id: "$fingerprint" } },
      { $count: "count" }
    ]),
    TrafficActor.aggregate([
      { $match: { lastHitAt: { $gte: from30d } } },
      { $group: { _id: "$fingerprint" } },
      { $count: "count" }
    ]),
    TrafficActor.aggregate([
      { $match: { lastHitAt: { $gte: from365d } } },
      { $group: { _id: "$fingerprint" } },
      { $count: "count" }
    ])
  ]);

  return {
    asOf: now.toISOString(),
    uniqueVisitors: {
      today: todayUniqueVisitors[0]?.count || 0,
      last7Days: last7DaysUniqueVisitors[0]?.count || 0,
      last30Days: last30DaysUniqueVisitors[0]?.count || 0,
      last365Days: last365DaysUniqueVisitors[0]?.count || 0
    }
  };
}

module.exports = {
  getAdminStats,
  getManualIntradayUpdateStatus,
  runAutomaticIntradayUpdate,
  getTrafficInsights,
  listUsers,
  setUserBlockedStatus,
  listTrafficActors,
  setTrafficActorBlockedStatus,
  listBlockedClients,
  getVisitorOverview
};
