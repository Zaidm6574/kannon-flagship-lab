import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  DirectionTraceError,
  renderRetrievedFlagship,
  validateDirectionTrace,
} from '../packages/pipeline/index.mjs';
import { assertFlagshipQuality } from '../packages/quality/index.mjs';
import {
  CORPUS_BY_ID,
  documentDigest,
  documentText,
  loadFixture,
} from '../packages/retrieval/index.mjs';
import {
  flagshipInputSha256,
  hashJson,
  renderFlagship,
  sha256Bytes,
} from '../packages/runtime/index.mjs';

const readJson = (relative) => JSON.parse(readFileSync(new URL(relative, import.meta.url), 'utf8'));
const fixture = () => ({
  brief: readJson('../evidence/demo-brief.json'),
  contract: readJson('../evidence/demo-contract.json'),
  retrieval: readJson('../fixtures/morrow-pine-air.retrieval.json'),
});

function resealTrace(trace) {
  const core = {
    schemaVersion: trace.schemaVersion,
    kind: trace.kind,
    pipelineId: trace.pipelineId,
    fixture: trace.fixture,
    query: trace.query,
    selection: trace.selection,
    directions: trace.directions,
  };
  trace.traceSha256 = hashJson(core);
  return trace;
}

test('normal renderFlagship remains usable and keeps its original two-input digest', () => {
  const { brief, contract } = fixture();
  const bundle = renderFlagship({ brief, contract });
  assert.equal(bundle.manifest.directionTrace, null);
  assert.equal(bundle.inputSha256, hashJson({ brief, contract }));
  assert.doesNotMatch(bundle.files['index.html'], /data-fl-direction-(?:trace|ids|summary)=/u);
});

test('recorded semantic retrieval becomes a verified, visible, hash-bound render input', () => {
  const { brief, contract, retrieval } = fixture();
  const bundle = renderRetrievedFlagship({ brief, contract, retrieval });
  const repeated = renderRetrievedFlagship({ brief, contract, retrieval });
  const trace = bundle.manifest.directionTrace;
  const directionIds = trace.directions.map((direction) => direction.documentId);

  assert.deepEqual(bundle, repeated);
  assert.deepEqual(directionIds, ['dd-001', 'dd-007']);
  assert.equal(validateDirectionTrace(trace).ok, true);
  assert.equal(bundle.inputSha256, flagshipInputSha256({ brief, contract, directionTrace: trace }));
  assert.match(bundle.files['index.html'], /data-fl-direction-trace="bound"/u);
  assert.ok(bundle.files['index.html'].includes(`data-fl-direction-trace-sha256="${trace.traceSha256}"`));
  assert.ok(bundle.files['index.html'].includes(`data-fl-direction-ids="${directionIds.join(' ')}"`));
  assert.ok(bundle.files['index.html'].includes(`Retrieved and bound direction trace:</strong> ${directionIds.join(' · ')}`));
  assert.equal(assertFlagshipQuality({ brief, contract, bundle }).ok, true);

  const recorded = loadFixture();
  assert.equal(trace.fixture.fileSha256, recorded.file_sha256);
  for (const direction of trace.directions) {
    const document = CORPUS_BY_ID.get(direction.documentId);
    assert.equal(document.status, 'active');
    assert.equal(direction.documentSha256, documentDigest(document));
    assert.equal(
      documentText(document).slice(direction.citation.charStart, direction.citation.charEnd),
      direction.citation.quote,
    );
    assert.equal(direction.citation.quoteSha256, sha256Bytes(direction.citation.quote));
  }
});

test('retrieval changes output and input digests while preserving generated favicon behavior', () => {
  const { brief, contract, retrieval } = fixture();
  const normal = renderFlagship({ brief, contract });
  const first = renderRetrievedFlagship({ brief, contract, retrieval });
  const alternate = renderRetrievedFlagship({
    brief,
    contract,
    retrieval: { ...retrieval, queryId: 'q-08' },
  });

  assert.equal(first.files['favicon.svg'], normal.files['favicon.svg']);
  assert.equal(first.manifest.files['favicon.svg'].sha256, normal.manifest.files['favicon.svg'].sha256);
  assert.notEqual(first.inputSha256, normal.inputSha256);
  assert.notEqual(first.inputSha256, alternate.inputSha256);
  assert.notEqual(first.manifest.bundleSha256, alternate.manifest.bundleSha256);
  assert.notDeepEqual(
    first.manifest.directionTrace.directions.map((direction) => direction.documentId),
    alternate.manifest.directionTrace.directions.map((direction) => direction.documentId),
  );
});

test('the second consumer brief crosses the same retrieval-to-render interface', () => {
  const brief = readJson('../examples/harbor-line-press/brief.json');
  const contract = readJson('../examples/harbor-line-press/contract.json');
  const retrieval = readJson('../examples/harbor-line-press/retrieval.json');
  const bundle = renderRetrievedFlagship({ brief, contract, retrieval });

  assert.deepEqual(
    bundle.manifest.directionTrace.directions.map((direction) => direction.documentId),
    ['dd-008', 'dd-001'],
  );
  assert.equal(bundle.manifest.directionTrace.query.id, 'q-08');
  assert.match(bundle.files['index.html'], /data-fl-direction-ids="dd-008 dd-001"/u);
  assert.ok(bundle.files['index.html'].includes(brief.hero.headline));
  assert.match(bundle.files['index.html'], /class="proof-sheet"/u);
  assert.match(bundle.files['index.html'], /type="range"[^>]*id="offset"/u);
  assert.equal(assertFlagshipQuality({ brief, contract, bundle }).ok, true);
});

