#!/usr/bin/env node

import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { EXPECTED_TEST_COUNT } from './smoke-clean-consumer.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT_ROOT = path.resolve(SCRIPT_DIR, '..');
export const DEFAULT_SOURCE_DIR = path.join(PROJECT_ROOT, 'showcase');
export const DEFAULT_RETRIEVAL_EVIDENCE = path.join(PROJECT_ROOT, 'evidence/retrieval-lane.json');

export const SHOWCASE_SOURCE_FILES = Object.freeze({
  'index.template.html': 'index.html',
  'styles.css': 'styles.css',
  'runtime.js': 'runtime.js',
  'favicon.svg': 'favicon.svg',
  'assets/constraint-press.svg': 'assets/constraint-press.svg',
});

const guideFiles = Object.freeze({
  "evidence/demo-brief.json": "source/evidence/demo-brief.json",
  "examples/harbor-line-press/brief.json": "source/examples/harbor-line-press/brief.json",
  "examples/harbor-line-press/build.mjs": "source/examples/harbor-line-press/build.mjs.txt",
  "examples/harbor-line-press/retrieval.json": "source/examples/harbor-line-press/retrieval.json",
  "examples/harbor-line-press/contract.json": "source/examples/harbor-line-press/contract.json",
  "CONTRIBUTING.md": "source/CONTRIBUTING.md.txt",
  "README.md": "source/README.md.txt",
  "examples/README.md": "source/examples/README.md.txt",
  "evidence/ADOPTION-BOUNDARY.md": "source/evidence/ADOPTION-BOUNDARY.md.txt"
});

export const SHOWCASE_OUTPUT_FILES = Object.freeze([
  ...Object.values(guideFiles),
  'assets/constraint-press.svg',
  'favicon.svg',
  'index.html',
  'runtime.js',
  'showcase.manifest.json',
  'styles.css',
]);

const TOKENS = Object.freeze({
  TEST_COUNT: '%%TEST_COUNT%%',
  DOCUMENT_COUNT: '%%DOCUMENT_COUNT%%',
  QUERY_COUNT: '%%QUERY_COUNT%%',
  SEMANTIC_RECALL: '%%SEMANTIC_RECALL%%',
  SEMANTIC_NDCG: '%%SEMANTIC_NDCG%%',
});

const EXTERNAL_REFERENCE = /^(?:\/\/|[a-z][a-z0-9+.-]*:|\/)/iu;

export class ShowcaseBuildError extends Error {
  constructor(code, message, options) {
    super(`[showcase-build:${code}] ${message}`, options);
    this.name = 'ShowcaseBuildError';
    this.code = code;
  }
}

function fail(code, message, options) {
  throw new ShowcaseBuildError(code, message, options);
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function utf8Compare([left], [right]) {
  return Buffer.compare(Buffer.from(left, 'utf8'), Buffer.from(right, 'utf8'));
}

function assertSafeRelative(relative) {
  if (typeof relative !== 'string' || relative.length === 0 || relative.includes('\\') || relative.includes('\0')) {
    fail('UNSAFE_PATH', `unsafe showcase path ${JSON.stringify(relative)}`);
  }
  const normalized = path.posix.normalize(relative);
  if (normalized !== relative || normalized === '..' || normalized.startsWith('../') || path.posix.isAbsolute(relative)) {
    fail('UNSAFE_PATH', `showcase path escapes its root: ${JSON.stringify(relative)}`);
  }
}

function formatMetric(value, label) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) {
    fail('EVIDENCE_INVALID', `${label} must be a finite metric between zero and one`);
  }
  return value.toFixed(3);
}

