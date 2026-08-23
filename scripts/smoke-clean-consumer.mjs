#!/usr/bin/env node
/**
 * Fresh-copy consumer smoke.
 *
 * Answers one question: can a stranger who receives only the documented files
 * of this repository build it? It copies the documented file list into a
 * scratch workspace, drops the surrounding environment, and then builds both
 * examples there with:
 *
 *   - no sibling directories from the machine this repository lives on,
 *   - no home directory, cache, credential, or configuration carried over,
 *   - no install step and no package registry,
 *   - no undocumented or executable external-network path in the copied verification sources,
 *   - no write of any kind back into the source tree.
 *
 * It then validates determinism, manifest digests, the no-JavaScript core, the
 * reduced-motion contract, and repository-subpath references for both built
 * sites, and runs the copied tests, asserting an exact passing test count so a
 * zero-test run cannot read as a pass.
 *
 * Usage:
 *   node scripts/smoke-clean-consumer.mjs
 *   node scripts/smoke-clean-consumer.mjs --keep   (leave the workspace behind)
 *   node scripts/smoke-clean-consumer.mjs --json
 *
 * This script has no git, network, publication, or approval authority. It can
 * only reject.
 */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
  existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { BOUNDARY_FILE, canonicalPayloadDigest } from './verify-public.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPOSITORY_ROOT = path.resolve(HERE, '..');

/**
 * Files this consumer lane added. They are copied by the smoke like any other
 * documented file, but they are only truly documented once they appear in
 * PUBLIC-BOUNDARY.json. pendingBoundaryIntegration() reports the difference
 * instead of hiding it.
 */
export const CONSUMER_LANE_FILES = Object.freeze([
  '.github/ISSUE_TEMPLATE/config.yml',
  '.github/ISSUE_TEMPLATE/feedback.yml',
  '.github/ISSUE_TEMPLATE/reproduction.yml',
  '.github/PULL_REQUEST_TEMPLATE.md',
  'CONTRIBUTING.md',
  'docs/extension-guide.html',
  'evidence/ADOPTION-BOUNDARY.md',
  'examples/README.md',
  'examples/harbor-line-press/brief.json',
  'examples/harbor-line-press/build.mjs',
  'examples/harbor-line-press/contract.json',
  'scripts/smoke-clean-consumer.mjs',
  'tests/consumer-example.test.mjs',
  'tests/consumer-fresh-copy.test.mjs',
]);

/** Tests executed inside the clean copy. */
export const SMOKE_TEST_FILES = Object.freeze([
  'tests/consumer-example.test.mjs',
  'tests/consumer-fresh-copy.test.mjs',
  'tests/demo-build.test.mjs',
  'tests/demo-page.test.mjs',
  'tests/pipeline-seam.test.mjs',
  'tests/quality-gate.test.mjs',
  'tests/retrieval-fixture.test.mjs',
  'tests/retrieval-invariants.test.mjs',
  'tests/retrieval-metrics.test.mjs',
  'tests/retrieval-mutation.test.mjs',
  'tests/runtime-motion.test.mjs',
  'tests/runtime-renderer.test.mjs',
  'tests/showcase-build.test.mjs',
  'tests/showcase-page.test.mjs',
]);

/** Named, not silently dropped. */
export const EXCLUDED_TEST_FILES = Object.freeze([
  Object.freeze({
    file: 'tests/public-boundary.test.mjs',
    reason: 'it verifies a generated release tree: it requires RELEASE-RECEIPT.json and rejects any file not yet listed in PUBLIC-BOUNDARY.json, neither of which exists in a working copy',
  }),
]);

/**
 * Exact number of tests the copied suite must report. Asserting a count, not
 * merely zero failures, keeps a suite that silently collected nothing from
 * reading as a pass.
 */
export const EXPECTED_TEST_COUNT = 121;

/** The only environment variables the clean child processes may see. */
export const ALLOWED_CHILD_ENV_KEYS = Object.freeze([
  'ALL_PROXY', 'HOME', 'HTTPS_PROXY', 'HTTP_PROXY', 'LANG', 'NO_COLOR', 'PATH', 'TMPDIR',
]);

