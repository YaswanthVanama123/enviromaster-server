import mongoose from "mongoose";
import SavedSignature, {
  SAVED_SIGNATURE_METHOD,
} from "../../models/agreement/SavedSignature.model.js";
import { decodeSignatureImage } from "../../services/agreement/signatureService.js";
import logger from "../../utils/logger.js";

function badRequest(res, detail) {
  return res.status(400).json({ success: false, error: "bad_request", detail });
}

function notFound(res, detail) {
  return res.status(404).json({ success: false, error: "not_found", detail });
}

function serverError(res, error, context) {
  logger.error(`${context}: ${error.message}`);
  return res.status(500).json({
    success: false,
    error: "server_error",
    detail: error?.message || String(error),
  });
}

function ownerOf(req) {
  return req.user?.username || "system";
}

function serializeSavedSignature(doc) {
  return {
    id: String(doc._id),
    label: doc.label,
    method: doc.signatureMethod,
    typedName: doc.typedName,
    typedFontFamily: doc.typedFontFamily,
    imageDataUrl: `data:${doc.signatureImageContentType || "image/png"};base64,${doc.signatureImage.toString("base64")}`,
    createdAt: doc.createdAt,
  };
}

export async function listSavedSignatures(req, res) {
  try {
    const username = ownerOf(req);
    const docs = await SavedSignature.find({ username }).sort({ createdAt: -1 });
    res.json({ success: true, signatures: docs.map(serializeSavedSignature) });
  } catch (error) {
    serverError(res, error, "listSavedSignatures failed");
  }
}

export async function createSavedSignature(req, res) {
  try {
    const username = ownerOf(req);
    const { label, method, signatureImage, typedName, typedFontFamily } = req.body || {};

    const trimmedLabel = String(label || "").trim();
    if (!trimmedLabel) {
      return badRequest(res, "A name for this signature is required");
    }

    const resolvedMethod = Object.values(SAVED_SIGNATURE_METHOD).includes(method)
      ? method
      : SAVED_SIGNATURE_METHOD.DRAW;

    let decoded;
    try {
      decoded = decodeSignatureImage(signatureImage);
    } catch (error) {
      return badRequest(res, error.message);
    }
    if (!decoded) {
      return badRequest(res, "A signature image is required");
    }

    const doc = await SavedSignature.create({
      username,
      label: trimmedLabel,
      signatureImage: decoded.buffer,
      signatureImageContentType: decoded.contentType,
      signatureMethod: resolvedMethod,
      typedName: resolvedMethod === SAVED_SIGNATURE_METHOD.TYPE ? String(typedName || "").trim() : "",
      typedFontFamily:
        resolvedMethod === SAVED_SIGNATURE_METHOD.TYPE ? String(typedFontFamily || "") : "",
    });

    logger.info(`Saved signature "${trimmedLabel}" created by ${username}`);
    res.status(201).json({ success: true, signature: serializeSavedSignature(doc) });
  } catch (error) {
    serverError(res, error, "createSavedSignature failed");
  }
}

export async function deleteSavedSignature(req, res) {
  try {
    const username = ownerOf(req);
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return badRequest(res, "Invalid signature ID format");
    }

    const doc = await SavedSignature.findOneAndDelete({ _id: id, username });
    if (!doc) {
      return notFound(res, "Saved signature not found");
    }

    res.json({ success: true });
  } catch (error) {
    serverError(res, error, "deleteSavedSignature failed");
  }
}
