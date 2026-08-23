import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  canonicalJson,
  FLAGSHIP_EXTRACTED_SOURCE_COMMIT,
  FLAGSHIP_EXTRACTED_SOURCE_RECEIPT_SHA256,
  FlagshipRenderError,
  renderFlagship,
  flagshipInputSha256,
  sha256Bytes,
  validateFlagshipInputs,
} from '../packages/runtime/index.mjs';

const readJson = (relative) => JSON.parse(readFileSync(new URL(relative, import.meta.url), 'utf8'));
const privateNamespacePattern = new RegExp([
  ['h', 'townsystems'].join(''),
  ['design', '-library'].join(''),
  ['tools/', 'client-site'].join(''),
  ['ru', 'ns/'].join(''),
  ['cor', 'pora/'].join(''),
].join('|'), 'i');
const fixture = () => ({
  brief: readJson('../evidence/demo-brief.json'),
  contract: readJson('../evidence/demo-contract.json'),
});

test('renderFlagship returns deterministic frozen HTML/CSS/JS with exact byte bindings', () => {
  const { brief, contract } = fixture();
  const first = renderFlagship({ brief, contract });
  const second = renderFlagship({ brief, contract });

  assert.equal(canonicalJson(first), canonicalJson(second));
  assert.equal(first.kind, 'flagship-static-bundle');
  assert.deepEqual(Object.keys(first.files), ['favicon.svg', 'index.html', 'styles.css', 'runtime.js']);
  assert.equal(first.manifest.entrypoint, 'index.html');
  assert.equal(first.manifest.directionTrace, null);
  assert.equal(first.inputSha256, flagshipInputSha256({ brief, contract }));
  assert.equal(first.manifest.provenance.sourceCommit, FLAGSHIP_EXTRACTED_SOURCE_COMMIT);
  assert.equal(
    first.manifest.provenance.sourceReceiptSha256,
    FLAGSHIP_EXTRACTED_SOURCE_RECEIPT_SHA256,
  );
  for (const [path, content] of Object.entries(first.files)) {
    assert.equal(first.manifest.files[path].byteSize, Buffer.byteLength(content, 'utf8'));
    assert.equal(first.manifest.files[path].sha256, sha256Bytes(content));
  }
  assert.equal(Object.isFrozen(first), true);
  assert.equal(Object.isFrozen(first.files), true);
  assert.equal(Object.isFrozen(first.manifest.scenes), true);
});

test('closed grammar renders 6-8 ordered scenes, four compositions, A/B/C continuity, and one ledger moment', () => {
  const { brief, contract } = fixture();
  const bundle = renderFlagship({ brief, contract });
  const html = bundle.files['index.html'];
  const ids = [...html.matchAll(/data-fl-scene="([a-z0-9-]+)"/g)].map((match) => match[1]);
  const patterns = bundle.manifest.scenes.map((scene) => scene.pattern);
  const states = new Set(bundle.manifest.scenes.map((scene) => scene.continuity));

  assert.deepEqual(ids, ['ground', 'machine-proof', ...brief.chapters.map(({ id }) => id), 'contact']);
  assert.ok(ids.length >= contract.grammar.totalSceneMin);
  assert.ok(ids.length <= contract.grammar.totalSceneMax);
  assert.deepEqual(patterns.slice(2, 6), contract.grammar.chapterPatterns);
  assert.deepEqual([...states].sort(), ['A', 'B', 'C']);
  assert.equal((html.match(/data-fl-motion-moment="ledger-tally"/g) ?? []).length, 1);
  assert.equal((html.match(/data-fl-motion-role="ledger-row"/g) ?? []).length, 2);
});

test('rendered core is source-visible, local, responsive, reduced-motion safe, and readable without JavaScript', () => {
  const { brief, contract } = fixture();
  const { files } = renderFlagship({ brief, contract });
  const html = files['index.html'];
  const css = files['styles.css'];

  assert.match(html, /<h1\b[^>]*>Quiet rooms, even when the heat stays\.<\/h1>/);
  assert.match(html, /<details\b[^>]*\bopen\b[^>]*><summary>/);
  assert.match(html, /data-fl-synthetic-disclosure="true"/);
  assert.match(html, /href="\.\/styles\.css"/);
  assert.match(html, /src="\.\/runtime\.js"/);
  assert.doesNotMatch(html, /data-fl-motion-state="active"/);
  assert.equal((html.match(/data-fl-reveal-state="seen"/g) ?? []).length, brief.chapters.length + 3);
  assert.match(css, /^:root \{\n  color-scheme: light;/);
  assert.match(css, /@media \(max-width: 767px\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /\[data-fl-reveal\] \{\n  opacity: 1;\n  transform: none;/);
  assert.doesNotMatch(`${html}\n${css}`, /https?:\/\//i);
});

test('all brief text is escaped before entering markup', () => {
  const { brief, contract } = fixture();
  brief.hero.headline = `<script>alert('x')</script> & calm`;
  const html = renderFlagship({ brief, contract }).files['index.html'];
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;script&gt;alert\(&#39;x&#39;\)&lt;\/script&gt; &amp; calm/);
});

test('input validation rejects weakened synthetic, provenance, route, scene, and path boundaries', () => {
  const cases = [
    ['synthetic flag', ({ brief }) => { brief.metadata.synthetic = false; }],
    ['source commit', ({ contract }) => { contract.provenance.sourceCommit = '0'.repeat(40); }],
    ['external target', ({ brief }) => {
      const external = ['https:', '', 'example.invalid'].join('/');
      brief.hero.primaryCta.href = external;
      brief.finale.primaryCta.href = external;
    }],
    ['too few scenes', ({ brief }) => { brief.chapters = brief.chapters.slice(0, 2); }],
    ['escaping asset', ({ brief }) => {
      brief.chapters[0].asset = { src: '../private.jpg', alt: 'Unsafe path', caption: 'Unsafe path' };
    }],
    ['duplicate truth id', ({ brief }) => {
      brief.chapters[1].facts[0].id = brief.chapters[0].facts[0].id;
    }],
    ['unexpected field', ({ brief }) => { brief.unbounded = true; }],
  ];
  for (const [label, mutate] of cases) {
    const inputs = fixture();
    mutate(inputs);
    assert.equal(validateFlagshipInputs(inputs).ok, false, label);
    assert.throws(
      () => renderFlagship(inputs),
      (error) => error instanceof FlagshipRenderError
        && error.code === 'BLOCKED_FLAGSHIP_PUBLIC_RENDER',
      label,
    );
  }
});

test('runtime package imports only local modules and Node built-ins', () => {
  for (const name of ['canonical.mjs', 'index.mjs', 'motion.mjs', 'styles.mjs']) {
    const source = readFileSync(new URL(`../packages/runtime/${name}`, import.meta.url), 'utf8');
    const specifiers = [...source.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)].map((match) => match[1]);
    assert.ok(specifiers.every((specifier) => (
      specifier.startsWith('./')
      || specifier === '../pipeline/trace.mjs'
      || specifier.startsWith('node:')
    )));
    assert.doesNotMatch(source, privateNamespacePattern);
  }
});
