// Deterministic lexical baseline: Okapi BM25 with a fixed stopword list and no
// stemming. It exists so the semantic lane has something honest to beat, and so
// the lane can answer at all when no fixture is loaded.

import { CORPUS, documentText, sentenceSpans } from './corpus.mjs';

export const BM25_K1 = 1.2;
export const BM25_B = 0.75;

export const STOPWORDS = Object.freeze(new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'but', 'by', 'do', 'does', 'for', 'from',
  'how', 'in', 'into', 'is', 'it', 'its', 'of', 'on', 'or', 'our', 'should', 'so',
  'that', 'the', 'their', 'then', 'there', 'they', 'this', 'to', 'we', 'what', 'when',
  'where', 'which', 'who', 'why', 'will', 'with', 'you', 'your',
]));

/** Lowercase, split on anything that is not a letter or digit, drop stopwords. */
export function tokenize(text) {
  return text
    .toLocaleLowerCase('en-US')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length > 1 && !STOPWORDS.has(token));
}

/** Build the inverted-index statistics for a document set. */
export function buildLexicalIndex(corpus = CORPUS) {
  const documents = corpus.map((document) => {
    const tokens = tokenize(documentText(document));
    const frequencies = new Map();
    for (const token of tokens) frequencies.set(token, (frequencies.get(token) ?? 0) + 1);
    return { id: document.id, length: tokens.length, frequencies };
  });
  const documentFrequency = new Map();
  for (const entry of documents) {
    for (const token of entry.frequencies.keys()) {
      documentFrequency.set(token, (documentFrequency.get(token) ?? 0) + 1);
    }
  }
  const total = documents.length;
  const averageLength = total === 0 ? 0 : documents.reduce((sum, entry) => sum + entry.length, 0) / total;
  return {
    total,
    averageLength,
    documentFrequency,
    byId: new Map(documents.map((entry) => [entry.id, entry])),
  };
}

/**
 * BM25 score for one document. Statistics come from the whole corpus, not from
 * the eligible subset, so a filter can never change a document's own score.
 */
export function bm25Score(index, documentId, queryTokens) {
  const entry = index.byId.get(documentId);
  if (!entry) return 0;
  let score = 0;
  for (const token of queryTokens) {
    const frequency = entry.frequencies.get(token);
    if (!frequency) continue;
    const df = index.documentFrequency.get(token) ?? 0;
    const idf = Math.log(1 + (index.total - df + 0.5) / (df + 0.5));
    const norm = frequency * (BM25_K1 + 1)
      / (frequency + BM25_K1 * (1 - BM25_B + BM25_B * (entry.length / (index.averageLength || 1))));
    score += idf * norm;
  }
  return score;
}

/**
 * Pick the citation span deterministically: the sentence with the highest
 * query-token overlap, ties broken by earliest offset. This selector is lexical
 * in both lanes — the semantic lane does not choose its own quotations.
 */
export function citationSpan(document, queryTokens) {
  const text = documentText(document);
  const spans = sentenceSpans(document);
  const wanted = new Set(queryTokens);
  let best = spans[0] ?? [0, text.length];
  let bestOverlap = -1;
  for (const span of spans) {
    const tokens = tokenize(text.slice(span[0], span[1]));
    let overlap = 0;
    for (const token of new Set(tokens)) if (wanted.has(token)) overlap += 1;
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      best = span;
    }
  }
  return { start: best[0], end: best[1], overlap: bestOverlap };
}
