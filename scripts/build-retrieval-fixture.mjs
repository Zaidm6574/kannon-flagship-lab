#!/usr/bin/env node
// Regenerate or check the recorded retrieval fixture.
//
//   node scripts/build-retrieval-fixture.mjs            # default: CHECK, no model call
//   node scripts/build-retrieval-fixture.mjs --execute  # calls the loopback model and rewrites
//
// The default path is offline on purpose. Without `--execute` this script never
// opens a socket: it revalidates the checked-in fixture against the current
// corpus digests and recomputes every metric from the stored vectors.

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { CORPUS, documentText } from '../packages/retrieval/corpus.mjs';
import { QUERIES_ALL, QUERY_INSTRUCTION, queryText } from '../packages/retrieval/queries.mjs';
import {
  DEFAULT_ENDPOINT, DEFAULT_MODEL_TAG, TAGS_ENDPOINT, describeModel, embedEach,
} from '../packages/retrieval/embedding.mjs';
import {
  FIXTURE_ID, FIXTURE_RELATIVE_PATH, FIXTURE_SCHEMA_VERSION, FULL_DIMENSIONS, STORED_DIMENSIONS,
  corpusDigest, fixtureAbsolutePath, loadFixture, loadFixtureObject, queryDigest,
} from '../packages/retrieval/fixture.mjs';
import { encodeVector, normalize, truncate } from '../packages/retrieval/vectors.mjs';
import { laneMetricSnapshot, runLane } from '../packages/retrieval/lane.mjs';
import { topKAgreement } from '../packages/retrieval/metrics.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EVIDENCE_PATH = path.resolve(HERE, '..', 'evidence', 'retrieval-lane.json');
const EVIDENCE_RELATIVE_PATH = 'evidence/retrieval-lane.json';

function parseArgs(argv) {
  const options = { execute: false, json: false };
  for (const arg of argv) {
    if (arg === '--execute') options.execute = true;
    else if (arg === '--json') options.json = true;
    else if (arg === '--check') options.execute = false;
    else throw new Error(`unknown argument: ${arg}`);
  }
  return options;
}

function toMap(ids, vectors) {
  return new Map(ids.map((id, index) => [id, vectors[index]]));
}

async function generate() {
  const model = await describeModel({ tagsEndpoint: TAGS_ENDPOINT, model: DEFAULT_MODEL_TAG });
  process.stderr.write(`local model: ${model.reference} (${model.local_model_id}, ${model.quantization})\n`);

  const documentIds = CORPUS.map((document) => document.id);
  const queryIds = QUERIES_ALL.map((query) => query.id);
  const report = (label) => (done, total) => process.stderr.write(`  ${label} ${done}/${total}\r`);

  const rawDocuments = await embedEach(CORPUS.map(documentText), { onProgress: report('documents') });
  const rawQueries = await embedEach(QUERIES_ALL.map(queryText), { onProgress: report('queries  ') });
  process.stderr.write('\n');

  for (const vector of [...rawDocuments, ...rawQueries]) {
    if (vector.length !== FULL_DIMENSIONS) throw new Error(`model returned ${vector.length} dimensions, expected ${FULL_DIMENSIONS}`);
  }

  const fullFixture = {
    documents: toMap(documentIds, rawDocuments.map((values) => normalize(Float32Array.from(values)))),
    queries: toMap(queryIds, rawQueries.map((values) => normalize(Float32Array.from(values)))),
  };
  const storedFixture = {
    documents: toMap(documentIds, rawDocuments.map((values) => truncate(Float32Array.from(values), STORED_DIMENSIONS))),
    queries: toMap(queryIds, rawQueries.map((values) => truncate(Float32Array.from(values), STORED_DIMENSIONS))),
  };

  const fullLane = runLane(fullFixture);
  const storedLane = runLane(storedFixture);
  const rankedIds = (lane, mode) => lane.responses[mode].map(({ response }) => [...response.ranked_ids]);

  const truncationCheck = {
    compared: `${FULL_DIMENSIONS}-dimension baseline vs ${STORED_DIMENSIONS}-dimension stored prefix`,
    method: 'leading-prefix truncation followed by L2 renormalization',
    full_dimension_metrics: laneMetricSnapshot(fullLane),
    stored_dimension_metrics: laneMetricSnapshot(storedLane),
    semantic_top_k_agreement: topKAgreement(
      rankedIds(fullLane, 'semantic'),
      rankedIds(storedLane, 'semantic'),
      storedLane.k,
    ),
    reproducible_offline: false,
    reproduction_note: `Only the ${STORED_DIMENSIONS}-dimension side is stored. The ${FULL_DIMENSIONS}-dimension figures are a generation-time observation and can only be re-derived by rerunning this script with --execute against the same local model.`,
  };

  const fixture = {
    schema_version: FIXTURE_SCHEMA_VERSION,
    fixture_id: FIXTURE_ID,
    generated: {
      authority: 'machine-recorded local model output',
      approval: 'none; automation in this repository can reject, never approve',
      human_taste: 'pending',
      method: 'one request per input against a loopback embedding server',
      command: 'node scripts/build-retrieval-fixture.mjs --execute',
      endpoint_class: 'loopback',
      determinism: 'the model call itself is not guaranteed bit-identical across runs; everything downstream of this file is',
    },
    model: {
      reference: model.reference,
      local_model_id: model.local_model_id,
      local_digest_sha256: model.local_digest_sha256,
      architecture: model.architecture,
      parameter_size: model.parameter_size,
      quantization: model.quantization,
      reported_embedding_length: model.reported_embedding_length,
      full_dimensions: FULL_DIMENSIONS,
      stored_dimensions: STORED_DIMENSIONS,
      truncation: 'matryoshka-prefix-renormalized',
      license: 'Apache-2.0',
      license_source: 'the official model card for this model family',
    },
    inputs: {
      corpus: 'fully synthetic design directions authored in this repository',
      document_count: CORPUS.length,
      query_count: QUERIES_ALL.length,
      corpus_digest_sha256: corpusDigest(),
      query_digest_sha256: queryDigest(),
      query_instruction: QUERY_INSTRUCTION,
      document_input: 'title, newline, body',
    },
    encoding: {
      format: 'base64-float32le',
      description: 'little-endian IEEE-754 binary32 lanes, base64 encoded, unit-normalized before encoding',
      dimensions: STORED_DIMENSIONS,
    },
    truncation_check: truncationCheck,
    recorded_metrics: laneMetricSnapshot(storedLane),
    documents: Object.fromEntries(documentIds.map((id) => [id, encodeVector(storedFixture.documents.get(id))])),
    queries: Object.fromEntries(queryIds.map((id) => [id, encodeVector(storedFixture.queries.get(id))])),
  };

  loadFixtureObject(fixture);
  writeFileSync(fixtureAbsolutePath(), `${JSON.stringify(fixture, null, 2)}\n`, 'utf8');
  return fixture;
}

