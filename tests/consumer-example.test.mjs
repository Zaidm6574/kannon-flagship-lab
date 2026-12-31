import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildExample, parseCli } from '../examples/harbor-line-press/build.mjs';
import { evaluateFlagshipQuality } from '../packages/quality/index.mjs';
import { renderFlagship, validateFlagshipInputs } from '../packages/runtime/index.mjs';
import { validateBundle } from '../scripts/build-demo.mjs';
import { canonicalPayloadDigest } from '../scripts/verify-public.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (relative) => JSON.parse(readFileSync(path.join(ROOT, ...relative.split('/')), 'utf8'));

const firstBrief = readJson('evidence/demo-brief.json');
const firstContract = readJson('evidence/demo-contract.json');
const secondBrief = readJson('examples/harbor-line-press/brief.json');
const secondContract = readJson('examples/harbor-line-press/contract.json');

function scratch(t, tag) {
  const parent = mkdtempSync(path.join(os.tmpdir(), `flagship-consumer-${tag}-`));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  return parent;
}

// Multi-word display copy and exact color tokens only: single-word identifiers
// such as "proof" are shared vocabulary, not evidence of a leaked subject.
function distinctivePhrases(brief) {
  return [
    brief.identity.name,
    brief.identity.tagline,
    brief.metadata.notice,
    brief.hero.eyebrow,
    brief.hero.headline,
    brief.hero.body,
    brief.hero.primaryCta.label,
    brief.proof.heading,
    brief.proof.summary,
    brief.finale.heading,
    brief.finale.body,
    ...brief.chapters.map((chapter) => chapter.heading),
    ...brief.chapters.map((chapter) => chapter.body),
    ...brief.chapters.flatMap((chapter) => chapter.facts.map((fact) => fact.value)),
    ...Object.values(brief.palette).map((value) => value.toLowerCase()),
  ];
}

function sceneIds(bundle) {
  return bundle.manifest.scenes.map((scene) => scene.id);
}

test('the second consumer example validates and renders deterministically through the public interface', () => {
  const validation = validateFlagshipInputs({ brief: secondBrief, contract: secondContract });
  assert.equal(validation.ok, true, validation.errors.join('\n'));

  const first = renderFlagship({ brief: secondBrief, contract: secondContract });
  const second = renderFlagship({ brief: secondBrief, contract: secondContract });
  assert.deepEqual(first, second);
  assert.equal(first.inputSha256, second.inputSha256);
  assert.deepEqual(Object.keys(first.files).sort(), ['favicon.svg', 'index.html', 'runtime.js', 'styles.css']);
  validateBundle(first, { brief: secondBrief, contract: secondContract });
});

test('the second example passes the same reject-only quality gate with human taste still pending', () => {
  const bundle = renderFlagship({ brief: secondBrief, contract: secondContract });
  const report = evaluateFlagshipQuality({ brief: secondBrief, contract: secondContract, bundle });
  assert.equal(report.ok, true, report.errors.join('\n'));
  assert.equal(report.authority, 'reject-only');
  assert.equal(report.humanTasteStatus, 'pending');
  assert.equal(report.approvalAuthority, false);
  assert.equal(report.releaseAuthority, false);
  assert.equal(bundle.manifest.quality.visualApprovalClaimed, false);
});

test('the two examples share a contract but no subject: the runtime is not bound to either fixture', () => {
  assert.deepEqual(secondContract, firstContract, 'both examples must run the identical public contract');
  assert.notEqual(secondBrief.slug, firstBrief.slug);

  const firstBundle = renderFlagship({ brief: firstBrief, contract: firstContract });
  const secondBundle = renderFlagship({ brief: secondBrief, contract: secondContract });
  assert.notEqual(firstBundle.inputSha256, secondBundle.inputSha256);
  assert.notEqual(
    firstBundle.manifest.bundleSha256,
    secondBundle.manifest.bundleSha256,
  );
  assert.equal(firstBundle.manifest.scenes.length, 7);
  assert.equal(secondBundle.manifest.scenes.length, 8);

  const secondOutput = Object.values(secondBundle.files).join('\n').toLowerCase();
  for (const needle of distinctivePhrases(firstBrief)) {
    assert.equal(secondOutput.includes(needle.toLowerCase()), false, `second example leaked first-fixture copy: ${needle}`);
  }
  const firstOutput = Object.values(firstBundle.files).join('\n').toLowerCase();
  for (const needle of distinctivePhrases(secondBrief)) {
    assert.equal(firstOutput.includes(needle.toLowerCase()), false, `first example leaked second-fixture copy: ${needle}`);
  }

  const shared = sceneIds(firstBundle).filter((id) => sceneIds(secondBundle).includes(id));
  assert.deepEqual(shared, ['ground', 'machine-proof', 'contact'], 'only the three structural scenes may be shared');

  const palettes = new Set(Object.values(firstBrief.palette).map((value) => value.toLowerCase()));
  for (const value of Object.values(secondBrief.palette)) {
    assert.equal(palettes.has(value.toLowerCase()), false, `palettes must not overlap: ${value}`);
  }
});

test('no shared runtime or quality module names either fixture subject', () => {
  const modules = [
    'packages/runtime/index.mjs',
    'packages/runtime/canonical.mjs',
    'packages/runtime/motion.mjs',
    'packages/runtime/styles.mjs',
    'packages/quality/index.mjs',
  ];
  const subjects = [firstBrief.identity.name, secondBrief.identity.name, firstBrief.slug, secondBrief.slug];
  for (const relative of modules) {
    const source = readFileSync(path.join(ROOT, ...relative.split('/')), 'utf8');
    for (const subject of subjects) {
      assert.equal(source.includes(subject), false, `${relative} hardcodes the subject ${subject}`);
    }
  }
});

test('the example build writes only where it is told, repeats byte for byte, and leaves the source tree untouched', async (t) => {
  const parent = scratch(t, 'build');
  const before = canonicalPayloadDigest(ROOT);

  const firstRun = await buildExample({ outDir: path.join(parent, 'run-a') });
  const secondRun = await buildExample({ outDir: path.join(parent, 'run-b') });
  assert.equal(firstRun.mode, 'written');
  assert.equal(firstRun.exampleId, 'harbor-line-press');
  assert.equal(firstRun.fileCount, 9);
  assert.equal(firstRun.inputSha256, secondRun.inputSha256);

  for (const file of ['index.html', 'styles.css', 'runtime.js', 'demo.manifest.json', 'assets/ink.svg', 'assets/edition.svg', 'assets/paper.svg']) {
    assert.equal(
      readFileSync(path.join(parent, 'run-a', file), 'utf8'),
      readFileSync(path.join(parent, 'run-b', file), 'utf8'),
      `${file} differs between two independent builds`,
    );
  }

  const checked = await buildExample({ outDir: path.join(parent, 'run-a'), check: true });
  assert.equal(checked.mode, 'checked');

  const after = canonicalPayloadDigest(ROOT);
  assert.equal(after.sha256, before.sha256, 'building an example must not modify the repository');
  assert.equal(after.file_count, before.file_count);
});

test('the example refuses to guess an output directory', async () => {
  assert.throws(() => parseCli([]), /--out <directory> is required/u);
  assert.throws(() => parseCli(['--nope']), /unknown option/u);
  await assert.rejects(buildExample({}), /an output directory is required/u);
  assert.deepEqual(parseCli(['--out', 'somewhere', '--check']), { outDir: 'somewhere', check: true });
});
