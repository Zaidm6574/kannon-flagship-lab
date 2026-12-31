#!/usr/bin/env node
import { plateAssets } from "../packages/runtime/illustrations.mjs";

import { createHash } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, '..');

export const DEFAULT_RUNTIME_URL = new URL('../packages/pipeline/index.mjs', import.meta.url);
export const DEFAULT_BRIEF_URL = new URL('../evidence/demo-brief.json', import.meta.url);
export const DEFAULT_CONTRACT_URL = new URL('../evidence/demo-contract.json', import.meta.url);
export const DEFAULT_RETRIEVAL_URL = new URL('../fixtures/morrow-pine-air.retrieval.json', import.meta.url);
export const DEFAULT_ASSET_ROOT = PROJECT_ROOT;
export const DEFAULT_OUTPUT_DIR = path.resolve(PROJECT_ROOT, 'docs/examples/morrow-pine-air');
export const REQUIRED_RUNTIME_FILES = Object.freeze([
  'favicon.svg',
  'index.html',
  'styles.css',
  'runtime.js',
]);

const SHA256 = /^[a-f0-9]{64}$/;
const EXTERNAL_REFERENCE = /^(?:\/\/|[a-z][a-z0-9+.-]*:)/i;
const TAGS = /<[^>]*>/g;

export class DemoBuildError extends Error {
  constructor(code, message, options) {
    super(`[demo-build:${code}] ${message}`, options);
    this.name = 'DemoBuildError';
    this.code = code;
  }
}

function fail(code, message, options) {
  throw new DemoBuildError(code, message, options);
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [
      key,
      canonicalize(value[key]),
    ]));
  }
  return value;
}

function canonicalJson(value) {
  return JSON.stringify(canonicalize(value));
}

