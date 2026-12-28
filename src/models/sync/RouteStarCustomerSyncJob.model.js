import mongoose from "mongoose";

export const CUSTOMER_SYNC_JOB_STATUS = {
  RUNNING: "running",
  SUCCESS: "success",
  PARTIAL: "partial",
  FAILED: "failed",
};

const RouteStarCustomerSyncJobSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: Object.values(CUSTOMER_SYNC_JOB_STATUS),
      default: CUSTOMER_SYNC_JOB_STATUS.RUNNING,
      index: true,
    },
    startedBy: { type: String, trim: true },
    startedAt: { type: Date },
    completedAt: { type: Date },
    readCount: { type: Number, default: 0 },
    savedCount: { type: Number, default: 0 },
    skippedCount: { type: Number, default: 0 },
    mappedCount: { type: Number, default: 0 },
    distanceBackfillTotal: { type: Number, default: 0 },
    message: { type: String, trim: true },
    error: { type: String, trim: true },
  },
  { timestamps: true }
);

const RouteStarCustomerSyncJob = mongoose.model(
  "RouteStarCustomerSyncJob",
  RouteStarCustomerSyncJobSchema
);

export default RouteStarCustomerSyncJob;
