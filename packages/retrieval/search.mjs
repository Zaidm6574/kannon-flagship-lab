// Search orchestration.
//
// Order of operations is fixed and is the point of this lane:
//
//   1. deterministic eligibility  -> the candidate set
//   2. ranking (lexical|semantic|hybrid) -> a permutation of that set
//   3. citation binding -> exact offsets into the cited document
//
// Step 2 may only permute. It cannot add a document, remove a document, or
// change any authority-bearing field. `assertReorderingOnly` enforces that at
// runtime on every call, not just in tests.

import { CORPUS, CORPUS_BY_ID, documentText } from './corpus.mjs';
import { selectEligible } from './eligibility.mjs';
import { bm25Score, buildLexicalIndex, citationSpan, tokenize } from './lexical.mjs';
import { documentDigest } from './fixture.mjs';
import { cosine } from './vectors.mjs';

export const MODES = Object.freeze(['lexical', 'semantic', 'hybrid']);
export const RRF_K = 60;

const utf8Compare = (a, b) => Buffer.compare(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));

/**
 * The invariant. Throws unless `ranked` is exactly a permutation of `eligible`.
 * Also refuses a ranking that carries authority fields differing from the
 * authored corpus, so a ranking lane cannot quietly upgrade a document.
 */
export function assertReorderingOnly(eligibleIds, ranked) {
  const rankedIds = ranked.map((entry) => entry.document_id);
  if (rankedIds.length !== eligibleIds.length) {
    throw new Error(`ranking changed the candidate count: ${eligibleIds.length} eligible, ${rankedIds.length} ranked`);
  }
  const seen = new Set();
  for (const id of rankedIds) {
    if (seen.has(id)) throw new Error(`ranking duplicated a candidate: ${id}`);
    seen.add(id);
  }
  for (const id of eligibleIds) {
    if (!seen.has(id)) throw new Error(`ranking dropped an eligible candidate: ${id}`);
  }
  for (const entry of ranked) {
    const source = CORPUS_BY_ID.get(entry.document_id);
    if (!source) throw new Error(`ranking invented a document: ${entry.document_id}`);
    if (entry.authority !== source.authority
        || entry.status !== source.status
        || entry.surface !== source.surface
        || entry.motion_tier !== source.motion_tier
        || entry.contrast_floor !== source.contrast_floor) {
      throw new Error(`ranking altered authority-bearing fields on ${entry.document_id}`);
    }
  }
  return true;
}

function orderBy(entries, scoreOf) {
  return [...entries].sort((a, b) => {
    const difference = scoreOf(b) - scoreOf(a);
    if (difference !== 0) return difference;
    return utf8Compare(a.id, b.id);
  });
}

function rrfFuse(eligible, orderings) {
  const positions = orderings.map((ordering) => new Map(ordering.map((document, index) => [document.id, index])));
  const score = (document) => positions.reduce((total, map) => total + 1 / (RRF_K + (map.get(document.id) ?? 0) + 1), 0);
  return orderBy(eligible, score);
}

function buildResult(document, rank, scores, queryTokens) {
  const text = documentText(document);
  const span = citationSpan(document, queryTokens);
  return {
    rank,
    document_id: document.id,
    title: document.title,
    surface: document.surface,
    motion_tier: document.motion_tier,
    status: document.status,
    contrast_floor: document.contrast_floor,
    authority: document.authority,
    scores,
    citation: {
      document_id: document.id,
      document_sha256: documentDigest(document),
      char_start: span.start,
      char_end: span.end,
      quote: text.slice(span.start, span.end),
    },
  };
}

/**
 * @param {object} options
 * @param {string} options.text            raw query text (drives the lexical lane)
 * @param {object} [options.filters]       deterministic eligibility filters
 * @param {'lexical'|'semantic'|'hybrid'} [options.mode]
 * @param {Float32Array} [options.queryVector]  required for semantic/hybrid
 * @param {Map<string, Float32Array>} [options.documentVectors] required for semantic/hybrid
 * @param {number} [options.topK]
 */
export function search({
  text,
  filters = {},
  mode = 'lexical',
  queryVector = null,
  documentVectors = null,
  topK = 5,
  corpus = CORPUS,
  lexicalIndex = null,
} = {}) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('search requires query text');
  if (!MODES.includes(mode)) throw new Error(`unknown mode: ${mode}`);
  if (mode !== 'lexical' && (!queryVector || !documentVectors)) {
    throw new Error(`mode "${mode}" requires a recorded query vector and document vectors`);
  }

  const selection = selectEligible(filters, corpus);
  const index = lexicalIndex ?? buildLexicalIndex(corpus);
  const queryTokens = tokenize(text);

  const lexicalScores = new Map(selection.eligible.map((d) => [d.id, bm25Score(index, d.id, queryTokens)]));
  const semanticScores = new Map();
  if (mode !== 'lexical') {
    for (const document of selection.eligible) {
      const vector = documentVectors.get(document.id);
      if (!vector) throw new Error(`no recorded vector for eligible document ${document.id}`);
      semanticScores.set(document.id, cosine(queryVector, vector));
    }
  }

  let ordered;
  if (mode === 'lexical') {
    ordered = orderBy(selection.eligible, (d) => lexicalScores.get(d.id));
  } else if (mode === 'semantic') {
    ordered = orderBy(selection.eligible, (d) => semanticScores.get(d.id));
  } else {
    ordered = rrfFuse(
      selection.eligible,
      [
        orderBy(selection.eligible, (d) => lexicalScores.get(d.id)),
        orderBy(selection.eligible, (d) => semanticScores.get(d.id)),
      ],
    );
  }

  const ranked = ordered.map((document, position) => buildResult(document, position + 1, {
    lexical_bm25: lexicalScores.get(document.id),
    semantic_cosine: mode === 'lexical' ? null : semanticScores.get(document.id),
  }, queryTokens));

  assertReorderingOnly(selection.eligible_ids, ranked);

  return {
    mode,
    query: text,
    filters: selection.filters,
    considered: selection.considered,
    eligible_ids: selection.eligible_ids,
    rejected: selection.rejected,
    ranked_ids: Object.freeze(ranked.map((entry) => entry.document_id)),
    results: Object.freeze(ranked.slice(0, topK)),
  };
}

/** Verify that every citation in a response quotes its document byte-for-byte. */
export function verifyCitations(response) {
  for (const result of response.results) {
    const document = CORPUS_BY_ID.get(result.citation.document_id);
    if (!document) throw new Error(`citation names an unknown document: ${result.citation.document_id}`);
    if (result.citation.document_sha256 !== documentDigest(document)) {
      throw new Error(`citation digest does not match ${document.id}`);
    }
    const text = documentText(document);
    const { char_start: start, char_end: end, quote } = result.citation;
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > text.length || start >= end) {
      throw new Error(`citation span is out of range on ${document.id}`);
    }
    if (text.slice(start, end) !== quote) throw new Error(`citation quote is not an exact substring of ${document.id}`);
  }
  return true;
}