function decodeHtmlText(value) {
  return value
    .replace(TAGS, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&mdash;|&#8212;/g, '—')
    .replace(/&ndash;|&#8211;/g, '–')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function assertSafeFilePath(filePath) {
  if (typeof filePath !== 'string' || filePath.length === 0) {
    fail('UNSAFE_OUTPUT_PATH', 'runtime file paths must be non-empty strings');
  }
  if (filePath.includes('\\') || filePath.includes('\0') || path.posix.isAbsolute(filePath)) {
    fail('UNSAFE_OUTPUT_PATH', `runtime returned unsafe output path ${JSON.stringify(filePath)}`);
  }
  const normalized = path.posix.normalize(filePath);
  if (normalized !== filePath || normalized === '..' || normalized.startsWith('../')) {
    fail('UNSAFE_OUTPUT_PATH', `runtime returned escaping output path ${JSON.stringify(filePath)}`);
  }
}

function assertLocalReferences(source, label) {
  const attributePattern = /\b(?:href|src)\s*=\s*["']([^"']+)["']/gi;
  for (const match of source.matchAll(attributePattern)) {
    const reference = match[1].trim();
    if (reference.startsWith('#')) continue;
    if (reference.startsWith('/') || EXTERNAL_REFERENCE.test(reference)) {
      fail('NON_LOCAL_REFERENCE', `${label} contains a non-subpath-safe reference: ${reference}`);
    }
    const withoutSuffix = reference.split(/[?#]/, 1)[0];
    if (withoutSuffix === '..' || withoutSuffix.startsWith('../')) {
      fail('NON_LOCAL_REFERENCE', `${label} contains an escaping reference: ${reference}`);
    }
  }

  const cssUrlPattern = /url\(\s*["']?([^"')]+)["']?\s*\)/gi;
  for (const match of source.matchAll(cssUrlPattern)) {
    const reference = match[1].trim();
    if (reference.startsWith('/') || EXTERNAL_REFERENCE.test(reference)) {
      fail('NON_LOCAL_REFERENCE', `${label} contains a non-local CSS URL: ${reference}`);
    }
    const withoutSuffix = reference.split(/[?#]/, 1)[0];
    if (withoutSuffix === '..' || withoutSuffix.startsWith('../')) {
      fail('NON_LOCAL_REFERENCE', `${label} contains an escaping CSS URL: ${reference}`);
    }
  }
}

function assertSourceVisibleCore(html, brief) {
  const h1 = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  if (!h1 || !decodeHtmlText(h1[1]).includes(brief.hero.headline)) {
    fail('CORE_H1_MISSING', 'rendered HTML must contain the synthetic hero headline in a native H1');
  }

  const anchors = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)];
  const expectedCta = brief.hero.primaryCta;
  const nativeCta = anchors.find((match) => {
    const href = match[1].match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
    return href === expectedCta.href && decodeHtmlText(match[2]).includes(expectedCta.label);
  });
  if (!nativeCta) {
    fail('CORE_CTA_MISSING', 'rendered HTML must contain the primary task as a native anchor');
  }

  const pageText = decodeHtmlText(html);
  if (!pageText.includes(brief.metadata.notice)) {
    fail('DISCLOSURE_MISSING', 'rendered HTML must expose the exact synthetic-demo notice');
  }
  if (!/<details\b[^>]*\bopen\b[^>]*>/i.test(html)) {
    fail('PROOF_DISCLOSURE_MISSING', 'rendered HTML must include an initially open native proof details element');
  }
  if (!pageText.includes(brief.proof.heading) || !pageText.includes(brief.proof.summary)) {
    fail('PROOF_COPY_MISSING', 'rendered proof disclosure must explain the configured evidence boundary');
  }
}

function assertReducedMotion(styles) {
  if (!/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/i.test(styles)) {
    fail('REDUCED_MOTION_MISSING', 'styles.css must include a prefers-reduced-motion: reduce contract');
  }
  const reducedBlock = styles.slice(styles.search(/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/i));
  if (!/(?:animation(?:-duration)?|transition(?:-duration)?)\s*:\s*(?:none|(?:0|\.0*1|0\.0*1)m?s)/i.test(reducedBlock)) {
    fail('REDUCED_MOTION_UNSETTLED', 'reduced-motion CSS must explicitly remove animation or transition time');
  }
}

function assertPlainMap(value, label) {
  const prototype = value && typeof value === 'object' ? Object.getPrototypeOf(value) : null;
  if (!value || Array.isArray(value) || (prototype !== Object.prototype && prototype !== null)) {
    fail('MALFORMED_BUNDLE', `${label} must be a plain object`);
  }
}

export function validateBundle(bundle, { brief, contract } = {}) {
  assertPlainMap(bundle, 'renderFlagship result');
  if (bundle.schemaVersion !== 1 || bundle.kind !== 'flagship-static-bundle') {
    fail('MALFORMED_BUNDLE', 'runtime must return schemaVersion 1 kind flagship-static-bundle');
  }
  if (bundle.rendererId !== contract.rendererId) {
    fail('RENDERER_ID_MISMATCH', `expected rendererId ${contract.rendererId}, received ${bundle.rendererId}`);
  }
  if (!SHA256.test(bundle.inputSha256 ?? '')) {
    fail('MALFORMED_BUNDLE', 'runtime must return a lowercase SHA-256 input digest');
  }

  assertPlainMap(bundle.files, 'bundle.files');
  assertPlainMap(bundle.manifest, 'bundle.manifest');
  assertPlainMap(bundle.manifest.files, 'bundle.manifest.files');
  if (bundle.manifest.entrypoint !== 'index.html') {
    fail('MALFORMED_BUNDLE', 'runtime manifest entrypoint must be index.html');
  }

  for (const requiredPath of REQUIRED_RUNTIME_FILES) {
    if (!(requiredPath in bundle.files)) {
      fail('MALFORMED_BUNDLE', `runtime bundle is missing ${requiredPath}`);
    }
  }

  const filePaths = Object.keys(bundle.files).sort();
  const manifestPaths = Object.keys(bundle.manifest.files).sort();
  if (canonicalJson(filePaths) !== canonicalJson(manifestPaths)) {
    fail('MANIFEST_FILE_SET_MISMATCH', 'runtime files and manifest files must name the same paths');
  }

  for (const filePath of filePaths) {
    assertSafeFilePath(filePath);
    const contents = bundle.files[filePath];
    if (typeof contents !== 'string') {
      fail('MALFORMED_BUNDLE', `${filePath} must be a UTF-8 string`);
    }
    const entry = bundle.manifest.files[filePath];
    assertPlainMap(entry, `manifest entry ${filePath}`);
    const byteSize = Buffer.byteLength(contents, 'utf8');
    const digest = sha256(contents);
    if (entry.byteSize !== byteSize || entry.sha256 !== digest) {
      fail('MANIFEST_DIGEST_MISMATCH', `${filePath} does not match its byteSize/SHA-256 manifest entry`);
    }
    assertLocalReferences(contents, filePath);
  }

  assertSourceVisibleCore(bundle.files['index.html'], brief);
  assertReducedMotion(bundle.files['styles.css']);

  const runtimeBytes = Buffer.byteLength(bundle.files['runtime.js'], 'utf8');
  if (runtimeBytes > contract.motion.runtimeBytesMax) {
    fail('RUNTIME_BUDGET_EXCEEDED', `runtime.js is ${runtimeBytes} bytes; limit is ${contract.motion.runtimeBytesMax}`);
  }

  return bundle;
}

async function readJson(url, label) {
  let source;
  try {
    source = await readFile(url, 'utf8');
  } catch (cause) {
    fail('INPUT_UNAVAILABLE', `could not read ${label} at ${fileURLToPath(url)}`, { cause });
  }
  try {
    return JSON.parse(source);
  } catch (cause) {
    fail('INPUT_INVALID_JSON', `${label} is not valid JSON`, { cause });
  }
}

async function loadRenderer(runtimeUrl, { withRetrieval = false } = {}) {
  let runtime;
  try {
    runtime = await import(runtimeUrl.href);
  } catch (cause) {
    fail(
      'RUNTIME_INTERFACE_UNAVAILABLE',
      `expected ${fileURLToPath(runtimeUrl)} to export the required public render interface`,
      { cause },
    );
  }
  const exportName = withRetrieval ? 'renderRetrievedFlagship' : 'renderFlagship';
  if (typeof runtime[exportName] !== 'function') {
    fail(
      'RUNTIME_INTERFACE_UNAVAILABLE',
      `${fileURLToPath(runtimeUrl)} does not export ${exportName}(${withRetrieval ? '{ brief, contract, retrieval }' : '{ brief, contract }'})`,
    );
  }
  return runtime[exportName];
}

function buildManifest(bundle, staticAssets) {
  const files = Object.fromEntries([
    ...Object.entries(bundle.manifest.files),
    ...Object.entries(staticAssets),
  ].sort(([left], [right]) => left.localeCompare(right)));
  return `${JSON.stringify({
    schemaVersion: 1,
    kind: 'github-pages-synthetic-demo-build',
    authority: 'deterministic-build-evidence-only',
    synthetic: true,
    humanTaste: 'pending',
    rendererId: bundle.rendererId,
    inputSha256: bundle.inputSha256,
    directionTrace: bundle.manifest.directionTrace,
    entrypoint: bundle.manifest.entrypoint,
    files,
  }, null, 2)}\n`;
}

function outputFiles(bundle, staticAssets) {
  return {
    ...bundle.files,
    ...staticAssets.files,
    'demo.manifest.json': buildManifest(bundle, staticAssets.manifest),
    '.nojekyll': '',
  };
}

async function describeStaticAssets(brief, assetRoot) {
  const assetPaths = [...new Set(brief.chapters
    .map((chapter) => chapter.asset?.src)
    .filter(Boolean).concat(plateAssets(brief.hero.illustration)))].sort();
  const entries = [];
  const files = {};
  for (const assetPath of assetPaths) {
    assertSafeFilePath(assetPath);
    const absolute = path.resolve(assetRoot, ...assetPath.split('/'));
    const relative = path.relative(assetRoot, absolute);
    if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
      fail('UNSAFE_ASSET_PATH', `${assetPath} resolves outside the public asset source root`);
    }
    let contents;
    try {
      contents = await readFile(absolute);
    } catch (cause) {
      fail('LOCAL_ASSET_MISSING', `${assetPath} is required by the synthetic brief`, { cause });
    }
    const mediaType = assetPath.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream';
    files[assetPath] = contents.toString('utf8');
    entries.push([assetPath, {
      mediaType,
      encoding: assetPath.endsWith('.svg') ? 'utf8' : 'binary',
      byteSize: contents.byteLength,
      sha256: sha256(contents),
    }]);
  }
  return { files, manifest: Object.fromEntries(entries) };
}

async function assertCheckedInFiles(outDir, files) {
  for (const [filePath, expected] of Object.entries(files)) {
    const absolute = path.resolve(outDir, ...filePath.split('/'));
    let actual;
    try {
      actual = await readFile(absolute, 'utf8');
    } catch (cause) {
      fail('CHECKED_IN_OUTPUT_MISSING', `${filePath} is missing; run node scripts/build-demo.mjs`, { cause });
    }
    if (actual !== expected) {
      fail('CHECKED_IN_OUTPUT_STALE', `${filePath} differs from a fresh deterministic render`);
    }
  }
}

async function writeOutputFiles(outDir, files) {
  await mkdir(outDir, { recursive: true });
  for (const [filePath, contents] of Object.entries(files)) {
    assertSafeFilePath(filePath);
    const absolute = path.resolve(outDir, ...filePath.split('/'));
    const relative = path.relative(outDir, absolute);
    if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
      fail('UNSAFE_OUTPUT_PATH', `${filePath} resolves outside the demo output directory`);
    }
    await mkdir(path.dirname(absolute), { recursive: true });
    await writeFile(absolute, contents, 'utf8');
  }
}

export async function buildDemo({
  runtimeUrl = DEFAULT_RUNTIME_URL,
  briefUrl = DEFAULT_BRIEF_URL,
  contractUrl = DEFAULT_CONTRACT_URL,
  retrievalUrl = DEFAULT_RETRIEVAL_URL,
  assetRoot = DEFAULT_ASSET_ROOT,
  outDir = DEFAULT_OUTPUT_DIR,
  brief,
  contract,
  retrieval,
  check = false,
} = {}) {
  const resolvedRuntimeUrl = runtimeUrl instanceof URL ? runtimeUrl : pathToFileURL(path.resolve(runtimeUrl));
  const resolvedBrief = brief ?? await readJson(briefUrl instanceof URL ? briefUrl : pathToFileURL(path.resolve(briefUrl)), 'demo brief');
  const resolvedContract = contract ?? await readJson(contractUrl instanceof URL ? contractUrl : pathToFileURL(path.resolve(contractUrl)), 'demo contract');
  const resolvedRetrieval = retrieval === null
    ? null
    : retrieval ?? await readJson(retrievalUrl instanceof URL ? retrievalUrl : pathToFileURL(path.resolve(retrievalUrl)), 'retrieval plan');
  const render = await loadRenderer(resolvedRuntimeUrl, { withRetrieval: resolvedRetrieval !== null });
  const inputs = resolvedRetrieval === null
    ? { brief: resolvedBrief, contract: resolvedContract }
    : { brief: resolvedBrief, contract: resolvedContract, retrieval: resolvedRetrieval };

  const first = await render(inputs);
  const second = await render(inputs);
  if (canonicalJson(first) !== canonicalJson(second)) {
    fail('NONDETERMINISTIC_RENDER', 'identical inputs produced different runtime bundle bytes');
  }

  const bundle = validateBundle(first, { brief: resolvedBrief, contract: resolvedContract });
  const resolvedOutDir = path.resolve(outDir);
  const staticAssets = await describeStaticAssets(resolvedBrief, path.resolve(assetRoot));
  const files = outputFiles(bundle, staticAssets);

  if (check) await assertCheckedInFiles(resolvedOutDir, files);
  else await writeOutputFiles(resolvedOutDir, files);

  return Object.freeze({
    mode: check ? 'checked' : 'written',
    rendererId: bundle.rendererId,
    inputSha256: bundle.inputSha256,
    outputDirectory: resolvedOutDir,
    fileCount: Object.keys(files).length,
  });
}

function parseCli(argv) {
  let outDir = DEFAULT_OUTPUT_DIR;
  let check = false;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--check') check = true;
    else if (argument === '--out') outDir = argv[++index] ?? '';
    else if (argument.startsWith('--out=')) outDir = argument.slice('--out='.length);
    else fail('USAGE', `unknown option ${argument}; usage: node scripts/build-demo.mjs [--out <directory>] [--check]`);
  }
  if (!outDir) fail('USAGE', '--out requires a directory');
  return { check, outDir };
}

const isCli = process.argv[1]
  && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCli) {
  try {
    const result = await buildDemo(parseCli(process.argv.slice(2)));
    process.stdout.write(
      `[demo-build] ${result.mode} ${result.fileCount} files with ${result.rendererId} (${result.inputSha256})\n`,
    );
  } catch (error) {
    process.stderr.write(`${error?.stack ?? error}\n`);
    process.exitCode = 1;
  }
}
