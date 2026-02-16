const mongoose = require("mongoose");

const blockedClientSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["ipHash", "fingerprint"],
      required: true,
      index: true
    },
    value: { type: String, required: true, index: true },
    active: { type: Boolean, default: true, index: true },
    reason: { type: String, trim: true, maxlength: 500, default: "" },
    source: { type: String, enum: ["manual", "auto"], default: "manual" },
    expiresAt: { type: Date, default: null, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }
  },
  { timestamps: true, versionKey: false }
);

blockedClientSchema.index({ type: 1, value: 1, active: 1 }, { unique: true });

const BlockedClient = mongoose.model("BlockedClient", blockedClientSchema);

module.exports = BlockedClient;
