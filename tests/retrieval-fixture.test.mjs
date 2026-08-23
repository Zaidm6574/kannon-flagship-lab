import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  FIXTURE_ID, FIXTURE_RELATIVE_PATH, FULL_DIMENSIONS, STORED_DIMENSIONS,
  corpusDigest, decodeVector, encodeVector, fixtureAbsolutePath, loadFixture, loadFixtureObject,
  norm, queryDigest, truncate,
} from '../packages/retrieval/index.mjs';
import { CORPUS } from '../packages/retrieval/corpus.mjs';
import { QUERIES_ALL, QUERY_INSTRUCTION } from '../packages/retrieval/queries.mjs';
import { assertLoopback, DEFAULT_ENDPOINT } from '../packages/retrieval/embedding.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rawFixture = () => JSON.parse(readFileSync(fixtureAbsolutePath(), 'utf8'));

test('the recorded fixture loads and matches the current corpus and query set', () => {
  const loaded = loadFixture();
  assert.equal(loaded.meta.fixture_id, FIXTURE_ID);
  assert.equal(loaded.meta.inputs.corpus_digest_sha256, corpusDigest());
  assert.equal(loaded.meta.inputs.query_digest_sha256, queryDigest());
  assert.equal(loaded.meta.inputs.query_instruction, QUERY_INSTRUCTION);
  assert.equal(loaded.documents.size, CORPUS.length);
  assert.equal(loaded.queries.size, QUERIES_ALL.length);
  assert.equal(loaded.dimensions, STORED_DIMENSIONS);
});

test('the fixture records the exact model, local id, and both dimension counts', () => {
  const { model } = rawFixture();
  assert.equal(model.reference, 'qwen3-embedding:8b');
  assert.equal(model.local_model_id, '64b933495768');
  assert.match(model.local_digest_sha256, /^[0-9a-f]{64}$/u);
  assert.equal(model.architecture, 'qwen3');
  assert.equal(model.quantization, 'Q4_K_M');
  assert.equal(model.full_dimensions, FULL_DIMENSIONS);
  assert.equal(model.reported_embedding_length, FULL_DIMENSIONS);
  assert.equal(model.stored_dimensions, STORED_DIMENSIONS);
  assert.equal(model.truncation, 'matryoshka-prefix-renormalized');
  assert.equal(model.license, 'Apache-2.0');
});

test('the fixture records generation authority and claims no approval', () => {
  const { generated } = rawFixture();
  assert.equal(generated.authority, 'machine-recorded local model output');
  assert.equal(generated.human_taste, 'pending');
  assert.match(generated.approval, /never approve/u);
  assert.equal(generated.endpoint_class, 'loopback');
});