/**
 * Variables the operating system injects into every child process regardless of
 * the environment it was given. They carry no private state, and rejecting them
 * would only mean rejecting the platform.
 */
export const PLATFORM_ENV_ALLOWANCES = Object.freeze([
  Object.freeze({ id: 'macos-core-foundation-encoding', pattern: /^__CF[A-Z_]*$/u }),
  Object.freeze({ id: 'windows-system-roots', pattern: /^(?:SystemRoot|SystemDrive|COMSPEC|PATHEXT|WINDIR)$/iu }),
]);

/**
 * URL shapes that are not network calls: an XML namespace identifier, the
 * reserved non-resolvable test domain, and loopback documentation.
 */
const URL_ALLOWANCES = Object.freeze([
  Object.freeze({ id: 'xml-namespace', pattern: /^http:\/\/www\.w3\.org\/[^\s]*$/u }),
  Object.freeze({ id: 'reserved-invalid-tld', pattern: /^https?:\/\/[^\s/]*\.invalid(?:[/:][^\s]*)?$/u }),
  Object.freeze({ id: 'loopback', pattern: /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?(?:\/[^\s]*)?$/u }),
]);

/**
 * Network *use*, not network vocabulary. Several files in this repository name
 * these APIs inside patterns that forbid them; matching the bare word would
 * flag the guard rather than the breach, so each rule requires call or import
 * syntax.
 */
