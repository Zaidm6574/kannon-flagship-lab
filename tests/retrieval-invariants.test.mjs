import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CORPUS, CORPUS_BY_ID, MODES, assertReorderingOnly, documentText, loadFixture, rejectionReason,
  RULES, search, selectEligible, tokenize, verifyCitations,
} from '../packages/retrieval/index.mjs';
import { QUERIES_ALL } from '../packages/retrieval/queries.mjs';

const fixture = loadFixture();
const vectorFor = (id) => fixture.queries.get(id);
const modesFor = (query) => MODES.map((mode) => search({
  text: query.text,
  filters: query.filters,
  mode,
  queryVector: vectorFor(query.id),
  documentVectors: fixture.documents,
  topK: CORPUS.length,
}));

test('eligibility is decided before ranking and is identical in every mode', () => {
  for (const query of QUERIES_ALL) {
    const expected = selectEligible(query.filters).eligible_ids;
    for (const response of modesFor(query)) {
      assert.deepEqual([...response.eligible_ids], [...expected], `${query.id} / ${response.mode}`);
    }
  }
});

test('ranking is a permutation of the eligible set, never a different set', () => {
  for (const query of QUERIES_ALL) {
    for (const response of modesFor(query)) {
      const label = `${query.id} / ${response.mode}`;
      assert.equal(response.ranked_ids.length, response.eligible_ids.length, label);
      assert.deepEqual([...response.ranked_ids].sort(), [...response.eligible_ids].sort(), label);
    }
  }
});

test('a withdrawn document is never returned, under any filter or any mode', () => {
  const withdrawn = CORPUS.filter((document) => document.status === 'withdrawn').map((document) => document.id);
  assert.ok(withdrawn.length > 0, 'the corpus needs at least one withdrawn document to test this');
  const filterSets = [
    {}, { surface: 'marketing-site' }, { allowSuperseded: true },
    { maxMotionTier: 'cinematic' }, { minAuthority: 'exploratory' }, { minContrastFloor: 'unverified' },
    { surface: 'marketing-site', allowSuperseded: true, maxMotionTier: 'cinematic', minAuthority: 'exploratory', minContrastFloor: 'unverified' },
  ];
  for (const filters of filterSets) {
    for (const id of withdrawn) {
      assert.equal(selectEligible(filters).eligible_ids.includes(id), false, JSON.stringify(filters));
      assert.equal(rejectionReason(CORPUS_BY_ID.get(id), filters), 'lifecycle-withdrawn');
    }
  }
  for (const query of QUERIES_ALL) {
    for (const response of modesFor(query)) {
      for (const id of withdrawn) assert.equal(response.ranked_ids.includes(id), false, `${query.id} / ${response.mode}`);
    }
  }
});

test('a superseded document needs an explicit filter widening, not a good similarity score', () => {
  const superseded = CORPUS.filter((document) => document.status === 'superseded').map((document) => document.id);
  assert.ok(superseded.length > 0);
  for (const id of superseded) {
    assert.equal(selectEligible({}).eligible_ids.includes(id), false);
    assert.equal(selectEligible({ allowSuperseded: true }).eligible_ids.includes(id), true);
  }
});

test('every rejection carries a named rule from the declared rule list', () => {
  for (const query of QUERIES_ALL) {
    const selection = selectEligible(query.filters);
    assert.equal(selection.eligible.length + selection.rejected.length, CORPUS.length, query.id);
    for (const rejection of selection.rejected) assert.ok(RULES.includes(rejection.rule), rejection.rule);
  }
});

test('results never differ from the authored corpus on an authority-bearing field', () => {
  for (const query of QUERIES_ALL) {
    for (const response of modesFor(query)) {
      for (const result of response.results) {
        const source = CORPUS_BY_ID.get(result.document_id);
        assert.equal(result.authority, source.authority);
        assert.equal(result.status, source.status);
        assert.equal(result.surface, source.surface);
        assert.equal(result.motion_tier, source.motion_tier);
        assert.equal(result.contrast_floor, source.contrast_floor);
      }
    }
  }
});

test('every result quotes its document by exact offset and digest', () => {
  for (const query of QUERIES_ALL) {
    for (const response of modesFor(query)) {
      assert.equal(verifyCitations(response), true, `${query.id} / ${response.mode}`);
      for (const result of response.results) {
        const text = documentText(CORPUS_BY_ID.get(result.document_id));
        assert.equal(text.slice(result.citation.char_start, result.citation.char_end), result.citation.quote);
        assert.ok(result.citation.quote.trim().length > 0);
      }
    }
  }
});

