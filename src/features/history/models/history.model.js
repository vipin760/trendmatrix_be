const mongoose = require("mongoose");
const { ALLOWED_MARKETS } = require("../../../shared/constants/market");

const historySchema = new mongoose.Schema(
  {
    predictionId: { type: mongoose.Schema.Types.ObjectId, ref: "Prediction", index: true, default: null },
    symbol: { type: String, required: true, uppercase: true, trim: true, index: true },
    market: {
      type: String,
      enum: ALLOWED_MARKETS,
      lowercase: true,
      default: "crypto",
      index: true
    },
    timeframe: {
      type: String,
      enum: ["1m", "5m", "15m", "1h", "4h", "1d", "1w"],
      required: true,
      index: true
    },
    direction: { type: String, enum: ["long", "short"], required: true },
    entryPrice: { type: Number, min: 0, required: true },
    exitPrice: { type: Number, min: 0, required: true },
    quantity: { type: Number, min: 0, required: true },
    fees: { type: Number, min: 0, default: 0 },
    pnlAmount: { type: Number, default: 0, index: true },
    pnlPercent: { type: Number, default: 0 },
    outcome: { type: String, enum: ["win", "loss", "breakeven"], required: true, index: true },
    strategyTag: { type: String, trim: true, maxlength: 120, index: true },
    notes: { type: String, trim: true, maxlength: 2000 },
    moveReason: { type: String, trim: true, maxlength: 500, default: "" },
    technicalAnalysis: { type: String, trim: true, maxlength: 5000, default: "" },
    technicalPoints: {
      type: [String],
      default: [],
      validate: {
        validator(items) {
          return Array.isArray(items) && items.every((item) => typeof item === "string" && item.length <= 300);
        },
        message: "technicalPoints items must be strings up to 300 characters"
      }
    },
    latestNews: {
      type: [String],
      default: [],
      validate: {
        validator(items) {
          return Array.isArray(items) && items.every((item) => typeof item === "string" && item.length <= 300);
        },
        message: "latestNews items must be strings up to 300 characters"
      }
    },
    yearlyMovement: {
      type: [String],
      default: [],
      validate: {
        validator(items) {
          return Array.isArray(items) && items.every((item) => typeof item === "string" && item.length <= 300);
        },
        message: "yearlyMovement items must be strings up to 300 characters"
      }
    },
    yearlySeries: {
      type: [
        {
          date: { type: String, required: true },
          close: { type: Number, required: true }
        }
      ],
      default: []
    },
    yahooSymbol: { type: String, trim: true, maxlength: 40, default: "" },
    yearlyFetchedAt: { type: Date, default: null },
    chartImageUrl: { type: String, trim: true, maxlength: 500, default: "" },
    openedAt: { type: Date, required: true, index: true },
    closedAt: { type: Date, required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

historySchema.index({ createdBy: 1, closedAt: -1 });
historySchema.index({ symbol: 1, closedAt: -1 });
historySchema.index({ strategyTag: 1, closedAt: -1 });

historySchema.pre("validate", function computePnl(next) {
  const directionFactor = this.direction === "long" ? 1 : -1;
  const gross = (this.exitPrice - this.entryPrice) * this.quantity * directionFactor;
  const net = gross - this.fees;

  this.pnlAmount = Number(net.toFixed(4));

  const notional = this.entryPrice * this.quantity;
  this.pnlPercent = notional > 0 ? Number(((net / notional) * 100).toFixed(4)) : 0;

  if (net > 0) {
    this.outcome = "win";
  } else if (net < 0) {
    this.outcome = "loss";
  } else {
    this.outcome = "breakeven";
  }

  next();
});

const History = mongoose.model("History", historySchema);

module.exports = History;