function buildEvidence(loaded, lane) {
  const meta = loaded.meta;
  return {
    schema_version: 1,
    record_id: 'kannon-flagship-retrieval-lane-v1',
    subject: 'public synthetic semantic-retrieval lane',
    status: 'observed',
    authority: {
      generation: meta.generated.authority,
      approval: meta.generated.approval,
      human_taste: meta.generated.human_taste,
      scope: 'automation in this lane may reject a candidate; it may not approve taste, authorize a release, or promote a document',
    },
    model: meta.model,
    corpus: {
      nature: 'fully synthetic, authored in this repository',
      document_count: meta.inputs.document_count,
      query_count: meta.inputs.query_count,
      corpus_digest_sha256: meta.inputs.corpus_digest_sha256,
      query_digest_sha256: meta.inputs.query_digest_sha256,
      label_provenance: 'gold sets are author-assigned by construction, not independent human annotation',
    },
    fixture: {
      repository_location: FIXTURE_RELATIVE_PATH,
      sha256: loaded.file_sha256,
      byte_size: loaded.byte_size,
      encoding: meta.encoding.format,
    },
    invariant: {
      statement: 'deterministic eligibility runs first; ranking may only permute the eligible set',
      enforced_by: 'packages/retrieval/search.mjs assertReorderingOnly, called on every search',
      never: ['add a document', 'remove a document', 'change status, authority, surface, motion tier, or contrast floor'],
    },
    metrics: laneMetricSnapshot(lane),
    truncation_check: meta.truncation_check,
    verification: {
      offline: true,
      commands: [
        'node --test tests/retrieval-fixture.test.mjs tests/retrieval-invariants.test.mjs tests/retrieval-metrics.test.mjs tests/retrieval-mutation.test.mjs',
        'node scripts/build-retrieval-fixture.mjs',
      ],
      model_call_in_verify: false,
    },
    limits: [
      'The corpus, the queries, and the gold labels are synthetic and written by the same author, so every metric here is a self-consistency measurement of an authored benchmark.',
      'Eighteen documents and twenty-two queries cannot estimate behaviour at corpus scale; absolute numbers do not transfer.',
      'Two queries are seeded to defeat term overlap. They demonstrate that the semantic lane can recover a case the lexical lane misses; they are not evidence of how often that happens naturally.',
      'The embedding step is a local model call and is not guaranteed bit-identical across runs, hosts, or model reinstalls. Only the recorded fixture is reproducible.',
      `Metrics at ${meta.model.full_dimensions} dimensions were observed at generation time and cannot be re-derived offline; only the ${meta.model.stored_dimensions}-dimension side is stored.`,
      'No relevance judgement, latency figure, throughput figure, or cost figure from any other system is claimed here.',
      'Human taste is pending. No result in this lane is an approval.',
    ],
  };
}

function writeEvidence(loaded, lane) {
  const evidence = buildEvidence(loaded, lane);
  writeFileSync(EVIDENCE_PATH, `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
  return evidence;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.execute) {
    process.stderr.write(`regenerating from ${DEFAULT_ENDPOINT}\n`);
    await generate();
  }
  const loaded = loadFixture();
  const lane = runLane(loaded);
  const recorded = JSON.stringify(loaded.meta.recorded_metrics);
  const recomputed = JSON.stringify(laneMetricSnapshot(lane));
  const drift = recorded !== recomputed;
  if (options.execute) writeEvidence(loaded, lane);

  const report = {
    mode: options.execute ? 'execute' : 'check',
    model_call: options.execute,
    fixture: FIXTURE_RELATIVE_PATH,
    fixture_sha256: loaded.file_sha256,
    evidence: EVIDENCE_RELATIVE_PATH,
    documents: loaded.documents.size,
    queries: loaded.queries.size,
    dimensions: loaded.dimensions,
    metrics: laneMetricSnapshot(lane),
    recorded_metrics_match: !drift,
  };
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (drift) {
    process.stderr.write('recorded metrics do not match a fresh recomputation from the stored vectors\n');
    process.exitCode = 1;
  }
}

function isMain() {
  if (!process.argv[1]) return false;
  return import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
}

if (isMain()) {
  main().catch((error) => {
    process.stderr.write(`build-retrieval-fixture: ${error.message}\n`);
    process.exitCode = 2;
  });
}

export { buildEvidence, generate, parseArgs };