export function factsFromEvidence(record, testCount = EXPECTED_TEST_COUNT) {
  const documentCount = record?.corpus?.document_count;
  const queryCount = record?.corpus?.query_count;
  const semanticRecall = record?.metrics?.semantic?.recall_at_5;
  const semanticNdcg = record?.metrics?.semantic?.ndcg_at_5;

  if (!Number.isInteger(testCount) || testCount < 1) fail('EVIDENCE_INVALID', 'test count must be a positive integer');
  if (!Number.isInteger(documentCount) || documentCount < 1) fail('EVIDENCE_INVALID', 'document count must be a positive integer');
  if (!Number.isInteger(queryCount) || queryCount < 1) fail('EVIDENCE_INVALID', 'query count must be a positive integer');
  if (record?.authority?.human_taste !== 'pending') fail('EVIDENCE_INVALID', 'human taste must remain pending');
  if (record?.corpus?.nature !== 'fully synthetic, authored in this repository') {
    fail('EVIDENCE_INVALID', 'showcase accepts only the declared fully synthetic retrieval corpus');
  }

  return Object.freeze({
    testCount,
    documentCount,
    queryCount,
    semanticRecall: formatMetric(semanticRecall, 'semantic recall@5'),
    semanticNdcg: formatMetric(semanticNdcg, 'semantic nDCG@5'),
    recordId: record.record_id,
    fixtureSha256: record?.fixture?.sha256,
  });
}

export function renderTemplate(template, facts) {
  const replacements = new Map([
    [TOKENS.TEST_COUNT, String(facts.testCount)],
    [TOKENS.DOCUMENT_COUNT, String(facts.documentCount)],
    [TOKENS.QUERY_COUNT, String(facts.queryCount)],
    [TOKENS.SEMANTIC_RECALL, facts.semanticRecall],
    [TOKENS.SEMANTIC_NDCG, facts.semanticNdcg],
  ]);
  let rendered = template.replaceAll('../docs/', './');
  for (const [token, value] of replacements) {
    const occurrences = rendered.split(token).length - 1;
    if (occurrences !== 1) fail('TEMPLATE_INVALID', `${token} must appear exactly once; found ${occurrences}`);
    rendered = rendered.replace(token, value);
  }
  if (/%%[A-Z0-9_]+%%/u.test(rendered)) fail('TEMPLATE_INVALID', 'rendered showcase contains an unresolved token');
  return rendered;
}

export function assertLocalPageReferences(html, css) {
  const findings = [];
  for (const match of html.matchAll(/\b(?:href|src)=["']([^"']+)["']/giu)) {
    const reference = match[1].trim();
    if (reference.startsWith('#')) continue;
    if (EXTERNAL_REFERENCE.test(reference) || reference === '..' || reference.startsWith('../')) {
      findings.push(reference);
    }
  }
  for (const match of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/giu)) {
    const reference = match[1].trim();
    if (EXTERNAL_REFERENCE.test(reference) || reference === '..' || reference.startsWith('../')) {
      findings.push(reference);
    }
  }
  if (findings.length > 0) fail('REMOTE_REFERENCE', `showcase contains non-local references: ${findings.join(', ')}`);
  return true;
}

async function readUtf8(sourceDir, relative) {
  assertSafeRelative(relative);
  try {
    return await readFile(path.join(sourceDir, ...relative.split('/')), 'utf8');
  } catch (cause) {
    fail('SOURCE_MISSING', `could not read showcase source ${relative}`, { cause });
  }
}

async function readJson(absolute, label) {
  let source;
  try {
    source = await readFile(absolute, 'utf8');
  } catch (cause) {
    fail('EVIDENCE_MISSING', `could not read ${label}`, { cause });
  }
  try {
    return JSON.parse(source);
  } catch (cause) {
    fail('EVIDENCE_INVALID', `${label} is not valid JSON`, { cause });
  }
}

function mediaType(relative) {
  if (relative.endsWith('.html')) return 'text/html';
  if (relative.endsWith('.css')) return 'text/css';
  if (relative.endsWith('.js')) return 'text/javascript';
  if (relative.endsWith('.svg')) return 'image/svg+xml';
  if (relative.endsWith('.json')) return 'application/json';
  if (relative.endsWith('.txt')) return 'text/plain';
  return 'application/octet-stream';
}

function manifestFor(files, facts) {
  const described = Object.fromEntries(Object.entries(files)
    .sort(utf8Compare)
    .map(([relative, source]) => [relative, {
      mediaType: mediaType(relative),
      encoding: 'utf8',
      byteSize: Buffer.byteLength(source, 'utf8'),
      sha256: sha256(source),
    }]));

  return `${JSON.stringify({
    schemaVersion: 1,
    kind: 'kannon-public-showcase-build',
    authority: 'deterministic-build-evidence-only',
    synthetic: true,
    adoption: 'pending',
    humanTaste: 'pending',
    entrypoint: 'index.html',
    evidence: {
      exactPublicTestCount: facts.testCount,
      retrievalRecordId: facts.recordId,
      retrievalFixtureSha256: facts.fixtureSha256,
    },
    files: described,
  }, null, 2)}\n`;
}

