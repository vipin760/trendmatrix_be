const mongoose = require("mongoose");

const trafficSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, index: true },
    date: { type: String, required: true, index: true },
    route: { type: String, required: true, trim: true, index: true },
    method: { type: String, required: true, uppercase: true, trim: true, index: true },
    totalHits: { type: Number, default: 0 },
    uniqueUsers: { type: Number, default: 0 },
    recentFingerprints: { type: [String], default: [], select: false },
    lastHitAt: { type: Date, default: Date.now }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

trafficSchema.index({ date: 1, route: 1, method: 1 }, { unique: true });

const Traffic = mongoose.model("Traffic", trafficSchema);

module.exports = Traffic;
