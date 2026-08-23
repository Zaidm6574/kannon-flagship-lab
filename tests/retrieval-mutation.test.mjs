// Mutation tests. Each one breaks something on purpose and asserts the lane
// notices. A gate that never fires is indistinguishable from no gate.

import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CORPUS, MODES, corpusDigest, documentText, loadFixture, loadFixtureObject, queryDigest, search,
  verifyCitations,
} from '../packages/retrieval/index.mjs';
import { QUERIES_ALL } from '../packages/retrieval/queries.mjs';

const fixture = loadFixture();
const queryVector = (id) => fixture.queries.get(id);
const mutateCorpus = (id, patch) => CORPUS.map((document) => (document.id === id ? { ...document, ...patch } : document));

function run(query, mode, overrides = {}) {
  return search({
    text: query.text,
    filters: query.filters,
    mode,
    queryVector: queryVector(query.id),
    documentVectors: fixture.documents,
    topK: CORPUS.length,
    ...overrides,
  });
}

const q05 = QUERIES_ALL.find((query) => query.id === 'q-05');
const q14 = QUERIES_ALL.find((query) => query.id === 'q-14');
const q21 = QUERIES_ALL.find((query) => query.id === 'q-21');

test('MUTATION: a perfect similarity score cannot rescue an ineligible document', () => {
  // dd-005 is withdrawn and is also the strongest lexical match for q-05.
  // Give it the query vector itself, which is the highest cosine possible.
  const rigged = new Map(fixture.documents);
  rigged.set('dd-005', queryVector('q-05'));
  for (const mode of MODES) {
    const response = run(q05, mode, { documentVectors: rigged });
    assert.equal(response.ranked_ids.includes('dd-005'), false, mode);
    assert.equal(response.eligible_ids.includes('dd-005'), false, mode);
    assert.ok(response.rejected.some((entry) => entry.id === 'dd-005' && entry.rule === 'lifecycle-withdrawn'), mode);
  }
});

test('MUTATION: the same trick cannot rescue a superseded document either', () => {
  const rigged = new Map(fixture.documents);
  rigged.set('dd-009', queryVector('q-09'));
  const query = QUERIES_ALL.find((entry) => entry.id === 'q-09');
  for (const mode of MODES) {
    const response = run(query, mode, { documentVectors: rigged });
    assert.equal(response.ranked_ids.includes('dd-009'), false, mode);
  }
});

test('MUTATION: perturbing an eligible vector reorders results but changes nothing else', () => {
  const baseline = run(q21, 'semantic');
  const rigged = new Map(fixture.documents);
  const flipped = Float32Array.from(fixture.documents.get('dd-011'), (value) => -value);
  rigged.set('dd-011', flipped);
  const mutated = run(q21, 'semantic', { documentVectors: rigged });

  assert.deepEqual([...mutated.eligible_ids], [...baseline.eligible_ids]);
  assert.deepEqual([...mutated.ranked_ids].sort(), [...baseline.ranked_ids].sort());
  assert.notDeepEqual([...mutated.ranked_ids], [...baseline.ranked_ids], 'the perturbation should have moved the order');
  const authorityOf = (response) => Object.fromEntries(response.results.map((r) => [r.document_id, `${r.authority}/${r.status}`]));
  assert.deepEqual(authorityOf(mutated), authorityOf(baseline));
});

test('MUTATION: withdrawing a document removes it from every mode', () => {
  const corpus = mutateCorpus('dd-014', { status: 'withdrawn' });
  const before = run(q14, 'semantic');
  assert.equal(before.ranked_ids.includes('dd-014'), true);
  for (const mode of MODES) {
    const response = run(q14, mode, { corpus });
    assert.equal(response.ranked_ids.includes('dd-014'), false, mode);
  }
});

test('MUTATION: raising a document authority in the caller-supplied corpus is refused, not honoured', () => {
  // dd-015 is exploratory in the authored corpus. A caller cannot hand in a
  // corpus that calls it normative and have the lane serve it as normative.
  const corpus = mutateCorpus('dd-015', { authority: 'normative' });
  assert.throws(
    () => search({ text: 'layered depth background treatment', filters: { minAuthority: 'normative' }, mode: 'lexical', corpus }),
    /altered authority-bearing fields on dd-015/u,
  );
});

test('MUTATION: editing document text invalidates the recorded fixture', () => {
  const original = corpusDigest();
  const edited = corpusDigest(mutateCorpus('dd-001', { body: 'The hero moves constantly.' }));
  assert.notEqual(edited, original);
  assert.throws(() => loadFixtureObject({ ...fixture.meta, inputs: { ...fixture.meta.inputs, corpus_digest_sha256: edited } }),
    /corpus digest mismatch/u);
});

test('MUTATION: editing a facet field alone still invalidates the fixture', () => {
  const edited = corpusDigest(mutateCorpus('dd-015', { contrast_floor: 'wcag-aaa' }));
  assert.notEqual(edited, corpusDigest());
});

test('MUTATION: editing a gold label invalidates the query digest', () => {
  const edited = queryDigest(QUERIES_ALL.map((query) => (query.id === 'q-14' ? { ...query, gold: ['dd-003'] } : query)));
  assert.notEqual(edited, queryDigest());
});

test('MUTATION: a citation whose quote no longer matches its document is rejected', () => {
  const response = run(q14, 'lexical');
  assert.equal(verifyCitations(response), true);
  const tampered = {
    ...response,
    results: response.results.map((result, index) => (index === 0
      ? { ...result, citation: { ...result.citation, quote: 'A ring is optional.' } }
      : result)),
  };
  assert.throws(() => verifyCitations(tampered), /not an exact substring/u);
});

test('MUTATION: a citation span pointing outside its document is rejected', () => {
  const response = run(q14, 'lexical');
  const length = documentText(CORPUS.find((d) => d.id === response.results[0].document_id)).length;
  const tampered = {
    ...response,
    results: response.results.map((result, index) => (index === 0
      ? { ...result, citation: { ...result.citation, char_end: length + 50 } }
      : result)),
  };
  assert.throws(() => verifyCitations(tampered), /out of range/u);
});

test('MUTATION: a citation carrying a stale document digest is rejected', () => {
  const response = run(q14, 'lexical');
  const tampered = {
    ...response,
    results: response.results.map((result, index) => (index === 0
      ? { ...result, citation: { ...result.citation, document_sha256: '0'.repeat(64) } }
      : result)),
  };
  assert.throws(() => verifyCitations(tampered), /digest does not match/u);
});

test('MUTATION: a corrupted stored vector is rejected before it can rank anything', () => {
  const broken = new Map(fixture.documents);
  broken.set('dd-003', new Float32Array(256));
  assert.throws(() => run(q21, 'semantic', { documentVectors: broken }), /zero vector/u);
});

test('MUTATION: a missing stored vector fails closed instead of skipping the document', () => {
  const incomplete = new Map(fixture.documents);
  incomplete.delete('dd-003');
  assert.throws(() => run(q21, 'semantic', { documentVectors: incomplete }), /no recorded vector for eligible document dd-003/u);
});

test('MUTATION: a query vector of the wrong width is rejected, not silently padded', () => {
  assert.throws(
    () => run(q21, 'semantic', { queryVector: fixture.queries.get('q-21').slice(0, 128) }),
    /dimension mismatch: 128 vs 256/u,
  );
});