export async function compileShowcase({
  sourceDir = DEFAULT_SOURCE_DIR,
  evidenceFile = DEFAULT_RETRIEVAL_EVIDENCE,
  testCount = EXPECTED_TEST_COUNT,
} = {}) {
  const sources = {};
  for (const relative of Object.keys(SHOWCASE_SOURCE_FILES)) {
    sources[relative] = await readUtf8(path.resolve(sourceDir), relative);
  }
  const record = await readJson(path.resolve(evidenceFile), 'retrieval evidence');
  const facts = factsFromEvidence(record, testCount);

  const files = {};
  for (const [sourceRelative, outputRelative] of Object.entries(SHOWCASE_SOURCE_FILES)) {
    files[outputRelative] = sourceRelative === 'index.template.html'
      ? renderTemplate(sources[sourceRelative], facts)
      : sources[sourceRelative];
  }
  const rankings = ['semantic', 'lexical', 'hybrid'].map(method =>
    ['recall_at_5', 'ndcg_at_5'].map(key => {
      const score = record.metrics[method]?.[key];
      if (!Number.isFinite(score) || score < 0 || score > 1) fail('EVIDENCE_INVALID', 'invalid comparison score');
      return score.toFixed(3);
    }));
  files['runtime.js'] = files['runtime.js'].replace('/* ranking scores */ []', JSON.stringify(rankings));
  for (const [source, output] of Object.entries(guideFiles)) {
    files[output] = await readUtf8(PROJECT_ROOT, source);
  }
  assertLocalPageReferences(files['index.html'], files['styles.css']);
  files['showcase.manifest.json'] = manifestFor(files, facts);
  return Object.freeze({ facts, files: Object.freeze(files) });
}

async function writeFiles(outDir, files) {
  for (const [relative, source] of Object.entries(files)) {
    assertSafeRelative(relative);
    const absolute = path.join(outDir, ...relative.split('/'));
    await mkdir(path.dirname(absolute), { recursive: true });
    await writeFile(absolute, source, 'utf8');
  }
}

async function checkFiles(outDir, files) {
  for (const [relative, expected] of Object.entries(files)) {
    let actual;
    try {
      actual = await readFile(path.join(outDir, ...relative.split('/')), 'utf8');
    } catch (cause) {
      fail('OUTPUT_MISSING', `${relative} is missing from the showcase output`, { cause });
    }
    if (actual !== expected) fail('OUTPUT_STALE', `${relative} differs from a fresh deterministic build`);
  }
}

export async function buildShowcase({ outDir, check = false, ...compileOptions } = {}) {
  if (typeof outDir !== 'string' || outDir.trim().length === 0) fail('OUTPUT_REQUIRED', 'an explicit output directory is required');
  const resolvedOut = path.resolve(outDir);
  const compiled = await compileShowcase(compileOptions);
  if (check) await checkFiles(resolvedOut, compiled.files);
  else await writeFiles(resolvedOut, compiled.files);
  return Object.freeze({
    mode: check ? 'checked' : 'written',
    outputDirectory: resolvedOut,
    fileCount: Object.keys(compiled.files).length,
    facts: compiled.facts,
  });
}

export function parseCli(argv) {
  let outDir = null;
  let check = false;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--check') check = true;
    else if (argument === '--out') outDir = argv[++index] ?? null;
    else if (argument.startsWith('--out=')) outDir = argument.slice('--out='.length);
    else fail('USAGE', `unknown option ${argument}; usage: --out <directory> [--check]`);
  }
  if (!outDir) fail('OUTPUT_REQUIRED', '--out <directory> is required; the showcase builder has no implicit publication target');
  return { outDir, check };
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCli) {
  try {
    const result = await buildShowcase(parseCli(process.argv.slice(2)));
    process.stdout.write(`[showcase-build] ${result.mode} ${result.fileCount} files; ${result.facts.testCount} bounded public tests\n`);
  } catch (error) {
    process.stderr.write(`${error?.stack ?? error}\n`);
    process.exitCode = 1;
  }
}
