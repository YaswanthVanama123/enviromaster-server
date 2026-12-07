import mongoose from "mongoose";

export const SAVED_SIGNATURE_METHOD = {
  DRAW: "draw",
  TYPE: "type",
  UPLOAD: "upload",
};

const SavedSignatureSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, trim: true },
    label: { type: String, required: [true, "Signature name is required"], trim: true },
    signatureImage: { type: Buffer, required: true },
    signatureImageContentType: { type: String, default: "image/png" },
    signatureMethod: {
      type: String,
      enum: Object.values(SAVED_SIGNATURE_METHOD),
      default: SAVED_SIGNATURE_METHOD.DRAW,
    },
    typedName: { type: String, default: "" },
    typedFontFamily: { type: String, default: "" },
  },
  { timestamps: true }
);

SavedSignatureSchema.index({ username: 1, createdAt: -1 });

const SavedSignature =
  mongoose.models.SavedSignature ||
  mongoose.model("SavedSignature", SavedSignatureSchema);

export default SavedSignature;
