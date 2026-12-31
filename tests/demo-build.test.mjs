import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  DemoBuildError,
  buildDemo,
  validateBundle,
} from '../scripts/build-demo.mjs';
import {
  renderFlagship,
  validateFlagshipInputs,
} from '../packages/runtime/index.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const brief = JSON.parse(await readFile(path.join(ROOT, 'evidence/demo-brief.json'), 'utf8'));
const contract = JSON.parse(await readFile(path.join(ROOT, 'evidence/demo-contract.json'), 'utf8'));

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

test('the canonical synthetic inputs render deterministically through the lane-A interface', () => {
  const validation = validateFlagshipInputs({ brief, contract });
  assert.equal(validation.ok, true, validation.errors.join('\n'));

  const first = renderFlagship({ brief, contract });
  const second = renderFlagship({ brief, contract });
  assert.deepEqual(first, second);
  assert.equal(Object.isFrozen(first), true);
  assert.equal(Object.isFrozen(first.files), true);
  assert.equal(first.kind, 'flagship-static-bundle');
  assert.equal(first.rendererId, contract.rendererId);
  assert.deepEqual(Object.keys(first.files).sort(), ['favicon.svg', 'index.html', 'runtime.js', 'styles.css']);
});

test('the checked-in Pages output equals a fresh double render', async () => {
  const result = await buildDemo({ check: true });
  assert.equal(result.mode, 'checked');
  assert.equal(result.rendererId, contract.rendererId);
  assert.match(result.inputSha256, /^[a-f0-9]{64}$/u);
  assert.equal(result.fileCount, 10);
});

test('the build boundary rejects an unavailable lane-A runtime with an actionable error', async () => {
  const missingRuntime = pathToFileURL(path.join(
    ROOT,
    'fixtures',
    `missing-runtime-interface-${process.pid}.mjs`,
  ));
  await assert.rejects(
    buildDemo({
      runtimeUrl: missingRuntime,
      brief,
      contract,
      check: true,
    }),
    (error) => error instanceof DemoBuildError
      && error.code === 'RUNTIME_INTERFACE_UNAVAILABLE'
      && error.message.includes('required public render interface'),
  );
});

test('the build boundary rejects output traversal before filesystem writes', () => {
  const bundle = structuredClone(renderFlagship({ brief, contract }));
  const maliciousPath = '../outside.html';
  bundle.files[maliciousPath] = 'escape';
  bundle.manifest.files[maliciousPath] = {
    mediaType: 'text/html',
    encoding: 'utf8',
    byteSize: 6,
    sha256: sha256('escape'),
  };

  assert.throws(
    () => validateBundle(bundle, { brief, contract }),
    (error) => error instanceof DemoBuildError && error.code === 'UNSAFE_OUTPUT_PATH',
  );
});

test('the build boundary rejects a stale file digest', () => {
  const bundle = structuredClone(renderFlagship({ brief, contract }));
  bundle.files['index.html'] += '\n<!-- drift -->\n';

  assert.throws(
    () => validateBundle(bundle, { brief, contract }),
    (error) => error instanceof DemoBuildError && error.code === 'MANIFEST_DIGEST_MISMATCH',
  );
});

test('the renderer fails closed when synthetic authority is removed', () => {
  const changed = structuredClone(contract);
  changed.synthetic = false;
  assert.throws(
    () => renderFlagship({ brief, contract: changed }),
    /contract\.synthetic must remain true/u,
  );
});
