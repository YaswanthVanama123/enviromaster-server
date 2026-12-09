/**
 * Pricing Catalog Controller
 * Handles pricing catalog PDF export (compiled on the LaTeX server)
 */

import { ProductCatalog } from "../../models/product/index.js";
import { ServiceConfig } from "../../models/service/index.js";
import {
  compilePricingCatalogPdf,
  compilePricingCatalogNarrativePdf,
} from "../../services/pdfService.js";
import logger from "../../utils/logger.js";

async function loadActivePricingData() {
  const services = await ServiceConfig.find({ isActive: true }).lean();
  const catalog = await ProductCatalog.findOne({ isActive: true }).lean();

  const hasServices = Array.isArray(services) && services.length > 0;
  const hasProducts = catalog && Array.isArray(catalog.families) &&
    catalog.families.some(f => f.products && f.products.length > 0);

  return { services: services || [], catalog, hasData: hasServices || hasProducts };
}

async function generateAndSendPricingPdf(res) {
  const { services, catalog, hasData } = await loadActivePricingData();

  if (!hasData) {
    return res.status(404).json({ success: false, error: "No pricing data found to export" });
  }

  const { buffer, filename } = await compilePricingCatalogPdf({ services, catalog });

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Content-Length': buffer.length.toString(),
  });
  return res.send(buffer);
}

async function generateAndSendPricingNarrativePdf(res) {
  const { services, catalog, hasData } = await loadActivePricingData();

  if (!hasData) {
    return res.status(404).json({ success: false, error: "No pricing data found to export" });
  }

  const { buffer, filename } = await compilePricingCatalogNarrativePdf({ services, catalog });

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Content-Length': buffer.length.toString(),
  });
  return res.send(buffer);
}

export async function exportPricingCatalog(req, res) {
  try {
    return await generateAndSendPricingPdf(res);
  } catch (err) {
    logger.error("exportPricingCatalog error:", err);
    res.status(500).json({ success: false, error: "Failed to export pricing catalog", detail: err?.message });
  }
}

export async function exportPricingCatalogFromDb(req, res) {
  try {
    return await generateAndSendPricingPdf(res);
  } catch (err) {
    logger.error("exportPricingCatalogFromDb error:", err);
    res.status(500).json({ success: false, error: "Failed to export pricing catalog", detail: err?.message });
  }
}

export async function exportPricingCatalogNarrative(req, res) {
  try {
    return await generateAndSendPricingNarrativePdf(res);
  } catch (err) {
    logger.error("exportPricingCatalogNarrative error:", err, err?.detail);
    res.status(500).json({ success: false, error: "Failed to export pricing catalog", detail: err?.message });
  }
}

export async function exportPricingCatalogFromDbNarrative(req, res) {
  try {
    return await generateAndSendPricingNarrativePdf(res);
  } catch (err) {
    logger.error("exportPricingCatalogFromDbNarrative error:", err, err?.detail);
    res.status(500).json({ success: false, error: "Failed to export pricing catalog", detail: err?.message });
  }
}
