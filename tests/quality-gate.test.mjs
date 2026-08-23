import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  assertFlagshipQuality,
  contrastRatio,
  evaluateFlagshipQuality,
  FlagshipQualityError,
} from '../packages/quality/index.mjs';
import {
  hashJson,
  renderFlagship,
  sha256Bytes,
} from '../packages/runtime/index.mjs';

const MEDIA = {
  'favicon.svg': 'image/svg+xml',
  'index.html': 'text/html',
  'runtime.js': 'text/javascript',
  'styles.css': 'text/css',
};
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

function reseal(bundle) {
  bundle.manifest.files = Object.fromEntries(Object.keys(bundle.files).sort().map((path) => [path, {
    mediaType: MEDIA[path],
    encoding: 'utf8',
    byteSize: Buffer.byteLength(bundle.files[path], 'utf8'),
    sha256: sha256Bytes(bundle.files[path]),
  }]));
  bundle.manifest.bundleSha256 = hashJson({
    rendererId: bundle.rendererId,
    inputSha256: bundle.inputSha256,
    files: bundle.manifest.files,
  });
  return bundle;
}

test('quality gate accepts the deterministic machine floor while preserving human and release boundaries', () => {
  const { brief, contract } = fixture();
  const bundle = renderFlagship({ brief, contract });
  const report = assertFlagshipQuality({ brief, contract, bundle });

  assert.equal(report.ok, true);
  assert.equal(report.code, 'FLAGSHIP_MACHINE_FLOOR_HUMAN_PENDING');
  assert.equal(report.authority, 'reject-only');
  assert.equal(report.humanTasteStatus, 'pending');
  assert.equal(report.approvalAuthority, false);
  assert.equal(report.releaseAuthority, false);
  assert.equal(report.checks.length, 11);
  assert.ok(report.checks.every((check) => check.ok));
  assert.equal(report.bindings.bundleSha256, bundle.manifest.bundleSha256);
});

test('contrast floor measures canonical roles and rejects a self-consistent low-contrast bundle', () => {
  const { brief, contract } = fixture();
  assert.ok(contrastRatio(brief.palette.ink, brief.palette.ground) >= 4.5);
  assert.ok(contrastRatio(brief.palette.muted, brief.palette.ground) >= 4.5);
  assert.ok(contrastRatio(brief.palette.accentInk, brief.palette.accent) >= 4.5);

  brief.palette.muted = '#E6DFD5';
  const bundle = renderFlagship({ brief, contract });
  const report = evaluateFlagshipQuality({ brief, contract, bundle });
  assert.equal(report.ok, false);
  assert.match(report.errors.join('\n'), /muted body text on ground contrast/);
});

test('resealing bytes cannot admit network authority or missing reduced-motion behavior', () => {
  const { brief, contract } = fixture();
  const network = structuredClone(renderFlagship({ brief, contract }));
  network.files['runtime.js'] += '\nfetch("./leak")';
  reseal(network);
  const networkReport = evaluateFlagshipQuality({ brief, contract, bundle: network });
  assert.equal(networkReport.ok, false);
  assert.match(networkReport.errors.join('\n'), /forbidden network request API/);

  const reduced = structuredClone(renderFlagship({ brief, contract }));
  reduced.files['styles.css'] = reduced.files['styles.css']
    .replace('@media (prefers-reduced-motion: reduce)', '@media (prefers-reduced-data: reduce)');
  reseal(reduced);
  const reducedReport = evaluateFlagshipQuality({ brief, contract, bundle: reduced });
  assert.equal(reducedReport.ok, false);
  assert.match(reducedReport.errors.join('\n'), /lacks a reduced-motion final-state rule/);
});

test('resealing cannot erase synthetic disclosure or hide the no-JavaScript baseline', () => {
  const { brief, contract } = fixture();
  const disclosure = structuredClone(renderFlagship({ brief, contract }));
  disclosure.files['index.html'] = disclosure.files['index.html']
    .replace('data-fl-synthetic-disclosure="true"', 'data-fl-synthetic-disclosure="false"');
  reseal(disclosure);
  const disclosureReport = evaluateFlagshipQuality({ brief, contract, bundle: disclosure });
  assert.equal(disclosureReport.ok, false);
  assert.match(disclosureReport.errors.join('\n'), /omits the visible synthetic disclosure/);

  const hidden = structuredClone(renderFlagship({ brief, contract }));
  hidden.files['styles.css'] = hidden.files['styles.css']
    .replace('[data-fl-reveal] {\n  opacity: 1;', '[data-fl-reveal] {\n  opacity: 0;');
  reseal(hidden);
  const hiddenReport = evaluateFlagshipQuality({ brief, contract, bundle: hidden });
  assert.equal(hiddenReport.ok, false);
  assert.match(hiddenReport.errors.join('\n'), /no-JavaScript reveal baseline visible/);
});

test('authority and provenance tampering stay reject-only and assertFlagshipQuality throws a typed error', () => {
  const { brief, contract } = fixture();
  const authority = structuredClone(renderFlagship({ brief, contract }));
  authority.manifest.authority.release = true;
  const report = evaluateFlagshipQuality({ brief, contract, bundle: authority });
  assert.equal(report.ok, false);
  assert.match(report.errors.join('\n'), /closed data-only boundary/);
  assert.throws(
    () => assertFlagshipQuality({ brief, contract, bundle: authority }),
    (error) => error instanceof FlagshipQualityError
      && error.code === 'BLOCKED_FLAGSHIP_QUALITY_FAILED',
  );

  contract.provenance.sourceReceiptSha256 = '0'.repeat(64);
  const stale = evaluateFlagshipQuality({ brief, contract, bundle: renderFlagship(fixture()) });
  assert.equal(stale.ok, false);
  assert.match(stale.errors.join('\n'), /sourceReceiptSha256 is stale/);
});

test('quality package has no private-tree, provider, browser, filesystem, shell, or network import', () => {
  const source = readFileSync(new URL('../packages/quality/index.mjs', import.meta.url), 'utf8');
  const specifiers = [...source.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)].map((match) => match[1]);
  assert.ok(specifiers.every((specifier) => (
    specifier.startsWith('../runtime/') || specifier === '../pipeline/trace.mjs'
  )));
  assert.doesNotMatch(source, privateNamespacePattern);
  assert.doesNotMatch(source, /from ['"]node:(?:fs|child_process|http|https|net)/);
});
