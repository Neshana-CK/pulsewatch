import mongoose from "mongoose";

const monitorSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    method: { type: String, enum: ["GET", "HEAD", "POST"], default: "GET" },
    intervalSec: { type: Number, default: 60, min: 10 },
    expectedStatus: { type: Number, default: 200 },
    timeoutMs: { type: Number, default: 10000 },
    active: { type: Boolean, default: true },
    isPublic: { type: Boolean, default: false }, // show on public status page

    // Live state, updated by the worker
    status: { type: String, enum: ["up", "down", "unknown"], default: "unknown" },
    consecutiveFailures: { type: Number, default: 0 },
    lastCheckedAt: Date,
    lastLatencyMs: Number,
  },
  { timestamps: true }
);

export const Monitor = mongoose.model("Monitor", monitorSchema);