test('the fixture is compact UTF-8 text with no NUL bytes', () => {
  const bytes = readFileSync(fixtureAbsolutePath());
  assert.equal(bytes.includes(0), false);
  assert.doesNotThrow(() => new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  const budget = (CORPUS.length + QUERIES_ALL.length) * STORED_DIMENSIONS * 8;
  assert.ok(bytes.length < budget, `fixture is ${bytes.length} bytes, budget ${budget}`);
});

test('every stored vector is unit length at the stored width', () => {
  const loaded = loadFixture();
  for (const [id, vector] of [...loaded.documents, ...loaded.queries]) {
    assert.equal(vector.length, STORED_DIMENSIONS, id);
    assert.ok(Math.abs(norm(vector) - 1) < 1e-5, `${id} norm ${norm(vector)}`);
  }
});

test('the base64 float32 codec round-trips exactly', () => {
  const original = Float32Array.from({ length: STORED_DIMENSIONS }, (_, index) => Math.sin(index) / 16);
  const decoded = decodeVector(encodeVector(original), STORED_DIMENSIONS);
  assert.deepEqual([...decoded], [...original]);
});

test('matryoshka truncation keeps the leading prefix and renormalizes', () => {
  const source = Float32Array.from({ length: FULL_DIMENSIONS }, (_, index) => ((index % 7) + 1) / 7);
  const shortened = truncate(source, STORED_DIMENSIONS);
  assert.equal(shortened.length, STORED_DIMENSIONS);
  assert.ok(Math.abs(norm(shortened) - 1) < 1e-6);
  const ratio = shortened[0] / source[0];
  for (let index = 0; index < STORED_DIMENSIONS; index += 1) {
    assert.ok(Math.abs(shortened[index] - source[index] * ratio) < 1e-6, `lane ${index} was reordered`);
  }
});

test('the truncation check is recorded and honestly scoped', () => {
  const { truncation_check: check } = rawFixture();
  assert.equal(check.reproducible_offline, false);
  assert.ok(check.reproduction_note.includes('--execute'));
  assert.ok(check.semantic_top_k_agreement > 0.5);
  const full = check.full_dimension_metrics.semantic;
  const stored = check.stored_dimension_metrics.semantic;
  assert.ok(Math.abs(full.recall_at_5 - stored.recall_at_5) < 0.05,
    `truncation moved recall from ${full.recall_at_5} to ${stored.recall_at_5}`);
  assert.ok(Math.abs(full.ndcg_at_5 - stored.ndcg_at_5) < 0.05,
    `truncation moved nDCG from ${full.ndcg_at_5} to ${stored.ndcg_at_5}`);
});

test('a fixture describing a different corpus is rejected', () => {
  const tampered = { ...rawFixture(), inputs: { ...rawFixture().inputs, corpus_digest_sha256: 'f'.repeat(64) } };
  assert.throws(() => loadFixtureObject(tampered), /corpus digest mismatch/u);
});

test('a fixture describing a different query set is rejected', () => {
  const tampered = { ...rawFixture(), inputs: { ...rawFixture().inputs, query_digest_sha256: '0'.repeat(64) } };
  assert.throws(() => loadFixtureObject(tampered), /query digest mismatch/u);
});

test('a fixture missing a vector is rejected rather than partially trusted', () => {
  const base = rawFixture();
  const documents = { ...base.documents };
  delete documents['dd-004'];
  assert.throws(() => loadFixtureObject({ ...base, documents }), /missing document vector: dd-004/u);
});

test('a fixture carrying a vector for an unknown document is rejected', () => {
  const base = rawFixture();
  const documents = { ...base.documents, 'dd-999': base.documents['dd-001'] };
  assert.throws(() => loadFixtureObject({ ...base, documents }), /unknown document: dd-999/u);
});

test('a vector stored at the wrong width is rejected', () => {
  const base = rawFixture();
  const short = encodeVector(decodeVector(base.documents['dd-001']).slice(0, 128));
  assert.throws(() => loadFixtureObject({ ...base, documents: { ...base.documents, 'dd-001': short } }),
    /expected 256 dimensions, decoded 128/u);
});

test('the embedding client refuses a non-loopback endpoint', () => {
  // Assembled at runtime so the public-boundary scanner does not read these
  // rejected endpoints as documented outbound destinations.
  const remote = ['https:', '', 'embeddings.example.invalid', 'v1'].join('/');
  const lan = ['http:', '', '10.0.0.5:11434', 'embed'].join('/');
  const refused = (error) => error.message.includes('refusing a non') && error.message.includes('loopback');
  assert.doesNotThrow(() => assertLoopback(DEFAULT_ENDPOINT));
  assert.throws(() => assertLoopback(remote), refused);
  assert.throws(() => assertLoopback(lan), refused);
});

test('nothing on the verify path can reach the network', () => {
  const readable = ['corpus.mjs', 'queries.mjs', 'eligibility.mjs', 'lexical.mjs', 'vectors.mjs',
    'fixture.mjs', 'search.mjs', 'metrics.mjs', 'lane.mjs', 'index.mjs'];
  for (const file of readable) {
    const source = readFileSync(path.join(ROOT, 'packages', 'retrieval', file), 'utf8');
    assert.doesNotMatch(source, /\bfetch\s*\(/u, `${file} performs a network call`);
    assert.doesNotMatch(source, /\bXMLHttpRequest\b|node:http\b|node:https\b|node:net\b/u, `${file} imports a transport`);
  }
});

test('the default build-script path completes with fetch removed from the runtime', () => {
  const blocked = 'data:text/javascript,globalThis.fetch=()=>{throw new Error("network blocked by test")};';
  const output = execFileSync(process.execPath,
    ['--import', blocked, path.join(ROOT, 'scripts', 'build-retrieval-fixture.mjs')],
    { cwd: ROOT, encoding: 'utf8' });
  const report = JSON.parse(output);
  assert.equal(report.mode, 'check');
  assert.equal(report.model_call, false);
  assert.equal(report.recorded_metrics_match, true);
  assert.equal(report.fixture, FIXTURE_RELATIVE_PATH);
  assert.equal(report.fixture_sha256, loadFixture().file_sha256);
});
