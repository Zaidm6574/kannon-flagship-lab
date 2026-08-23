import assert from 'node:assert/strict';
import {
  cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { canonicalPayloadDigest, verifyPublicTree } from '../scripts/verify-public.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function copyTree(t, tag) {
  const parent = mkdtempSync(path.join(os.tmpdir(), `flagship-public-${tag}-`));
  const copy = path.join(parent, 'repository');
  cpSync(ROOT, copy, { recursive: true, dereference: false, preserveTimestamps: false });
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  return copy;
}

function append(relative, root, value) {
  const absolute = path.join(root, ...relative.split('/'));
  writeFileSync(absolute, `${readFileSync(absolute, 'utf8')}\n${value}\n`);
}

function refreshReceiptPayload(root) {
  const receiptPath = path.join(root, 'RELEASE-RECEIPT.json');
  const receipt = JSON.parse(readFileSync(receiptPath, 'utf8'));
  receipt.payload = canonicalPayloadDigest(root);
  writeFileSync(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`);
}

test('the generated repository passes its copied standalone verifier', (t) => {
  const receipt = JSON.parse(readFileSync(path.join(ROOT, 'RELEASE-RECEIPT.json'), 'utf8'));
  const report = verifyPublicTree(ROOT, {
    requirePublicationAuthorization: receipt.publication.authorized,
    expectedPublicationTarget: receipt.publication.authorized ? receipt.publication.scope.target : null,
  });
  assert.equal(report.ok, true, report.issues.join('\n'));
  assert.ok(report.files >= 10, 'the verification must cover a non-vacuous tree');
  assert.match(report.payload_sha256, /^[0-9a-f]{64}$/u);

  const clone = copyTree(t, 'root-git-metadata');
  mkdirSync(path.join(clone, '.git'), { recursive: true });
  writeFileSync(path.join(clone, '.git', 'HEAD'), 'ref: refs/heads/main\n');
  const cloneReport = verifyPublicTree(clone);
  assert.equal(cloneReport.ok, true, cloneReport.issues.join('\n'));
});

test('parsed machine-readable strings expose an encoded absolute file URL', (t) => {
  const copy = copyTree(t, 'parsed-data');
  const relative = 'evidence/demo-contract.json';
  const absolute = path.join(copy, ...relative.split('/'));
  const value = JSON.parse(readFileSync(absolute, 'utf8'));
  value.injected_source = pathToFileURL(path.join(path.parse(copy).root, 'synthetic', 'source-record.json')).href;
  const encoded = `${JSON.stringify(value, null, 2)}\n`.replace('file:', 'file\\u003a');
  writeFileSync(absolute, encoded);

  const report = verifyPublicTree(copy);
  assert.equal(report.ok, false);
  assert.ok(
    report.issues.some((issue) => issue.includes('demo-contract.json#$')
      && issue.includes('absolute filesystem path')),
    report.issues.join('\n'),
  );
});

test('generic filesystem, secret, email, and overclaim controls all fire', (t) => {
  const copy = copyTree(t, 'text-controls');
  const planted = [
    ['', 'srv', 'synthetic', 'notes.txt'].join('/'),
    pathToFileURL(path.join(path.parse(copy).root, 'synthetic', 'fixture.txt')).href,
    ['person', 'example.com'].join('@'),
    `${['s', 'k', '_'].join('')}live_${'x'.repeat(24)}`,
    ['production', 'ready'].join('-'),
    `${['R', 'AG'].join('')}-powered platform`,
    ['adopted', ' by ', '500'].join(''),
    ['award', 'winning'].join('-'),
  ].join('\n');
  append('NOTICE', copy, planted);

  const report = verifyPublicTree(copy);
  assert.equal(report.ok, false);
  for (const expected of [
    'absolute filesystem path', 'personal email address', 'secret-shaped value',
    'unsupported claim launch-readiness', 'unsupported claim retrieval-overclaim',
    'unsupported claim usage-overclaim', 'unsupported claim prize-overclaim',
  ]) assert.ok(report.issues.some((issue) => issue.includes(expected)), `${expected}\n${report.issues.join('\n')}`);
});

test('undocumented files, repository metadata, and every symbolic link are rejected', (t) => {
  const copy = copyTree(t, 'entries');
  writeFileSync(path.join(copy, 'extra.txt'), 'not documented\n');
  writeFileSync(path.join(copy, '.gitmodules'), '[submodule "fixture"]\n');
  mkdirSync(path.join(copy, 'nested', '.git'), { recursive: true });
  writeFileSync(path.join(copy, 'nested', '.git', 'HEAD'), 'ref: refs/heads/main\n');
  symlinkSync('README.md', path.join(copy, 'linked-readme.md'));

  const report = verifyPublicTree(copy);
  assert.equal(report.ok, false);
  assert.ok(report.issues.some((issue) => issue.includes('extra.txt: undocumented file')), report.issues.join('\n'));
  assert.ok(report.issues.some((issue) => issue.includes('.gitmodules: nested repositories')), report.issues.join('\n'));
  assert.ok(report.issues.some((issue) => issue.includes('nested/.git') && issue.includes('nested repositories')), report.issues.join('\n'));
  assert.ok(report.issues.some((issue) => issue.includes('linked-readme.md: symbolic links')), report.issues.join('\n'));
});

test('external links and local path escapes fail while the synthetic fixture remains allowed', (t) => {
  const copy = copyTree(t, 'links');
  const remote = `${['https', '://'].join('')}example.invalid/unlisted-source`;
  const escape = ['..', '..', 'outside.mjs'].join('/');
  append('README.md', copy, `[unlisted](${remote})`);
  append('tests/public-boundary.test.mjs', copy, `import ${JSON.stringify(escape)};`);
  append('NOTICE', copy, 'Morrow & Pine Air destroys no boundary term.');
  refreshReceiptPayload(copy);

  const report = verifyPublicTree(copy);
  assert.equal(report.ok, false);
  assert.ok(report.issues.some((issue) => issue.includes('undocumented remote URL')), report.issues.join('\n'));
  assert.ok(report.issues.some((issue) => issue.includes('module import escapes')), report.issues.join('\n'));
  assert.equal(report.issues.some((issue) => issue.includes('NOTICE') && issue.includes('Morrow & Pine Air')), false);
});

test('receipt digest detects any documented payload mutation', (t) => {
  const copy = copyTree(t, 'digest');
  append('NOTICE', copy, 'A harmless byte changes the payload.');
  const report = verifyPublicTree(copy);
  assert.equal(report.ok, false);
  assert.ok(report.issues.some((issue) => issue.includes('canonical payload digest mismatch')), report.issues.join('\n'));

  const publicationCases = [
    ['automated-authority', (receipt) => {
      receipt.publication = {
        authorized: true,
        authority: 'automated',
        scope: {
          source_commit: receipt.source.commit,
          payload_sha256: receipt.payload.sha256,
          provider: 'github',
          target: 'Zaidm6574/kannon-flagship-lab',
          visibility: 'public',
          pages: { branch: 'main', directory: 'docs' },
        },
      };
    }, 'publication authorization scope'],
    ['wrong-target', (receipt) => {
      receipt.publication.authorized = true;
      receipt.publication.authority = 'external-human';
      receipt.publication.scope = {
        source_commit: receipt.source.commit,
        payload_sha256: receipt.payload.sha256,
        provider: 'github',
        target: 'someone/else',
        visibility: 'public',
        pages: { branch: 'main', directory: 'docs' },
      };
    }, 'publication authorization scope'],
    ['wrong-binding', (receipt) => {
      receipt.publication.authorized = true;
      receipt.publication.authority = 'external-human';
      receipt.publication.scope = {
        source_commit: '0'.repeat(40),
        payload_sha256: '0'.repeat(64),
        provider: 'github',
        target: 'Zaidm6574/kannon-flagship-lab',
        visibility: 'public',
        pages: { branch: 'main', directory: 'docs' },
      };
    }, 'publication authorization scope'],
    ['taste-promotion', (receipt) => {
      receipt.human_review.taste = 'approved';
    }, 'cannot promote human taste authority'],
  ];
  for (const [tag, mutate, expected] of publicationCases) {
    const publicationCopy = copyTree(t, tag);
    const receiptPath = path.join(publicationCopy, 'RELEASE-RECEIPT.json');
    const receipt = JSON.parse(readFileSync(receiptPath, 'utf8'));
    mutate(receipt);
    writeFileSync(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`);
    const publicationReport = verifyPublicTree(publicationCopy);
    assert.equal(publicationReport.ok, false);
    assert.ok(publicationReport.issues.some((issue) => issue.includes(expected)), publicationReport.issues.join('\n'));
  }

  const unauthorizedCopy = copyTree(t, 'authorization-required');
  const unauthorizedReceiptPath = path.join(unauthorizedCopy, 'RELEASE-RECEIPT.json');
  const unauthorizedReceipt = JSON.parse(readFileSync(unauthorizedReceiptPath, 'utf8'));
  unauthorizedReceipt.publication = { authorized: false, authority: 'not-recorded', scope: null };
  unauthorizedReceipt.verification.command = `node scripts/verify-public.mjs --root . --expect-source-sha ${unauthorizedReceipt.source.commit} --require-clean-receipt`;
  unauthorizedReceipt.verification.require_publication_authorization = false;
  unauthorizedReceipt.verification.expected_publication_target = null;
  writeFileSync(unauthorizedReceiptPath, `${JSON.stringify(unauthorizedReceipt, null, 2)}\n`);
  const authorizationReport = verifyPublicTree(unauthorizedCopy, {
    requirePublicationAuthorization: true,
    expectedPublicationTarget: 'Zaidm6574/kannon-flagship-lab',
  });
  assert.equal(authorizationReport.ok, false);
  assert.ok(authorizationReport.issues.some((issue) => issue.includes('explicit publication authorization is required')), authorizationReport.issues.join('\n'));
});

test('receipt detects a copied verifier mutation even after the payload digest is refreshed', (t) => {
  const copy = copyTree(t, 'verifier-digest');
  append('scripts/verify-public.mjs', copy, '// synthetic verifier digest mutation');
  refreshReceiptPayload(copy);

  const report = verifyPublicTree(copy);
  assert.equal(report.ok, false);
  assert.ok(report.issues.some((issue) => issue.includes('copied verifier digest mismatch')), report.issues.join('\n'));
  assert.equal(report.issues.some((issue) => issue.includes('canonical payload digest mismatch')), false);
});

test('receipt detects a public boundary mutation even after the payload digest is refreshed', (t) => {
  const copy = copyTree(t, 'boundary-digest');
  append('PUBLIC-BOUNDARY.json', copy, ' ');
  refreshReceiptPayload(copy);

  const report = verifyPublicTree(copy);
  assert.equal(report.ok, false);
  assert.ok(report.issues.some((issue) => issue.includes('public boundary digest mismatch')), report.issues.join('\n'));
  assert.equal(report.issues.some((issue) => issue.includes('canonical payload digest mismatch')), false);
});
