// The whole evaluation, offline, from a recorded fixture. No network, no clock,
// no randomness — the same fixture always produces the same object.

import { CORPUS } from './corpus.mjs';
import { QUERIES_ALL } from './queries.mjs';
import { buildLexicalIndex } from './lexical.mjs';
import { evaluate, topKAgreement } from './metrics.mjs';
import { search, verifyCitations } from './search.mjs';

export const DEFAULT_K = 5;

/**
 * Run every query through every mode.
 * @param {{documents: Map<string, Float32Array>, queries: Map<string, Float32Array>}} fixture
 */
export function runLane(fixture, { k = DEFAULT_K, queries = QUERIES_ALL, corpus = CORPUS } = {}) {
  const lexicalIndex = buildLexicalIndex(corpus);
  const responses = { lexical: [], semantic: [], hybrid: [] };

  for (const query of queries) {
    const queryVector = fixture.queries.get(query.id);
    if (!queryVector) throw new Error(`no recorded vector for query ${query.id}`);
    for (const mode of ['lexical', 'semantic', 'hybrid']) {
      const response = search({
        text: query.text,
        filters: query.filters,
        mode,
        queryVector,
        documentVectors: fixture.documents,
        topK: k,
        corpus,
        lexicalIndex,
      });
      verifyCitations(response);
      responses[mode].push({ query, response });
    }
  }

  const rowsFor = (mode) => responses[mode].map(({ query, response }) => ({ query, rankedIds: [...response.ranked_ids] }));
  const lanes = {
    lexical: evaluate(rowsFor('lexical'), k),
    semantic: evaluate(rowsFor('semantic'), k),
    hybrid: evaluate(rowsFor('hybrid'), k),
  };

  const seededIds = new Set(queries.filter((query) => query.seeded).map((query) => query.id));
  const subset = (mode, wantSeeded) => evaluate(
    rowsFor(mode).filter(({ query }) => seededIds.has(query.id) === wantSeeded),
    k,
  );

  return {
    k,
    document_count: corpus.length,
    query_count: queries.length,
    lanes,
    seeded_split: {
      seeded_query_ids: [...seededIds],
      seeded: { lexical: summarize(subset('lexical', true), k), semantic: summarize(subset('semantic', true), k) },
      natural: { lexical: summarize(subset('lexical', false), k), semantic: summarize(subset('semantic', false), k) },
    },
    lexical_vs_semantic_top_k_agreement: topKAgreement(
      rowsFor('lexical').map((row) => row.rankedIds),
      rowsFor('semantic').map((row) => row.rankedIds),
      k,
    ),
    responses,
  };
}

function summarize(evaluation, k) {
  return {
    query_count: evaluation.query_count,
    [`recall_at_${k}`]: evaluation[`recall_at_${k}`],
    [`ndcg_at_${k}`]: evaluation[`ndcg_at_${k}`],
    mrr: evaluation.mrr,
  };
}

/** The metric block recorded into the fixture and reproduced offline by tests. */
export function laneMetricSnapshot(lane) {
  const { k } = lane;
  const compact = (evaluation) => ({
    [`recall_at_${k}`]: evaluation[`recall_at_${k}`],
    [`precision_at_${k}`]: evaluation[`precision_at_${k}`],
    [`ndcg_at_${k}`]: evaluation[`ndcg_at_${k}`],
    mrr: evaluation.mrr,
  });
  return {
    k,
    lexical: compact(lane.lanes.lexical),
    semantic: compact(lane.lanes.semantic),
    hybrid: compact(lane.lanes.hybrid),
    seeded_split: lane.seeded_split,
    lexical_vs_semantic_top_k_agreement: lane.lexical_vs_semantic_top_k_agreement,
  };
}
