import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { QUERIES_ALL } from '../packages/retrieval/queries.mjs';

import { EXPECTED_TEST_COUNT } from '../scripts/smoke-clean-consumer.mjs';
import { assertLocalPageReferences, compileShowcase } from '../scripts/build-showcase.mjs';

const { files, facts } = await compileShowcase();
const html = files['index.html'];
const css = files['styles.css'];
const runtime = files['runtime.js'];
const focal = files['assets/constraint-press.svg'];

function stripTags(value) {
  return value
    .replace(/<[^>]*>/gu, ' ')
    .replace(/&amp;/gu, '&')
    .replace(/&mdash;/gu, '—')
    .replace(/\s+/gu, ' ')
    .trim();
}

test('the source-visible page explains Kannon before either fictional subject', () => {
  const withoutScripts = html.replace(/<script\b[\s\S]*?<\/script>/giu, '');
  const text = stripTags(withoutScripts);
  assert.ok(text.includes('Flagship Lab'));
  assert.ok(text.includes('Kannon turns a structured brief into a deterministic static site.'));
  assert.ok(text.includes('Two briefs, one renderer.'));
  assert.ok(text.indexOf('Kannon turns') < text.indexOf('Morrow & Pine Air'));
  assert.ok(text.indexOf('Kannon turns') < text.indexOf('Harbor Line Press'));
});

test('the complete brief-to-verification sequence is visible and ordered without JavaScript', () => {
  const withoutScripts = html.replace(/<script\b[\s\S]*?<\/script>/giu, '');
  const headings = [...withoutScripts.matchAll(/<h3>([^<]+)<\/h3>/gu)].map((match) => match[1]);
  assert.deepEqual(headings.slice(0, 5), ['Brief', 'Retrieve', 'Constrain', 'Render', 'Verify']);
  for (const fragment of ['brief.json', 'search(brief)', 'eligible → ranked', 'renderFlagship()', 'demo.manifest.json · SHA-256']) {
    assert.ok(stripTags(withoutScripts).includes(fragment), fragment);
  }
});

test('semantic retrieval is explicitly bounded as retrieval rather than generation', () => {
  const text = stripTags(html);
  const manifest = JSON.parse(readFileSync(new URL('../docs/examples/morrow-pine-air/demo.manifest.json', import.meta.url), 'utf8'));
  const trace = manifest.directionTrace;
  const query = QUERIES_ALL.find(entry => entry.id === trace.query.id);
  assert.ok(text.includes(query.text));
  assert.ok(text.includes(trace.query.id));
  assert.ok(text.includes(`${trace.selection.considered} directions considered`));
  assert.ok(text.includes(`Motion limited to ${trace.query.filters.maxMotionTier}`));
  for (const direction of trace.directions) {
    assert.ok(text.includes(`${direction.documentId} ${direction.citation.quote}`));
  }
  assert.ok(text.includes('Retrieval is not generation.'));
  assert.ok(text.includes('Ranking may only permute the eligible set.'));
  assert.ok(text.includes('cannot invent a document, change its status, or promote its authority'));
  assert.doesNotMatch(text, /AI generates (?:the|your) (?:design|site|page)/iu);
});

test('both fictional examples have a preview and a Pages-subpath-safe full-build link', () => {
  for (const relative of ['./examples/morrow-pine-air/', './examples/harbor-line-press/']) {
    assert.match(html, new RegExp(`<a[^>]+href="${relative.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}"`, 'u'));
    assert.match(html, new RegExp(`<iframe[^>]+src="${relative.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}"`, 'u'));
  }
  assert.equal([...html.matchAll(/<iframe\b/gu)].length, 2);
});

test('bounded evidence shown on the page equals builder-derived repository evidence', () => {
  const text = stripTags(html);
  const { metrics } = JSON.parse(readFileSync(new URL('../evidence/retrieval-lane.json', import.meta.url), 'utf8'));
  const expected = ['semantic','lexical','hybrid'].map(method =>
    [metrics[method].recall_at_5.toFixed(3), metrics[method].ndcg_at_5.toFixed(3)]);
  assert.ok(runtime.includes('const scores=' + JSON.stringify(expected)));
  assert.equal(facts.testCount, EXPECTED_TEST_COUNT);
  for (const value of [facts.testCount, facts.documentCount, facts.queryCount, facts.semanticRecall, facts.semanticNdcg]) {
    assert.ok(text.includes(String(value)), `missing evidence value ${value}`);
  }
  assert.ok(text.includes('read from the repository’s exact test-count constant and checked-in retrieval record'));
});

test('adoption and human taste stay pending in a single compact limitations disclosure', () => {
  const details = [...html.matchAll(/<details\b[\s\S]*?<\/details>/giu)];
  assert.equal(details.length, 1);
  const text = stripTags(details[0][0]);
  assert.ok(text.includes('No outside user, contributor, package consumer, testimonial, or production adoption is claimed.'));
  assert.ok(text.includes('Human taste approval remains pending.'));
  assert.doesNotMatch(stripTags(html), /human taste (?:is |has been )?approved/iu);
  assert.doesNotMatch(stripTags(html), /used by|trusted by|customers?\b/iu);
  assert.equal(stripTags(html).includes(['production', 'proven'].join('-')), false);
});

test('the page uses only local or in-document references', () => {
  assert.equal(assertLocalPageReferences(html, css), true);
  const references = [...html.matchAll(/\b(?:href|src)="([^"]+)"/gu)].map((match) => match[1]);
  assert.ok(references.length >= 16, 'positive control: expected a substantial local reference set');
  for (const reference of references) {
    assert.equal(reference.startsWith('/') || reference.startsWith('..'), false, reference);
    assert.doesNotMatch(reference, /^[a-z][a-z0-9+.-]*:/iu);
  }
});

test('the locked visual register is warm, editorial, single-red-accent, and never synthwave', () => {
  for (const color of ['#18140f', '#5a3a2e', '#f3eadc', '#fffaf0', '#a57832', '#8c2f24']) {
    assert.ok(css.includes(color), `missing palette token ${color}`);
  }
  assert.match(css, /--display:\s*ui-serif, Georgia/iu);
  assert.doesNotMatch(css, /(?:linear|radial|conic)-gradient|\bpurple\b|\bneon\b|\borb\b/iu);
  assert.doesNotMatch(html, /dashboard|activity feed|notification center/iu);
});

test('no-JavaScript and reduced-motion users receive settled readable content', () => {
  assert.doesNotMatch(css, /\[data-reveal\][^{]*\{[^}]*opacity:\s*0/iu);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/u);
  assert.match(css, /\.is-entered\s*\{[^}]*animation:\s*none\s*!important[^}]*opacity:\s*1\s*!important[^}]*transform:\s*none\s*!important/isu);
  assert.match(runtime, /matchMedia\('\(prefers-reduced-motion: reduce\)'\)/u);
  assert.equal(runtime.includes('IntersectionObserver'), true);
  assert.doesNotMatch(runtime, /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|setInterval)\b/u);
});

test('the single focal object is a local, non-executable original vector', () => {
  assert.equal(html.includes('src="./assets/constraint-press.svg"'), true);
  assert.match(focal, /data-art-provenance="original-redrawn"/u);
  assert.match(focal, /Kannon constraint press/u);
  assert.doesNotMatch(focal, /<(?:script|image|foreignObject)\b/iu);
  const remote = [...focal.matchAll(/https?:\/\/[^\s"']+/gu)].map((match) => match[0]);
  assert.deepEqual(remote, ['http://www.w3.org/2000/svg']);
});
