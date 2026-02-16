const mongoose = require("mongoose");

const trafficActorSchema = new mongoose.Schema(
  {
    date: { type: String, required: true, index: true },
    fingerprint: { type: String, required: true, index: true },
    ipHash: { type: String, required: true, index: true },
    visitorHash: { type: String, default: "", index: true },
    userAgentHash: { type: String, default: "", index: true },
    userAgent: { type: String, default: "" },
    totalHits: { type: Number, default: 0 },
    uniqueRoutes: { type: [String], default: [] },
    recentHitTimes: { type: [Date], default: [], select: false },
    hitsLastMinute: { type: Number, default: 0, index: true },
    suspicionScore: { type: Number, default: 0, index: true },
    riskLevel: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      default: "low",
      index: true
    },
    reasons: { type: [String], default: [] },
    isLikelyBot: { type: Boolean, default: false, index: true },
    isBlocked: { type: Boolean, default: false, index: true },
    blockedAt: { type: Date, default: null },
    blockedReason: { type: String, default: "" },
    lastHitAt: { type: Date, default: Date.now, index: true }
  },
  { timestamps: true, versionKey: false }
);

trafficActorSchema.index({ date: 1, fingerprint: 1 }, { unique: true });

const TrafficActor = mongoose.model("TrafficActor", trafficActorSchema);

module.exports = TrafficActor;
