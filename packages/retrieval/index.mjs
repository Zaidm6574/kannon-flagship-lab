// Public surface of the retrieval lane.
//
// The contract in one line: deterministic eligibility decides WHAT may be
// returned, ranking decides only in WHICH ORDER, and every result quotes its
// source document by exact offset and digest.

export {
  AUTHORITY_LEVELS, CONTRAST_FLOORS, CORPUS, CORPUS_BY_ID, LIFECYCLE_STATES,
  MOTION_TIERS, SURFACES, documentText, sentenceSpans,
} from './corpus.mjs';
export { QUERIES_ALL, QUERY_INSTRUCTION, SEEDED_QUERY_IDS, queryText } from './queries.mjs';
export { RULES, rejectionReason, selectEligible } from './eligibility.mjs';
export { BM25_B, BM25_K1, bm25Score, buildLexicalIndex, citationSpan, tokenize } from './lexical.mjs';
export { cosine, decodeVector, encodeVector, normalize, norm, truncate } from './vectors.mjs';
export {
  FIXTURE_ID, FIXTURE_RELATIVE_PATH, FIXTURE_SCHEMA_VERSION, FULL_DIMENSIONS, STORED_DIMENSIONS,
  corpusDigest, documentDigest, fixtureAbsolutePath, loadFixture, loadFixtureObject, queryDigest,
} from './fixture.mjs';
export { MODES, RRF_K, assertReorderingOnly, search, verifyCitations } from './search.mjs';
export {
  evaluate, ndcgAtK, precisionAtK, recallAtK, reciprocalRank, round6, topKAgreement,
} from './metrics.mjs';
export { DEFAULT_K, laneMetricSnapshot, runLane } from './lane.mjs';