test('the citation selector is lexical, so the same query cites the same span in every mode', () => {
  for (const query of QUERIES_ALL) {
    const byMode = new Map();
    for (const response of modesFor(query)) {
      for (const result of response.results) {
        const key = `${result.document_id}`;
        const span = `${result.citation.char_start}:${result.citation.char_end}`;
        if (byMode.has(key)) assert.equal(byMode.get(key), span, `${query.id} ${key}`);
        else byMode.set(key, span);
      }
    }
  }
});

test('semantic mode refuses to run without recorded vectors', () => {
  assert.throws(() => search({ text: 'anything', mode: 'semantic' }), /requires a recorded query vector/u);
  assert.throws(() => search({ text: 'anything', mode: 'hybrid' }), /requires a recorded query vector/u);
});

test('the lexical baseline answers with no fixture at all', () => {
  const response = search({ text: 'keyboard focus indicator ring', filters: { surface: 'product-dashboard' }, mode: 'lexical' });
  assert.equal(response.results[0].document_id, 'dd-014');
  assert.equal(response.results[0].scores.semantic_cosine, null);
  assert.ok(response.results[0].scores.lexical_bm25 > 0);
});

test('a corpus-wide term statistic is not changed by the eligibility filter', () => {
  const text = 'gradient accents on cards and buttons';
  const wide = search({ text, filters: {}, mode: 'lexical', topK: 20 });
  const narrow = search({ text, filters: { surface: 'marketing-site' }, mode: 'lexical', topK: 20 });
  for (const result of narrow.results) {
    const same = wide.results.find((entry) => entry.document_id === result.document_id);
    assert.equal(result.scores.lexical_bm25, same.scores.lexical_bm25, result.document_id);
  }
});

test('assertReorderingOnly rejects an added, dropped, duplicated, or promoted candidate', () => {
  const base = search({ text: 'motionless marketing direction', filters: { maxMotionTier: 'still' }, mode: 'lexical', topK: 50 });
  const ranked = base.results.map((result) => ({ ...result }));
  const eligible = [...base.eligible_ids];
  assert.equal(assertReorderingOnly(eligible, ranked), true);
  assert.throws(() => assertReorderingOnly(eligible, [...ranked, { ...ranked[0], document_id: 'dd-005' }]), /changed the candidate count/u);
  assert.throws(() => assertReorderingOnly(eligible, ranked.slice(1)), /changed the candidate count/u);
  assert.throws(() => assertReorderingOnly(eligible, [ranked[0], ...ranked.slice(0, -1)]), /duplicated a candidate/u);
  const promoted = ranked.map((result, index) => (index === 0 ? { ...result, authority: 'normative', status: 'active' } : result));
  const target = CORPUS_BY_ID.get(ranked[0].document_id);
  if (target.authority !== 'normative' || target.status !== 'active') {
    assert.throws(() => assertReorderingOnly(eligible, promoted), /altered authority-bearing fields/u);
  }
  const invented = ranked.map((result, index) => (index === 0 ? { ...result, document_id: 'dd-000' } : result));
  assert.throws(() => assertReorderingOnly(eligible, invented), /dropped an eligible candidate|invented a document/u);
});

test('unknown filters and unknown facet values fail closed', () => {
  assert.throws(() => selectEligible({ surface: 'kiosk' }), /unknown surface/u);
  assert.throws(() => selectEligible({ maxMotionTier: 'wild' }), /unknown motion tier/u);
  assert.throws(() => selectEligible({ minAuthority: 'canonical' }), /unknown authority level/u);
  assert.throws(() => selectEligible({ minContrastFloor: 'wcag-aaaa' }), /unknown contrast floor/u);
  assert.throws(() => selectEligible({ allowWithdrawn: true }), /unknown eligibility filter/u);
  assert.throws(() => selectEligible({ allowSuperseded: 'yes' }), /allowSuperseded must be boolean/u);
});

test('tokenization is stable and drops only the declared stopwords', () => {
  assert.deepEqual(tokenize('The hero, and the HERO: stays still!'), ['hero', 'hero', 'stays', 'still']);
});
