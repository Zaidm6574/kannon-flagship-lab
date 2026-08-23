import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  laneMetricSnapshot, loadFixture, ndcgAtK, precisionAtK, recallAtK, reciprocalRank, runLane,
  search, topKAgreement,
} from '../packages/retrieval/index.mjs';
import { QUERIES_ALL, SEEDED_QUERY_IDS } from '../packages/retrieval/queries.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = loadFixture();
const lane = runLane(fixture);
const evidence = JSON.parse(readFileSync(path.join(ROOT, 'evidence', 'retrieval-lane.json'), 'utf8'));

test('metric primitives behave as defined', () => {
  assert.equal(recallAtK(['a', 'b', 'c'], ['b', 'z'], 3), 0.5);
  assert.equal(recallAtK(['a', 'b', 'c'], ['b', 'z'], 1), 0);
  assert.equal(precisionAtK(['a', 'b', 'c'], ['b'], 2), 0.5);
  assert.equal(reciprocalRank(['a', 'b', 'c'], ['c']), 1 / 3);
  assert.equal(reciprocalRank(['a', 'b'], ['z']), 0);
  assert.equal(ndcgAtK(['a', 'b'], ['a'], 2), 1);
  assert.ok(Math.abs(ndcgAtK(['b', 'a'], ['a'], 2) - 1 / Math.log2(3)) < 1e-12);
  assert.equal(topKAgreement([['a', 'b']], [['a', 'c']], 2), 0.5);
});

test('recomputing every metric offline reproduces the recorded fixture block exactly', () => {
  assert.deepEqual(laneMetricSnapshot(lane), fixture.meta.recorded_metrics);
});

test('the recorded evidence file agrees with a fresh recomputation', () => {
  assert.deepEqual(evidence.metrics, laneMetricSnapshot(lane));
  assert.equal(evidence.fixture.sha256, fixture.file_sha256);
  assert.equal(evidence.corpus.corpus_digest_sha256, fixture.meta.inputs.corpus_digest_sha256);
  assert.equal(evidence.corpus.query_digest_sha256, fixture.meta.inputs.query_digest_sha256);
  assert.equal(evidence.verification.model_call_in_verify, false);
  assert.equal(evidence.status, 'observed');
});

test('the lane runs the declared corpus and query counts', () => {
  assert.equal(lane.document_count, 18);
  assert.equal(lane.query_count, 22);
  assert.ok(lane.query_count >= 15 && lane.query_count <= 25);
  assert.ok(lane.document_count >= 12 && lane.document_count <= 20);
  assert.equal(lane.k, 5);
});

test('every mode is scored, including the deterministic lexical baseline', () => {
  for (const mode of ['lexical', 'semantic', 'hybrid']) {
    const evaluation = lane.lanes[mode];
    assert.equal(evaluation.query_count, QUERIES_ALL.length, mode);
    assert.ok(evaluation.recall_at_5 >= 0 && evaluation.recall_at_5 <= 1, mode);
    assert.ok(evaluation.mrr > 0, mode);
    assert.equal(evaluation.per_query.length, QUERIES_ALL.length, mode);
  }
});

test('the metrics are recomputed, not read back, and stay stable across runs', () => {
  const again = runLane(loadFixture());
  assert.deepEqual(laneMetricSnapshot(again), laneMetricSnapshot(lane));
  for (const mode of ['lexical', 'semantic', 'hybrid']) {
    assert.deepEqual(
      again.responses[mode].map(({ response }) => [...response.ranked_ids]),
      lane.responses[mode].map(({ response }) => [...response.ranked_ids]),
      mode,
    );
  }
});

test('the seeded split is labelled seeded and is separated from the natural queries', () => {
  const split = lane.seeded_split;
  assert.deepEqual([...split.seeded_query_ids].sort(), [...SEEDED_QUERY_IDS].sort());
  assert.equal(split.seeded.lexical.query_count, 2);
  assert.equal(split.natural.lexical.query_count, QUERIES_ALL.length - 2);
  assert.equal(split.seeded.lexical.recall_at_5, 0, 'the seeded cases must actually defeat the lexical baseline');
  assert.equal(split.seeded.semantic.recall_at_5, 1, 'the seeded cases must actually be recovered semantically');
  assert.ok(split.natural.lexical.recall_at_5 > 0.5, 'the natural queries must not be rigged against the baseline');
  for (const id of SEEDED_QUERY_IDS) {
    const query = QUERIES_ALL.find((entry) => entry.id === id);
    assert.equal(query.seeded, true);
    assert.match(query.note, /Seeded\./u);
  }
});

