import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { EXPECTED_TEST_COUNT } from '../scripts/smoke-clean-consumer.mjs';
import {
  SHOWCASE_OUTPUT_FILES,
  ShowcaseBuildError,
  buildShowcase,
  compileShowcase,
  factsFromEvidence,
  parseCli,
  renderTemplate,
} from '../scripts/build-showcase.mjs';

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

async function scratch(t, label) {
  const directory = await mkdtemp(path.join(os.tmpdir(), `kannon-showcase-${label}-`));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

test('showcase evidence facts are derived from the checked-in record and exact public test constant', async () => {
  const compiled = await compileShowcase();
  assert.equal(compiled.facts.testCount, EXPECTED_TEST_COUNT);
  assert.equal(compiled.facts.documentCount, 18);
  assert.equal(compiled.facts.queryCount, 22);
  assert.equal(compiled.facts.semanticRecall, '0.985');
  assert.equal(compiled.facts.semanticNdcg, '0.963');
  assert.match(compiled.facts.fixtureSha256, /^[a-f0-9]{64}$/u);
});

test('two showcase compiles are byte-identical and contain the exact declared file set', async () => {
  const first = await compileShowcase();
  const second = await compileShowcase();
  assert.deepEqual(first, second);
  assert.deepEqual(Object.keys(first.files).sort(), [...SHOWCASE_OUTPUT_FILES].sort());
  assert.equal(Object.isFrozen(first.files), true);
  assert.equal(Object.isFrozen(first.facts), true);
});

test('the showcase manifest rehashes every emitted asset and carries pending authority boundaries', async () => {
  const { files } = await compileShowcase();
  const manifest = JSON.parse(files['showcase.manifest.json']);
  assert.equal(manifest.kind, 'kannon-public-showcase-build');
  assert.equal(manifest.authority, 'deterministic-build-evidence-only');
  assert.equal(manifest.synthetic, true);
  assert.equal(manifest.adoption, 'pending');
  assert.equal(manifest.humanTaste, 'pending');
  assert.equal(manifest.evidence.exactPublicTestCount, EXPECTED_TEST_COUNT);
  assert.deepEqual(Object.keys(manifest.files).sort(), Object.keys(files).filter((name) => name !== 'showcase.manifest.json').sort());
  for (const [relative, record] of Object.entries(manifest.files)) {
    assert.equal(record.byteSize, Buffer.byteLength(files[relative], 'utf8'), relative);
    assert.equal(record.sha256, sha256(files[relative]), relative);
  }
});

test('write followed by check succeeds, while byte drift fails closed', async (t) => {
  const output = await scratch(t, 'write-check');
  const written = await buildShowcase({ outDir: output });
  assert.equal(written.mode, 'written');
  assert.equal(written.fileCount, SHOWCASE_OUTPUT_FILES.length);
  assert.equal(written.facts.testCount, EXPECTED_TEST_COUNT);

  const checked = await buildShowcase({ outDir: output, check: true });
  assert.equal(checked.mode, 'checked');

  const indexPath = path.join(output, 'index.html');
  await writeFile(indexPath, `${await readFile(indexPath, 'utf8')}\n<!-- drift -->\n`, 'utf8');
  await assert.rejects(
    buildShowcase({ outDir: output, check: true }),
    (error) => error instanceof ShowcaseBuildError && error.code === 'OUTPUT_STALE',
  );
});

test('the builder has no implicit output or publication target', async () => {
  assert.throws(() => parseCli([]), (error) => error instanceof ShowcaseBuildError && error.code === 'OUTPUT_REQUIRED');
  assert.throws(() => parseCli(['--publish']), (error) => error instanceof ShowcaseBuildError && error.code === 'USAGE');
  assert.deepEqual(parseCli(['--out', 'somewhere', '--check']), { outDir: 'somewhere', check: true });
  await assert.rejects(
    buildShowcase(),
    (error) => error instanceof ShowcaseBuildError && error.code === 'OUTPUT_REQUIRED',
  );
});

test('malformed or authority-promoted evidence cannot enter the showcase', () => {
  const base = {
    record_id: 'fixture',
    authority: { human_taste: 'pending' },
    corpus: { nature: 'fully synthetic, authored in this repository', document_count: 3, query_count: 2 },
    fixture: { sha256: 'a'.repeat(64) },
    metrics: { semantic: { recall_at_5: .5, ndcg_at_5: .4 } },
  };
  assert.equal(factsFromEvidence(base, 4).semanticRecall, '0.500');
  assert.throws(
    () => factsFromEvidence({ ...base, authority: { human_taste: 'approved' } }, 4),
    (error) => error instanceof ShowcaseBuildError && error.code === 'EVIDENCE_INVALID',
  );
  assert.throws(
    () => factsFromEvidence({ ...base, corpus: { ...base.corpus, nature: 'production' } }, 4),
    (error) => error instanceof ShowcaseBuildError && error.code === 'EVIDENCE_INVALID',
  );
});

test('the template renderer rejects missing, duplicated, and unresolved facts', () => {
  const facts = { testCount: 1, documentCount: 2, queryCount: 3, semanticRecall: '0.400', semanticNdcg: '0.300' };
  const exact = '%%TEST_COUNT%% %%DOCUMENT_COUNT%% %%QUERY_COUNT%% %%SEMANTIC_RECALL%% %%SEMANTIC_NDCG%%';
  assert.equal(renderTemplate(exact, facts), '1 2 3 0.400 0.300');
  assert.throws(() => renderTemplate(exact.replace('%%TEST_COUNT%%', 'none'), facts), /must appear exactly once/u);
  assert.throws(() => renderTemplate(`${exact} %%TEST_COUNT%%`, facts), /must appear exactly once/u);
  assert.throws(() => renderTemplate(`${exact} %%UNKNOWN%%`, facts), /unresolved token/u);
});
