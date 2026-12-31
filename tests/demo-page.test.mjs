import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = path.join(ROOT, 'docs', 'examples', 'morrow-pine-air');
const html = await readFile(path.join(DOCS, 'index.html'), 'utf8');
const css = await readFile(path.join(DOCS, 'styles.css'), 'utf8');
const runtime = await readFile(path.join(DOCS, 'runtime.js'), 'utf8');
const manifest = JSON.parse(await readFile(path.join(DOCS, 'demo.manifest.json'), 'utf8'));
const svg = await readFile(path.join(DOCS, 'assets/airflow-study.svg'), 'utf8');

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function stripTags(value) {
  return value.replace(/<[^>]*>/gu, ' ').replace(/\s+/gu, ' ').trim();
}

test('the server-visible core survives removal of every script element', () => {
  const withoutJavaScript = html.replace(/<script\b[\s\S]*?<\/script>/giu, '');
  assert.match(withoutJavaScript, /<h1\b[^>]*>Quiet rooms, even when the heat stays\.<\/h1>/u);
  assert.match(withoutJavaScript, /<a\b[^>]*href="#contact"[^>]*>Plan a comfort visit<\/a>/u);
  assert.match(withoutJavaScript, /id="contact"/u);
  assert.equal([...withoutJavaScript.matchAll(/name="spot"/gu)].length, 3);
  assert.equal([...withoutJavaScript.matchAll(/name="room"/gu)].length, 3);
  assert.match(withoutJavaScript, /class="fl-checklist"/u);
  assert.match(withoutJavaScript, /data-fl-synthetic-disclosure="true"/u);
  assert.match(withoutJavaScript, /<details\b[^>]*open/u);
  assert.ok(stripTags(withoutJavaScript).includes('What this demo can prove'));
});

test('all document asset links are repository-subpath safe and resolvable', () => {
  const references = [...html.matchAll(/\b(?:href|src)="([^"]+)"/gu)].map((match) => match[1]);
  assert.ok(references.length >= 5, 'positive control: expected multiple page references');
  for (const reference of references) {
    assert.doesNotMatch(reference, /^(?:\/|\/\/|[a-z][a-z0-9+.-]*:)/iu);
    if (reference.startsWith('#')) {
      assert.match(html, new RegExp(`\\bid=["']${reference.slice(1)}["']`, 'u'));
      continue;
    }
    const local = reference.replace(/^\.\//u, '').split(/[?#]/u, 1)[0];
    assert.equal(existsSync(path.join(DOCS, ...local.split('/'))), true, reference);
  }
});

test('the visual contract stays warm, restrained, and settled under reduced motion', () => {
  assert.match(css, /color-scheme:\s*light/u);
  for (const color of ['#F0EADF', '#FFFDF8', '#171815', '#983A2B']) {
    assert.ok(css.includes(color), `missing locked palette color ${color}`);
  }
  assert.doesNotMatch(css, /(?:linear|radial|conic)-gradient|\bpurple\b|\bneon\b|\borb\b/iu);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/u);
  assert.match(css, /animation-duration:\s*\.01ms\s*!important/u);
  assert.match(css, /\[data-fl-reveal\][\s\S]*opacity:\s*1\s*!important[\s\S]*transform:\s*none\s*!important/u);
  assert.doesNotMatch(runtime, /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|setInterval)\b/u);
  assert.match(runtime, /ambientLoop:\s*false/u);
});

test('the build manifest rehashes every generated file and local redrawn asset', async () => {
  assert.equal(manifest.kind, 'github-pages-synthetic-demo-build');
  assert.equal(manifest.synthetic, true);
  assert.equal(manifest.humanTaste, 'pending');
  assert.equal(manifest.directionTrace.kind, 'flagship-direction-trace');
  assert.match(html, /data-fl-direction-trace="bound"/u);
  assert.deepEqual(
    Object.keys(manifest.files).sort(),
    ['assets/airflow-study.svg', 'assets/dawn.svg', 'assets/house.svg', 'assets/room.svg', 'favicon.svg', 'index.html', 'runtime.js', 'styles.css'],
  );
  for (const [relative, record] of Object.entries(manifest.files)) {
    const bytes = await readFile(path.join(DOCS, ...relative.split('/')));
    assert.equal(record.byteSize, bytes.byteLength, relative);
    assert.equal(record.sha256, sha256(bytes), relative);
  }
});

test('the illustration is local, original-vector-only, and non-executable', () => {
  assert.match(svg, /data-art-provenance="original-redrawn"/u);
  assert.doesNotMatch(svg, /<(?:script|image|foreignObject)\b/iu);
  const urls = [...svg.matchAll(/https?:\/\/[^\s"']+/gu)].map((match) => match[0]);
  assert.deepEqual(urls, ['http://www.w3.org/2000/svg']);
});
