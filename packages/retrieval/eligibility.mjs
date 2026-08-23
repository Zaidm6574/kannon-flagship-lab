// Deterministic eligibility. This layer runs FIRST and it alone decides which
// documents a query may ever see. No embedding, similarity score, or model
// output is an input here. The ranking lanes downstream receive the eligible
// set and may only permute it.

import {
  AUTHORITY_LEVELS, CONTRAST_FLOORS, CORPUS, MOTION_TIERS, SURFACES,
} from './corpus.mjs';

/** Rules are evaluated in this fixed order; the first failure is the reason. */
export const RULES = Object.freeze([
  'lifecycle-withdrawn',
  'lifecycle-superseded',
  'surface-mismatch',
  'motion-tier-exceeded',
  'contrast-floor-below-minimum',
  'authority-below-minimum',
]);

const rank = (ordered, value) => ordered.indexOf(value);

function assertFilters(filters) {
  const allowed = new Set(['surface', 'maxMotionTier', 'minContrastFloor', 'minAuthority', 'allowSuperseded']);
  for (const key of Object.keys(filters)) {
    if (!allowed.has(key)) throw new Error(`unknown eligibility filter: ${key}`);
  }
  if (filters.surface !== undefined && !SURFACES.includes(filters.surface)) {
    throw new Error(`unknown surface: ${filters.surface}`);
  }
  if (filters.maxMotionTier !== undefined && !MOTION_TIERS.includes(filters.maxMotionTier)) {
    throw new Error(`unknown motion tier: ${filters.maxMotionTier}`);
  }
  if (filters.minContrastFloor !== undefined && !CONTRAST_FLOORS.includes(filters.minContrastFloor)) {
    throw new Error(`unknown contrast floor: ${filters.minContrastFloor}`);
  }
  if (filters.minAuthority !== undefined && !AUTHORITY_LEVELS.includes(filters.minAuthority)) {
    throw new Error(`unknown authority level: ${filters.minAuthority}`);
  }
  if (filters.allowSuperseded !== undefined && typeof filters.allowSuperseded !== 'boolean') {
    throw new Error('allowSuperseded must be boolean');
  }
}

/**
 * Returns the first rule a document fails, or null when it is eligible.
 * `lifecycle-withdrawn` is not overridable by any filter.
 */
export function rejectionReason(document, filters = {}) {
  if (document.status === 'withdrawn') return 'lifecycle-withdrawn';
  if (document.status === 'superseded' && filters.allowSuperseded !== true) return 'lifecycle-superseded';
  if (filters.surface !== undefined && document.surface !== filters.surface) return 'surface-mismatch';
  if (filters.maxMotionTier !== undefined
      && rank(MOTION_TIERS, document.motion_tier) > rank(MOTION_TIERS, filters.maxMotionTier)) {
    return 'motion-tier-exceeded';
  }
  if (filters.minContrastFloor !== undefined
      && rank(CONTRAST_FLOORS, document.contrast_floor) < rank(CONTRAST_FLOORS, filters.minContrastFloor)) {
    return 'contrast-floor-below-minimum';
  }
  if (filters.minAuthority !== undefined
      && rank(AUTHORITY_LEVELS, document.authority) < rank(AUTHORITY_LEVELS, filters.minAuthority)) {
    return 'authority-below-minimum';
  }
  return null;
}

/**
 * Partition the corpus. `eligible` preserves authored corpus order, so the
 * candidate set is identical for every ranking lane and every run.
 */
export function selectEligible(filters = {}, corpus = CORPUS) {
  assertFilters(filters);
  const eligible = [];
  const rejected = [];
  for (const document of corpus) {
    const reason = rejectionReason(document, filters);
    if (reason === null) eligible.push(document);
    else rejected.push({ id: document.id, rule: reason });
  }
  return {
    filters: Object.freeze({ ...filters }),
    eligible: Object.freeze(eligible),
    eligible_ids: Object.freeze(eligible.map((document) => document.id)),
    rejected: Object.freeze(rejected),
    considered: corpus.length,
  };
}
