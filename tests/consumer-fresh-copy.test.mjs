import assert from 'node:assert/strict';
import { lstatSync, readdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  ALLOWED_CHILD_ENV_KEYS,
  CONSUMER_LANE_FILES,
  EXCLUDED_TEST_FILES,
  EXPECTED_TEST_COUNT,
  PLATFORM_ENV_ALLOWANCES,
  SMOKE_TEST_FILES,
  pendingBoundaryIntegration,
  readBoundaryFiles,
  resolveCopyList,
} from '../scripts/smoke-clean-consumer.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isFile = (relative) => {
  try {
    return lstatSync(path.join(ROOT, ...relative.split('/'))).isFile();
  } catch {
    return false;
  }
};

test('the fresh-copy list is exactly the documented files plus this lane, and every entry is a real file', () => {
  const copyList = resolveCopyList(ROOT);
  const expected = [...new Set([...readBoundaryFiles(ROOT), ...CONSUMER_LANE_FILES])]
    .sort((a, b) => Buffer.compare(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8')));
  assert.deepEqual(copyList, expected);
  assert.equal(new Set(copyList).size, copyList.length, 'the copy list must not repeat a path');
  for (const relative of copyList) {
    assert.equal(isFile(relative), true, `copy list names a path that is not a regular file: ${relative}`);
    assert.equal(relative.includes('..'), false, `copy list names an escaping path: ${relative}`);
    assert.equal(path.posix.isAbsolute(relative), false, `copy list names an absolute path: ${relative}`);
  }
});

test('every consumer-lane file is either documented or reported as pending boundary integration', () => {
  const documented = new Set(readBoundaryFiles(ROOT));
  const pending = pendingBoundaryIntegration(ROOT);
  for (const relative of CONSUMER_LANE_FILES) {
    const known = documented.has(relative) || pending.includes(relative);
    assert.equal(known, true, `${relative} is in neither the boundary nor the pending report`);
    assert.equal(documented.has(relative) && pending.includes(relative), false, `${relative} is reported twice`);
  }
  for (const relative of pending) {
    assert.equal(CONSUMER_LANE_FILES.includes(relative), true, `pending report names a file this lane does not own: ${relative}`);
  }
});

test('the smoke names every test file it runs and every test file it skips, with a reason', () => {
  // Scoped to the files a stranger actually receives: documented tests plus
  // this lane's own. A test file that is on disk but not yet documented is not
  // copied, so it is not the smoke's to run.
  const onDisk = new Set(readdirSync(path.join(ROOT, 'tests'))
    .filter((name) => name.endsWith('.mjs'))
    .map((name) => `tests/${name}`));
  const shipped = [...new Set([...readBoundaryFiles(ROOT), ...CONSUMER_LANE_FILES])]
    .filter((relative) => /^tests\/[^/]+\.mjs$/u.test(relative) && onDisk.has(relative))
    .sort();
  assert.ok(shipped.length >= SMOKE_TEST_FILES.length, 'the shipped test set must cover the smoke list');
  const excluded = EXCLUDED_TEST_FILES.map((entry) => entry.file);
  for (const relative of shipped) {
    const accounted = SMOKE_TEST_FILES.includes(relative) || excluded.includes(relative);
    assert.equal(accounted, true, `${relative} is shipped but neither run nor explicitly excluded`);
  }
  for (const relative of [...SMOKE_TEST_FILES, ...excluded]) {
    assert.equal(isFile(relative), true, `${relative} does not exist`);
  }
  for (const entry of EXCLUDED_TEST_FILES) {
    assert.equal(typeof entry.reason === 'string' && entry.reason.length > 20, true, `${entry.file} is excluded without a stated reason`);
  }
  assert.equal(SMOKE_TEST_FILES.some((relative) => excluded.includes(relative)), false);
});

test('the smoke asserts a test count and a bare child environment rather than a zero-failure run', () => {
  assert.equal(Number.isInteger(EXPECTED_TEST_COUNT) && EXPECTED_TEST_COUNT > 0, true);
  assert.ok(EXPECTED_TEST_COUNT >= SMOKE_TEST_FILES.length, 'the expected count must cover at least one test per file');
  assert.deepEqual([...ALLOWED_CHILD_ENV_KEYS], [...ALLOWED_CHILD_ENV_KEYS].sort());
  for (const key of ALLOWED_CHILD_ENV_KEYS) {
    assert.doesNotMatch(key, /TOKEN|SECRET|KEY|PASSWORD|CREDENTIAL|AWS|NPM|GITHUB/iu, `${key} may carry private state into a clean run`);
  }
  // Platform-injected variables are allowed by shape, so the shapes stay narrow.
  for (const allowance of PLATFORM_ENV_ALLOWANCES) {
    assert.equal(typeof allowance.id, 'string');
    assert.equal(allowance.pattern.source.startsWith('^') && allowance.pattern.source.endsWith('$'), true,
      `${allowance.id} must anchor the variable names it allows`);
    for (const secretish of ['GITHUB_TOKEN', 'AWS_SECRET_ACCESS_KEY', 'NPM_TOKEN', 'OPENAI_API_KEY']) {
      assert.equal(allowance.pattern.test(secretish), false, `${allowance.id} would admit ${secretish}`);
    }
  }
});