test('only recorded render plans can cross the retrieval-to-render boundary', () => {
  const { brief, contract, retrieval } = fixture();
  assert.throws(
    () => renderRetrievedFlagship({
      brief,
      contract,
      retrieval: { ...retrieval, queryId: 'q-05', topK: 5 },
    }),
    (error) => error instanceof DirectionTraceError
      && /recorded render attestation/u.test(error.message),
  );
  assert.throws(
    () => renderRetrievedFlagship({
      brief,
      contract,
      retrieval: { ...retrieval, queryId: 'q-17' },
    }),
    (error) => error instanceof DirectionTraceError
      && /widens eligibility to superseded directions/u.test(error.message),
  );
});

test('MUTATION: a self-resealed withdrawn direction is rejected before HTML is rendered', () => {
  const { brief, contract, retrieval } = fixture();
  const bundle = renderRetrievedFlagship({ brief, contract, retrieval });
  const trace = structuredClone(bundle.manifest.directionTrace);
  const withdrawn = CORPUS_BY_ID.get('dd-005');
  const source = documentText(withdrawn);
  const quote = source.slice(0, withdrawn.title.length);
  trace.directions[0] = {
    rank: 1,
    documentId: withdrawn.id,
    title: withdrawn.title,
    status: withdrawn.status,
    authority: withdrawn.authority,
    documentSha256: documentDigest(withdrawn),
    citation: {
      documentId: withdrawn.id,
      documentSha256: documentDigest(withdrawn),
      charStart: 0,
      charEnd: withdrawn.title.length,
      quote,
      quoteSha256: sha256Bytes(quote),
    },
  };
  resealTrace(trace);

  const verdict = validateDirectionTrace(trace);
  assert.equal(verdict.ok, false);
  assert.match(verdict.errors.join('\n'), /bypasses deterministic eligibility|only active directions/u);
  assert.throws(
    () => renderFlagship({ brief, contract, directionTrace: trace }),
    /bypasses deterministic eligibility|only active directions/u,
  );
});

test('MUTATION: citation or ranking tampering remains blocked after every public digest is resealed', () => {
  const { brief, contract, retrieval } = fixture();
  const bundle = renderRetrievedFlagship({ brief, contract, retrieval });
  const trace = structuredClone(bundle.manifest.directionTrace);
  trace.directions[0].citation.quote = 'A fabricated citation with a valid self-digest.';
  trace.directions[0].citation.quoteSha256 = sha256Bytes(trace.directions[0].citation.quote);
  resealTrace(trace);

  const verdict = validateDirectionTrace(trace);
  assert.equal(verdict.ok, false);
  assert.match(verdict.errors.join('\n'), /not an exact source substring/u);
  assert.throws(
    () => renderFlagship({ brief, contract, directionTrace: trace }),
    /not an exact source substring/u,
  );

  const forged = structuredClone(bundle.manifest.directionTrace);
  const eligibleButNotSelected = CORPUS_BY_ID.get('dd-004');
  const source = documentText(eligibleButNotSelected);
  const quote = source.slice(0, eligibleButNotSelected.title.length);
  forged.fixture.fileSha256 = '0'.repeat(64);
  forged.selection.rankedIdsSha256 = '0'.repeat(64);
  forged.directions[0] = {
    rank: 1,
    documentId: eligibleButNotSelected.id,
    title: eligibleButNotSelected.title,
    status: eligibleButNotSelected.status,
    authority: eligibleButNotSelected.authority,
    documentSha256: documentDigest(eligibleButNotSelected),
    citation: {
      documentId: eligibleButNotSelected.id,
      documentSha256: documentDigest(eligibleButNotSelected),
      charStart: 0,
      charEnd: eligibleButNotSelected.title.length,
      quote,
      quoteSha256: sha256Bytes(quote),
    },
  };
  resealTrace(forged);

  const forgedVerdict = validateDirectionTrace(forged);
  assert.equal(forgedVerdict.ok, false);
  assert.match(
    forgedVerdict.errors.join('\n'),
    /recorded fixture|recorded ranking|recorded top-k prefix|recorded query citation/u,
  );
  assert.throws(
    () => renderFlagship({ brief, contract, directionTrace: forged }),
    /recorded fixture|recorded ranking|recorded top-k prefix|recorded query citation/u,
  );
});

test('pipeline code has no model-provider, network, clock, randomness, shell, or process authority', () => {
  const sources = [
    readFileSync(new URL('../packages/pipeline/index.mjs', import.meta.url), 'utf8'),
    readFileSync(new URL('../packages/pipeline/trace.mjs', import.meta.url), 'utf8'),
  ].join('\n');
  assert.doesNotMatch(sources, /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|Date\.now|Math\.random)\b/u);
  assert.doesNotMatch(sources, /from ['"]node:(?:child_process|http|https|net)/u);
  assert.doesNotMatch(sources, /(?:openai|anthropic|ollama|embedding\.mjs)/iu);
});
