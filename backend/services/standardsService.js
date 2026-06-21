// services/standardsService.js — DGA Standards Knowledge Layer
//
// Loads backend/data/standards.json (generated from docs/DGA-Standards.xlsx
// by scripts/build_standards.py — see that file for how categorization and
// the measurable/reference split were decided) and exposes simple query
// functions over it. This module never touches the .xlsx file itself; the
// JSON is the only thing the running server reads, which keeps "the Excel
// file is the source of truth" true at build time while keeping the
// runtime server free of any spreadsheet-parsing dependency.
//
// Only standards flagged `measurable: true` in standards.json are backed by
// something scanner.js actually checks today (RTL direction, heading/H1
// structure, button text, form input labels). Every other standard is a
// Reference Standard — real DGA guidance, not yet automatically verified.
// There is intentionally no DGA standard wired up for "alt text": this
// spreadsheet (a design-system/UI-consistency checklist) has no entry about
// image alt text, so MEASURED_METRICS.altText is an empty list rather than
// a fabricated standard.

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.resolve(__dirname, "../data/standards.json");

let cache = null;

function load() {
  if (cache) return cache;
  const raw = fs.readFileSync(DATA_PATH, "utf-8");
  cache = JSON.parse(raw);
  return cache;
}

/** Force a re-read of standards.json from disk (mainly useful for tests/dev). */
export function reload() {
  cache = null;
  return load();
}

export function getAllStandards() {
  return load().standards;
}

export function getCategories() {
  return load().categories;
}

export function getCounts() {
  return load().counts;
}

export function getStandardById(id) {
  if (!id) return null;
  return load().standards.find((s) => s.id === id) || null;
}

export function getStandardsByCategory(category) {
  if (!category) return [];
  return load().standards.filter((s) => s.category === category);
}

export function getMeasuredStandards() {
  return load().standards.filter((s) => s.measurable);
}

export function getReferenceStandards() {
  return load().standards.filter((s) => !s.measurable);
}

/**
 * Given a scanner metric key (one of: rtl, headingStructure, buttonText,
 * formLabels, altText), return the related DGA standard objects. Returns an
 * empty array for metrics with no real standard match (currently: altText).
 */
export function getStandardsForMetric(metric) {
  const data = load();
  const ids = data.measuredMetrics?.[metric] || [];
  return ids
    .map((num) => data.standards.find((s) => s.number === num))
    .filter(Boolean);
}

/** Lightweight reference shape used in API responses (id/title/url only). */
export function toReference(standard) {
  if (!standard) return null;
  return {
    id: standard.id,
    title: standard.title,
    titleEn: standard.titleEn,
    category: standard.category,
    referenceUrl: standard.referenceUrl,
  };
}

export default {
  reload,
  getAllStandards,
  getCategories,
  getCounts,
  getStandardById,
  getStandardsByCategory,
  getMeasuredStandards,
  getReferenceStandards,
  getStandardsForMetric,
  toReference,
};
