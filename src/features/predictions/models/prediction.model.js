const mongoose = require("mongoose");
const { ALLOWED_MARKETS } = require("../../../shared/constants/market");

const targetSchema = new mongoose.Schema(
  {
    price: { type: Number, required: true, min: 0 },
    hit: { type: Boolean, default: false }
  },
  { _id: false }
);

const indicatorSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, maxlength: 80, required: true },
    value: { type: String, trim: true, maxlength: 120, required: true },
    signal: {
      type: String,
      enum: ["bullish", "bearish", "neutral"],
      default: "neutral"
    }
  },
  { _id: false }
);

const predictionSchema = new mongoose.Schema(
  {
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
    direction: { type: String, enum: ["long", "short"], required: true, index: true },
    confidence: { type: Number, min: 0, max: 100, required: true },
    entryPrice: { type: Number, min: 0, required: true },
    stopLoss: { type: Number, min: 0, required: true },
    targets: {
      type: [targetSchema],
      validate: {
        validator: (value) => Array.isArray(value) && value.length > 0,
        message: "At least one target is required"
      }
    },
    status: {
      type: String,
      enum: ["active", "hit", "stopped", "expired", "cancelled"],
      default: "active",
      index: true
    },
    upsideReason: { type: String, trim: true, maxlength: 1000 },
    reasoning: { type: String, trim: true, maxlength: 2000 },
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
    indicators: { type: [indicatorSchema], default: [] },
    riskReward: { type: Number, min: 0 },
    expiresAt: { type: Date, index: true },
    closedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

predictionSchema.index({ symbol: 1, status: 1, createdAt: -1 });
predictionSchema.index({ createdBy: 1, createdAt: -1 });
predictionSchema.index({ status: 1, expiresAt: 1 });

predictionSchema.pre("validate", function setRiskReward(next) {
  if (!this.targets || this.targets.length === 0) {
    return next();
  }

  const primaryTarget = this.targets[0].price;
  const risk = Math.abs(this.entryPrice - this.stopLoss);
  const reward = Math.abs(primaryTarget - this.entryPrice);
  this.riskReward = risk > 0 ? Number((reward / risk).toFixed(2)) : 0;
  return next();
});

const Prediction = mongoose.model("Prediction", predictionSchema);

module.exports = Prediction;
