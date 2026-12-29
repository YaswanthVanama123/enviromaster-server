import mongoose from "mongoose";

export const NEW_LOCATION_JOB_STATUS = {
  RUNNING: "running",
  COMPLETED: "completed",
  FAILED: "failed",
};

const NewLocationDetectionJobSchema = new mongoose.Schema(
  {
    manualLocation: {
      formattedAddress: { type: String, required: true },
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    frequencies: [{ type: Number }],
    status: {
      type: String,
      enum: Object.values(NEW_LOCATION_JOB_STATUS),
      default: NEW_LOCATION_JOB_STATUS.RUNNING,
      index: true,
    },
    totalCandidates: { type: Number, default: 0 },
    results: { type: mongoose.Schema.Types.Mixed, default: null },
    startedAt: { type: Date },
    completedAt: { type: Date },
    error: { type: String, trim: true },
  },
  { timestamps: true }
);

const NewLocationDetectionJob = mongoose.model(
  "NewLocationDetectionJob",
  NewLocationDetectionJobSchema
);

export default NewLocationDetectionJob;