test('a seeded query really has zero corpus term overlap, so the baseline has nothing to rank on', () => {
  for (const id of SEEDED_QUERY_IDS) {
    const query = QUERIES_ALL.find((entry) => entry.id === id);
    const response = search({ text: query.text, filters: query.filters, mode: 'lexical', topK: 50 });
    for (const result of response.results) {
      assert.equal(result.scores.lexical_bm25, 0, `${id} gave ${result.document_id} a non-zero lexical score`);
    }
  }
});

test('the semantic lane beats the baseline on the seeded cases and does not collapse on the natural ones', () => {
  const { seeded, natural } = lane.seeded_split;
  assert.ok(seeded.semantic.mrr > seeded.lexical.mrr);
  assert.ok(seeded.semantic.ndcg_at_5 > seeded.lexical.ndcg_at_5);
  assert.ok(natural.semantic.recall_at_5 >= natural.lexical.recall_at_5);
});

test('the two lanes disagree enough for the comparison to be meaningful', () => {
  assert.ok(lane.lexical_vs_semantic_top_k_agreement < 1, 'identical orderings would make the comparison vacuous');
  assert.ok(lane.lexical_vs_semantic_top_k_agreement > 0.3);
});

test('the published integration snippet cannot drift from the recorded metrics', () => {
  const doc = readFileSync(path.join(ROOT, 'evidence', 'retrieval-integration.md'), 'utf8');
  const snapshot = laneMetricSnapshot(lane);
  const check = fixture.meta.truncation_check;
  const three = (value) => value.toFixed(3);
  const quoted = [
    ['lexical', `| lexical BM25 | ${three(snapshot.lexical.recall_at_5)} | ${three(snapshot.lexical.ndcg_at_5)} | ${three(snapshot.lexical.mrr)} |`],
    ['semantic', `| semantic | ${three(snapshot.semantic.recall_at_5)} | ${three(snapshot.semantic.ndcg_at_5)} | ${three(snapshot.semantic.mrr)} |`],
    ['hybrid', `| hybrid (RRF) | ${three(snapshot.hybrid.recall_at_5)} | ${three(snapshot.hybrid.ndcg_at_5)} | ${three(snapshot.hybrid.mrr)} |`],
    ['non-seeded authored split', `| 20 non-seeded authored queries | ${three(snapshot.seeded_split.natural.lexical.recall_at_5)} | ${three(snapshot.seeded_split.natural.semantic.recall_at_5)} |`],
    ['seeded split', `| 2 **seeded** queries | ${three(snapshot.seeded_split.seeded.lexical.recall_at_5)} | ${three(snapshot.seeded_split.seeded.semantic.recall_at_5)} |`],
  ];
  for (const [label, row] of quoted) assert.ok(doc.includes(row), `${label} row is stale: expected "${row}"`);
  assert.ok(doc.includes(`${three(check.semantic_top_k_agreement)} top-5 set agreement`), 'truncation agreement figure is stale');
  assert.ok(doc.includes(String(fixture.meta.model.local_model_id)), 'local model id is missing from the snippet');
  assert.ok(doc.includes('Apache-2.0'), 'license is missing from the snippet');
  assert.match(doc, /seeded pair \(`q-10`, `q-22`\) is constructed, not discovered/u);
});

test('every limit that would inflate these numbers is recorded', () => {
  const joined = evidence.limits.join(' ').toLowerCase();
  for (const phrase of ['synthetic', 'seeded', 'self-consistency', 'pending']) {
    assert.ok(joined.includes(phrase), `missing limit language: ${phrase}`);
  }
  assert.equal(evidence.corpus.label_provenance,
    'gold sets are author-assigned by construction, not independent human annotation');
  assert.match(evidence.authority.scope, /may not approve taste/u);
});