const NETWORK_USE_PATTERNS = Object.freeze([
  Object.freeze({ id: 'network module import', pattern: /\b(?:from|import|require)\s*\(?\s*["']node:(?:http|https|http2|net|tls|dgram|dns)["']/u }),
  Object.freeze({ id: 'request constructor', pattern: /\bnew\s+(?:XMLHttpRequest|WebSocket|EventSource)\s*\(/u }),
  Object.freeze({ id: 'beacon call', pattern: /\bnavigator\s*\.\s*sendBeacon\s*\(/u }),
  Object.freeze({ id: 'fetch call', pattern: /(?<![\w.$\\])fetch\s*\(/u }),
  Object.freeze({ id: 'dependency install', pattern: /\bnpm\s+(?:install|ci|publish)\b/u }),
]);

const URL_PATTERN = /\bhttps?:\/\/[^\s<>"'`)\]}]+/giu;

export class ConsumerSmokeError extends Error {
  constructor(step, message) {
    super(`[consumer-smoke:${step}] ${message}`);
    this.name = 'ConsumerSmokeError';
    this.step = step;
  }
}

const utf8Compare = (a, b) => Buffer.compare(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

export function readBoundaryFiles(root = REPOSITORY_ROOT) {
  const absolute = path.join(root, BOUNDARY_FILE);
  const boundary = JSON.parse(readFileSync(absolute, 'utf8'));
  if (!Array.isArray(boundary.files) || boundary.files.some((value) => typeof value !== 'string')) {
    throw new ConsumerSmokeError('boundary', `${BOUNDARY_FILE} does not declare a string file list`);
  }
  return boundary.files;
}

/** Lane files that PUBLIC-BOUNDARY.json does not document yet. */
export function pendingBoundaryIntegration(root = REPOSITORY_ROOT) {
  const documented = new Set(readBoundaryFiles(root));
  return CONSUMER_LANE_FILES.filter((relative) => !documented.has(relative));
}

/** Documented files plus this lane's files: everything a stranger receives. */
export function resolveCopyList(root = REPOSITORY_ROOT) {
  return [...new Set([...readBoundaryFiles(root), ...CONSUMER_LANE_FILES])].sort(utf8Compare);
}

function walkFiles(root, relative = '', out = []) {
  for (const entry of readdirSync(path.join(root, relative), { withFileTypes: true })) {
    const child = relative ? `${relative}/${entry.name}` : entry.name;
    const info = lstatSync(path.join(root, ...child.split('/')));
    if (info.isDirectory()) walkFiles(root, child, out);
    else out.push(child);
  }
  return out.sort(utf8Compare);
}

function copyDocumentedFiles(root, copyList, destination) {
  for (const relative of copyList) {
    const source = path.join(root, ...relative.split('/'));
    if (!existsSync(source)) {
      throw new ConsumerSmokeError('copy', `documented file is missing from the source tree: ${relative}`);
    }
    const info = lstatSync(source);
    if (info.isSymbolicLink() || !info.isFile()) {
      throw new ConsumerSmokeError('copy', `documented entry is not a regular file: ${relative}`);
    }
    const target = path.join(destination, ...relative.split('/'));
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, readFileSync(source), { mode: 0o644 });
  }
  const copied = walkFiles(destination);
  const expected = [...copyList].sort(utf8Compare);
  if (JSON.stringify(copied) !== JSON.stringify(expected)) {
    throw new ConsumerSmokeError('copy', 'the clean copy does not contain exactly the documented file list');
  }
  for (const relative of copied) {
    if (relative.split('/').some((part) => part === '.git' || part === 'node_modules')) {
      throw new ConsumerSmokeError('copy', `the clean copy carried repository or dependency state: ${relative}`);
    }
  }
  return copied;
}

function assertNoUnexpectedNetworkReference(destination, copied) {
  const boundary = JSON.parse(readFileSync(path.join(destination, BOUNDARY_FILE), 'utf8'));
  const documentedSourceLinks = new Set(boundary.documented_source_links ?? []);
  const findings = [];
  for (const relative of copied) {
    const text = readFileSync(path.join(destination, ...relative.split('/')), 'utf8');
    if (/\.(?:mjs|cjs|js)$/u.test(relative)) {
      for (const rule of NETWORK_USE_PATTERNS) {
        // The optional embedding generator has one guarded loopback-only fetch.
        // It is never invoked by verify, tests, or this smoke; retrieval tests
        // prove that a non-loopback endpoint is rejected.
        if (relative === 'packages/retrieval/embedding.mjs' && rule.id === 'fetch call') continue;
        if (rule.pattern.test(text)) findings.push(`${relative}: ${rule.id}`);
      }
    }
    URL_PATTERN.lastIndex = 0;
    for (const match of text.matchAll(URL_PATTERN)) {
      const url = match[0].replace(/[.,;:`]+$/u, '');
      if (!documentedSourceLinks.has(url)
          && !URL_ALLOWANCES.some((allowance) => allowance.pattern.test(url))) {
        findings.push(`${relative}: remote URL ${url}`);
      }
    }
  }
  if (findings.length > 0) {
    throw new ConsumerSmokeError('no-network', `copied sources contain an undocumented or executable external network path:\n- ${findings.join('\n- ')}`);
  }
}

function cleanEnvironment(home, tmpdir) {
  return {
    PATH: process.env.PATH ?? '',
    HOME: home,
    TMPDIR: tmpdir,
    LANG: 'C',
    NO_COLOR: '1',
    // Point every proxy variable at a closed loopback port so that anything
    // which does try to reach out fails immediately and visibly.
    HTTP_PROXY: 'http://127.0.0.1:1',
    HTTPS_PROXY: 'http://127.0.0.1:1',
    ALL_PROXY: 'http://127.0.0.1:1',
  };
}

function runNode(args, { cwd, env, step }) {
  const result = spawnSync(process.execPath, args, {
    cwd, env, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
  });
  if (result.error) throw new ConsumerSmokeError(step, `could not start node: ${result.error.message}`);
  return result;
}

function requireSuccess(result, step, label) {
  if (result.status !== 0) {
    throw new ConsumerSmokeError(step, `${label} exited ${result.status}\n${result.stdout}${result.stderr}`);
  }
  return result;
}

function assertBareEnvironment(cwd, env) {
  const probe = requireSuccess(
    runNode(['-e', 'process.stdout.write(JSON.stringify(Object.keys(process.env).sort()))'], { cwd, env, step: 'environment' }),
    'environment',
    'environment probe',
  );
  const keys = JSON.parse(probe.stdout);
  const unexpected = keys.filter((key) => !ALLOWED_CHILD_ENV_KEYS.includes(key)
    && !PLATFORM_ENV_ALLOWANCES.some((allowance) => allowance.pattern.test(key)));
  if (unexpected.length > 0) {
    throw new ConsumerSmokeError('environment', `child processes inherited unexpected environment: ${unexpected.join(', ')}`);
  }
  return keys;
}

function readManifest(directory) {
  const manifestPath = path.join(directory, 'demo.manifest.json');
  if (!existsSync(manifestPath)) throw new ConsumerSmokeError('manifest', `${directory} has no demo.manifest.json`);
  return JSON.parse(readFileSync(manifestPath, 'utf8'));
}

function auditManifest(label, directory) {
  const manifest = readManifest(directory);
  if (manifest.schemaVersion !== 1 || manifest.kind !== 'github-pages-synthetic-demo-build') {
    throw new ConsumerSmokeError('manifest', `${label}: unexpected manifest identity`);
  }
  if (manifest.synthetic !== true || manifest.humanTaste !== 'pending') {
    throw new ConsumerSmokeError('manifest', `${label}: manifest must stay synthetic with human taste pending`);
  }
  if (manifest.entrypoint !== 'index.html') {
    throw new ConsumerSmokeError('manifest', `${label}: manifest entrypoint must be index.html`);
  }
  const entries = Object.entries(manifest.files ?? {});
  if (entries.length === 0) throw new ConsumerSmokeError('manifest', `${label}: manifest lists no files`);
  for (const required of ['favicon.svg', 'index.html', 'styles.css', 'runtime.js']) {
    if (!(required in (manifest.files ?? {}))) {
      throw new ConsumerSmokeError('manifest', `${label}: manifest omits ${required}`);
    }
  }
  for (const [relative, record] of entries) {
    const absolute = path.join(directory, ...relative.split('/'));
    if (!existsSync(absolute)) throw new ConsumerSmokeError('manifest', `${label}: ${relative} is listed but missing`);
    const bytes = readFileSync(absolute);
    if (record.byteSize !== bytes.byteLength || record.sha256 !== sha256(bytes)) {
      throw new ConsumerSmokeError('manifest', `${label}: ${relative} does not match its manifest digest`);
    }
  }
  return { inputSha256: manifest.inputSha256, fileCount: entries.length };
}

function decodeHtmlText(value) {
  return value
    .replace(/<[^>]*>/gu, ' ')
    .replace(/&amp;/gu, '&')
    .replace(/&lt;/gu, '<')
    .replace(/&gt;/gu, '>')
    .replace(/&quot;/gu, '"')
    .replace(/&#39;|&apos;/gu, "'")
    .replace(/\s+/gu, ' ')
    .trim();
}

function auditNoJsCore(label, directory, brief) {
  const html = readFileSync(path.join(directory, 'index.html'), 'utf8');
  const text = decodeHtmlText(html);
  const h1 = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/iu);
  if (!h1 || !decodeHtmlText(h1[1]).includes(brief.hero.headline)) {
    throw new ConsumerSmokeError('no-js-core', `${label}: the hero headline is not in a native h1`);
  }
  const cta = brief.hero.primaryCta;
  const anchors = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/giu)];
  const nativeCta = anchors.some((match) => match[1].includes(`href="${cta.href}"`)
    && decodeHtmlText(match[2]).includes(cta.label));
  if (!nativeCta) throw new ConsumerSmokeError('no-js-core', `${label}: the primary action is not a native anchor`);
  if (!/<details\b[^>]*\bopen\b[^>]*>/iu.test(html)) {
    throw new ConsumerSmokeError('no-js-core', `${label}: the proof ledger is not an open native details element`);
  }
  if (!text.includes(brief.metadata.notice)) {
    throw new ConsumerSmokeError('no-js-core', `${label}: the synthetic notice is not in the served HTML`);
  }
  if (/<script\b[^>]*>\s*[^<\s]/iu.test(html) || /\son[a-z]+\s*=/iu.test(html)) {
    throw new ConsumerSmokeError('no-js-core', `${label}: the page carries inline script or an inline event handler`);
  }
  // Every chapter heading and fact reaches the reader without JavaScript.
  for (const chapter of brief.chapters) {
    if (!text.includes(chapter.heading)) {
      throw new ConsumerSmokeError('no-js-core', `${label}: chapter copy is missing without JavaScript: ${chapter.id}`);
    }
    for (const fact of chapter.facts) {
      if (!text.includes(fact.value)) {
        throw new ConsumerSmokeError('no-js-core', `${label}: fact copy is missing without JavaScript: ${fact.id}`);
      }
    }
  }
  return { anchors: anchors.length };
}

function auditReducedMotion(label, directory) {
  const css = readFileSync(path.join(directory, 'styles.css'), 'utf8');
  const query = /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/iu;
  if (!query.test(css)) {
    throw new ConsumerSmokeError('reduced-motion', `${label}: styles.css has no reduced-motion contract`);
  }
  const block = css.slice(css.search(query));
  if (!/(?:animation(?:-duration)?|transition(?:-duration)?)\s*:\s*(?:none|(?:0|\.0*1|0\.0*1)m?s)/iu.test(block)) {
    throw new ConsumerSmokeError('reduced-motion', `${label}: reduced-motion rules do not remove animation or transition time`);
  }
  if (!/\[data-fl-reveal\]\s*\{\s*opacity:\s*1;\s*transform:\s*none;/mu.test(css)) {
    throw new ConsumerSmokeError('reduced-motion', `${label}: the settled reveal baseline is not the default state`);
  }
  const runtime = readFileSync(path.join(directory, 'runtime.js'), 'utf8');
  if (!runtime.includes('prefers-reduced-motion: reduce') || !runtime.includes('settle("reduced")')) {
    throw new ConsumerSmokeError('reduced-motion', `${label}: runtime.js has no reduced-motion settle path`);
  }
  return { runtimeBytes: Buffer.byteLength(runtime, 'utf8') };
}

function auditSubpathReferences(label, directory) {
  const references = [];
  for (const relative of ['index.html', 'styles.css']) {
    const source = readFileSync(path.join(directory, relative), 'utf8');
    const found = relative.endsWith('.html')
      ? [...source.matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/giu)].map((match) => match[1])
      : [...source.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/giu)].map((match) => match[1]);
    for (const raw of found) {
      const reference = raw.trim();
      if (reference.startsWith('#')) continue;
      if (reference.startsWith('/') || /^(?:\/\/|[a-z][a-z0-9+.-]*:)/iu.test(reference)) {
        throw new ConsumerSmokeError('subpath', `${label}: ${relative} uses a reference that breaks under a repository subpath: ${reference}`);
      }
      const target = path.resolve(directory, reference.split(/[?#]/u, 1)[0]);
      const contained = path.relative(directory, target);
      if (contained.startsWith('..') || path.isAbsolute(contained)) {
        throw new ConsumerSmokeError('subpath', `${label}: ${relative} escapes the built site: ${reference}`);
      }
      if (!existsSync(target)) {
        throw new ConsumerSmokeError('subpath', `${label}: ${relative} points at a missing file: ${reference}`);
      }
      references.push(reference);
    }
  }
  return references.sort(utf8Compare);
}

function compareDirectories(label, left, right) {
  const leftFiles = walkFiles(left);
  const rightFiles = walkFiles(right);
  if (JSON.stringify(leftFiles) !== JSON.stringify(rightFiles)) {
    throw new ConsumerSmokeError('determinism', `${label}: two builds produced different file sets`);
  }
  for (const relative of leftFiles) {
    const a = readFileSync(path.join(left, ...relative.split('/')));
    const b = readFileSync(path.join(right, ...relative.split('/')));
    if (!a.equals(b)) {
      throw new ConsumerSmokeError('determinism', `${label}: ${relative} differs between two independent builds`);
    }
  }
  return leftFiles.length;
}

function parseTestSummary(output, step) {
  // Accept both the TAP summary and the spec reporter's summary, so the smoke
  // does not depend on which reporter a given Node release defaults to.
  const read = (key) => {
    const match = output.match(new RegExp(`^(?:#|ℹ)\\s*${key}\\s+(\\d+)\\s*$`, 'mu'));
    return match ? Number.parseInt(match[1], 10) : null;
  };
  const summary = { tests: read('tests'), pass: read('pass'), fail: read('fail') };
  if (summary.tests === null || summary.pass === null || summary.fail === null) {
    throw new ConsumerSmokeError(step, `could not read a test summary from the runner output\n${output}`);
  }
  return summary;
}

export async function runCleanConsumerSmoke({ root = REPOSITORY_ROOT, keep = false, log = () => {} } = {}) {
  const steps = [];
  const record = (step, detail) => {
    steps.push({ step, detail });
    log(`[consumer-smoke] ${step}: ${detail}`);
  };

  const copyList = resolveCopyList(root);
  const pending = pendingBoundaryIntegration(root);
  const sourceDigestBefore = canonicalPayloadDigest(root);

  const workspace = mkdtempSync(path.join(os.tmpdir(), 'flagship-clean-consumer-'));
  const repository = path.join(workspace, 'repository');
  const home = path.join(workspace, 'home');
  const outputs = path.join(workspace, 'out');
  mkdirSync(repository);
  mkdirSync(home);
  mkdirSync(outputs);

  try {
    const copied = copyDocumentedFiles(root, copyList, repository);
    record('copy', `${copied.length} documented files copied into a scratch workspace`);

    const neighbours = readdirSync(workspace).sort();
    if (JSON.stringify(neighbours) !== JSON.stringify(['home', 'out', 'repository'])) {
      throw new ConsumerSmokeError('isolation', `the workspace has unexpected neighbours: ${neighbours.join(', ')}`);
    }
    if (existsSync(path.join(repository, 'node_modules')) || existsSync(path.join(repository, '.git'))) {
      throw new ConsumerSmokeError('isolation', 'the clean copy has dependency or repository state');
    }
    record('isolation', 'no sibling repository, dependency tree, or repository metadata is reachable from the copy');

    // A copied test that is neither run nor named as excluded would be a silent
    // gap in coverage, so it stops the smoke.
    const excludedTests = EXCLUDED_TEST_FILES.map((entry) => entry.file);
    const unaccountedTests = copied.filter((relative) => /^tests\/[^/]+\.mjs$/u.test(relative)
      && !SMOKE_TEST_FILES.includes(relative) && !excludedTests.includes(relative));
    if (unaccountedTests.length > 0) {
      throw new ConsumerSmokeError('tests', `copied tests are neither run nor explicitly excluded: ${unaccountedTests.join(', ')}`);
    }

    assertNoUnexpectedNetworkReference(repository, copied);
    record('network-boundary', 'copied verification sources expose no undocumented or executable external-network path; the optional loopback embedding client is not invoked by this smoke');

    const env = cleanEnvironment(home, workspace);
    const envKeys = assertBareEnvironment(repository, env);
    record('environment', `child processes see only ${envKeys.join(', ')}`);

    const firstBrief = JSON.parse(readFileSync(path.join(repository, 'evidence', 'demo-brief.json'), 'utf8'));
    const secondBrief = JSON.parse(readFileSync(path.join(repository, 'examples', 'harbor-line-press', 'brief.json'), 'utf8'));

    requireSuccess(
      runNode(['scripts/build-demo.mjs', '--check'], { cwd: repository, env, step: 'build' }),
      'build',
      'the first example build check',
    );
    record('build:first-example', 'a fresh render of the first example equals the checked-in site byte for byte');

    const secondA = path.join(outputs, 'harbor-line-press-a');
    const secondB = path.join(outputs, 'harbor-line-press-b');
    for (const target of [secondA, secondB]) {
      requireSuccess(
        runNode(['examples/harbor-line-press/build.mjs', '--out', target], { cwd: repository, env, step: 'build' }),
        'build',
        `the second example build into ${path.basename(target)}`,
      );
    }
    const builtFiles = compareDirectories('second example', secondA, secondB);
    record('build:second-example', `${builtFiles} files, byte identical across two independent builds`);

    const sites = [
      { label: 'first example', directory: path.join(repository, 'docs', 'examples', 'morrow-pine-air'), brief: firstBrief },
      { label: 'second example', directory: secondA, brief: secondBrief },
    ];
    const audits = [];
    for (const site of sites) {
      const manifest = auditManifest(site.label, site.directory);
      const core = auditNoJsCore(site.label, site.directory, site.brief);
      const motion = auditReducedMotion(site.label, site.directory);
      const references = auditSubpathReferences(site.label, site.directory);
      audits.push({ label: site.label, ...manifest, ...core, ...motion, references });
    }
    if (audits[0].inputSha256 === audits[1].inputSha256) {
      throw new ConsumerSmokeError('manifest', 'both examples reported the same input digest');
    }
    record('manifests', audits.map((audit) => `${audit.label} ${audit.inputSha256.slice(0, 12)} (${audit.fileCount} files)`).join('; '));
    record('no-js-core', 'both sites carry their h1, primary anchor, open proof details, disclosure, and every chapter fact in served HTML');
    record('reduced-motion', 'both sites settle motion in CSS and in the runtime reduced-motion path');
    record('subpath-references', `every reference stays repository-relative (${audits.flatMap((audit) => audit.references).length} checked)`);

    requireSuccess(
      runNode(['scripts/build-showcase.mjs', '--out', 'docs', '--check'], { cwd: repository, env, step: 'showcase' }),
      'showcase',
      'the Kannon product showcase build check',
    );
    record('showcase', 'the Kannon product page equals a fresh deterministic compile and links both checked-in example builds');

    const testRun = runNode(['--test', '--test-reporter=tap', ...SMOKE_TEST_FILES], { cwd: repository, env, step: 'tests' });
    const summary = parseTestSummary(`${testRun.stdout}${testRun.stderr}`, 'tests');
    if (summary.fail !== 0 || summary.pass !== EXPECTED_TEST_COUNT || summary.tests !== EXPECTED_TEST_COUNT) {
      throw new ConsumerSmokeError(
        'tests',
        `expected exactly ${EXPECTED_TEST_COUNT} passing tests, received ${JSON.stringify(summary)}\n${testRun.stdout}${testRun.stderr}`,
      );
    }
    record('tests', `${summary.pass}/${EXPECTED_TEST_COUNT} copied tests passed in the clean copy`);
    record('tests:excluded', EXCLUDED_TEST_FILES.map((entry) => `${entry.file} (${entry.reason})`).join('; '));

    const stillDocumented = walkFiles(repository);
    if (JSON.stringify(stillDocumented) !== JSON.stringify([...copyList].sort(utf8Compare))) {
      throw new ConsumerSmokeError('source-untouched', 'the clean copy gained or lost files during the smoke');
    }
    const sourceDigestAfter = canonicalPayloadDigest(root);
    if (sourceDigestAfter.sha256 !== sourceDigestBefore.sha256
      || sourceDigestAfter.file_count !== sourceDigestBefore.file_count) {
      throw new ConsumerSmokeError('source-untouched', 'the source tree changed while the smoke ran');
    }
    record('source-untouched', `source payload digest unchanged (${sourceDigestBefore.sha256.slice(0, 12)}, ${sourceDigestBefore.file_count} files)`);

    if (pending.length > 0) {
      record('boundary-integration-pending', `not yet listed in ${BOUNDARY_FILE}: ${pending.join(', ')}`);
    }

    return Object.freeze({
      ok: true,
      authority: 'reject-only',
      humanTaste: 'pending',
      workspace: keep ? workspace : null,
      copiedFileCount: copyList.length,
      pendingBoundaryIntegration: pending,
      excludedTests: EXCLUDED_TEST_FILES.map((entry) => entry.file),
      testCount: EXPECTED_TEST_COUNT,
      sourcePayloadSha256: sourceDigestBefore.sha256,
      steps,
    });
  } finally {
    if (!keep) rmSync(workspace, { recursive: true, force: true });
  }
}

function parseCli(argv) {
  const options = { keep: false, json: false };
  for (const argument of argv) {
    if (argument === '--keep') options.keep = true;
    else if (argument === '--json') options.json = true;
    else throw new ConsumerSmokeError('usage', `unknown option ${argument}; usage: [--keep] [--json]`);
  }
  return options;
}

const isCli = process.argv[1]
  && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCli) {
  try {
    const options = parseCli(process.argv.slice(2));
    const report = await runCleanConsumerSmoke({
      keep: options.keep,
      log: options.json ? () => {} : (line) => process.stdout.write(`${line}\n`),
    });
    if (options.json) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    else process.stdout.write('[consumer-smoke] pass: a documented-files-only copy builds both examples from checked-in data with no dependency install or configured provider call. This is a machine floor, not packet-level network observation, adoption, or taste approval.\n');
  } catch (error) {
    process.stderr.write(`${error?.stack ?? error}\n`);
    process.exitCode = 1;
  }
}
