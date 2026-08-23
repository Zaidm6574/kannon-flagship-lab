// Ranking and recall metrics over the authored gold labels.
//
// Every number these functions produce measures agreement with a benchmark the
// same author wrote. That is a self-consistency check on a synthetic corpus, not
// an estimate of retrieval quality on real material.

/** Fraction of gold documents that appear in the top k. */
export function recallAtK(rankedIds, gold, k) {
  if (gold.length === 0) return null;
  const window = new Set(rankedIds.slice(0, k));
  let hits = 0;
  for (const id of gold) if (window.has(id)) hits += 1;
  return hits / gold.length;
}

/** Fraction of the top k that is gold. */
export function precisionAtK(rankedIds, gold, k) {
  if (k <= 0) return null;
  const wanted = new Set(gold);
  const window = rankedIds.slice(0, k);
  if (window.length === 0) return 0;
  let hits = 0;
  for (const id of window) if (wanted.has(id)) hits += 1;
  return hits / window.length;
}

/** Reciprocal rank of the first gold document, or 0 if none is ranked. */
export function reciprocalRank(rankedIds, gold) {
  const wanted = new Set(gold);
  for (let index = 0; index < rankedIds.length; index += 1) {
    if (wanted.has(rankedIds[index])) return 1 / (index + 1);
  }
  return 0;
}

/** Binary-gain nDCG at k with the ideal ranking as the denominator. */
export function ndcgAtK(rankedIds, gold, k) {
  if (gold.length === 0) return null;
  const wanted = new Set(gold);
  let dcg = 0;
  const window = rankedIds.slice(0, k);
  for (let index = 0; index < window.length; index += 1) {
    if (wanted.has(window[index])) dcg += 1 / Math.log2(index + 2);
  }
  let ideal = 0;
  for (let index = 0; index < Math.min(k, gold.length); index += 1) ideal += 1 / Math.log2(index + 2);
  return ideal === 0 ? null : dcg / ideal;
}

const mean = (values) => (values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length);

/** Round to 6 decimals so recorded metrics compare exactly across runs. */
export const round6 = (value) => (value === null ? null : Math.round(value * 1e6) / 1e6);

/**
 * Aggregate one lane over a set of {query, rankedIds} rows.
 * `k` defaults to 5. Per-query rows are returned so a regression can be
 * attributed to a specific query rather than to a moved average.
 */
export function evaluate(rows, k = 5) {
  const perQuery = rows.map(({ query, rankedIds }) => ({
    query_id: query.id,
    seeded: query.seeded,
    gold: [...query.gold],
    top_k: rankedIds.slice(0, k),
    [`recall_at_${k}`]: round6(recallAtK(rankedIds, query.gold, k)),
    [`precision_at_${k}`]: round6(precisionAtK(rankedIds, query.gold, k)),
    [`ndcg_at_${k}`]: round6(ndcgAtK(rankedIds, query.gold, k)),
    mrr: round6(reciprocalRank(rankedIds, query.gold)),
    first_gold_rank: (() => {
      const wanted = new Set(query.gold);
      const index = rankedIds.findIndex((id) => wanted.has(id));
      return index === -1 ? null : index + 1;
    })(),
  }));
  const pick = (key) => perQuery.map((row) => row[key]).filter((value) => value !== null);
  return {
    k,
    query_count: perQuery.length,
    [`recall_at_${k}`]: round6(mean(pick(`recall_at_${k}`))),
    [`precision_at_${k}`]: round6(mean(pick(`precision_at_${k}`))),
    [`ndcg_at_${k}`]: round6(mean(pick(`ndcg_at_${k}`))),
    mrr: round6(mean(pick('mrr'))),
    per_query: perQuery,
  };
}

/** Top-k set overlap between two orderings, averaged over rows. */
export function topKAgreement(a, b, k) {
  const scores = a.map((rowA, index) => {
    const setA = new Set(rowA.slice(0, k));
    const setB = new Set(b[index].slice(0, k));
    let shared = 0;
    for (const id of setA) if (setB.has(id)) shared += 1;
    const denominator = Math.max(setA.size, setB.size);
    return denominator === 0 ? 1 : shared / denominator;
  });
  return round6(mean(scores));
}
