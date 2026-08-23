#!/usr/bin/env node
import { createHash } from 'node:crypto';
import {
  existsSync, lstatSync, readFileSync, readdirSync, realpathSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const BOUNDARY_FILE = 'PUBLIC-BOUNDARY.json';
export const RECEIPT_FILE = 'RELEASE-RECEIPT.json';
export const DIGEST_ALGORITHM = 'sha256';
export const DIGEST_ORDER = 'ascending UTF-8 path bytes';
export const DIGEST_RECORD = 'utf8(path) + NUL + ascii(mode) + NUL + lowercase sha256(file bytes) + LF';
const AUTHORIZED_PUBLICATION_TARGET = 'Zaidm6574/kannon-flagship-lab';

const assemble = (...parts) => parts.join('');
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const utf8Compare = (a, b) => Buffer.compare(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
const uniqueSorted = (values) => [...new Set(values)].sort(utf8Compare);

const personalEmailPattern = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/iu;
const absolutePathPatterns = [
  new RegExp('(?:^|[\\s"\'`=(])/(?!/)(?:[A-Za-z0-9._~-]+/)+[A-Za-z0-9._~!$&\'()+,;=:@%-]*[A-Za-z0-9._~-]', 'mu'),
  /(?:^|[\s"'`=(])[A-Z]:[\\/][^\s"'`<>]+/imu,
  /\bfile:\/{3}(?:[A-Za-z0-9._~-]+\/)+[A-Za-z0-9._~!$&'()+,;=:@%-]*[A-Za-z0-9._~-]/imu,
];
const secretPatterns = [
  new RegExp(escapeRegExp(assemble('-----BEGIN ', 'PRIVATE', ' KEY-----')), 'u'),
  new RegExp(`\\b${assemble('A', 'K', 'I', 'A')}[0-9A-Z]{16}\\b`, 'u'),
  new RegExp(`\\b${assemble('g', 'h')}[pousr]_[A-Za-z0-9]{20,}\\b`, 'u'),
  new RegExp(`\\b${assemble('s', 'k', '_')}(?:live|test|proj)_[A-Za-z0-9_-]{20,}\\b`, 'u'),
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/u,
  new RegExp(`\\b(?:${assemble('api', '[_-]?', 'key')}|${assemble('client', '[_-]?', 'secret')}|password)\\b\\s*[:=]\\s*["']?[A-Za-z0-9_./+=-]{20,}`, 'iu'),
];
const overclaimPatterns = [
  ['launch-readiness', new RegExp(`\\b${assemble('production', '[- ](?:ready|proven|grade|approved)')}\\b`, 'iu')],
  ['launch-history', new RegExp(`\\b(?:${assemble('deployed to ', 'production')}|${assemble('shipped to ', 'production')})\\b`, 'iu')],
  ['retrieval-overclaim', new RegExp(`\\b(?:${assemble('R', 'AG')}[- ](?:powered|ready|proven|platform)|retrieval[- ]augmented generation (?:platform|system))\\b`, 'iu')],
  ['usage-overclaim', new RegExp(`\\b(?:adopted by|used by|trusted by)\\s+(?:more than\\s+)?\\d[\\d,]*\\b`, 'iu')],
  ['prize-overclaim', new RegExp(`\\b(?:${assemble('award', '[- ]winning')}|${assemble('award', '[- ]worthy')}|${assemble('award', '[- ]ready')})\\b`, 'iu')],
  ['outcome-guarantee', /\bguaranteed?\s+(?:conversion|revenue|result|outcome)s?\b/iu],
];
const remoteUrlPattern = /https?:\/\/[^\s<>"'`)\]}]+/giu;
const nonFetchProtocolIdentifiers = new Set([
  assemble('http', '://', 'www.w3.org', '/', '2000', '/', 'svg'),
]);
const loopbackUrlPattern = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?(?:\/[^\s]*)?$/iu;

function toPosix(value) {
  return value.split(path.sep).join('/');
}

function isContained(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

function safeManifestPath(value) {
  return typeof value === 'string'
    && value.length > 0
    && value === value.normalize('NFC')
    && !path.posix.isAbsolute(value)
    && !value.includes('\\')
    && !value.split('/').some((part) => !part || part === '.' || part === '..');
}

function walkTree(root, relative = '', result = { directories: [], files: [], links: [], special: [] }) {
  const current = path.join(root, relative);
  const entries = readdirSync(current, { withFileTypes: true })
    .sort((a, b) => utf8Compare(a.name, b.name));
  for (const entry of entries) {
    if (relative === '' && entry.name === '.git' && entry.isDirectory()) continue;
    const childRelative = relative ? `${toPosix(relative)}/${entry.name}` : entry.name;
    const child = path.join(root, ...childRelative.split('/'));
    const info = lstatSync(child);
    if (info.isSymbolicLink()) {
      result.links.push(childRelative);
    } else if (info.isDirectory()) {
      result.directories.push(childRelative);
      walkTree(root, childRelative, result);
    } else if (info.isFile()) {
      result.files.push(childRelative);
    } else {
      result.special.push(childRelative);
    }
  }
  return result;
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function recordedFileDigestMatches(absolute, recorded) {
  if (!/^[0-9a-f]{64}$/u.test(recorded ?? '')) return false;
  try {
    return lstatSync(absolute).isFile() && sha256(readFileSync(absolute)) === recorded;
  } catch {
    return false;
  }
}

function canonicalMode(absolute) {
  return (lstatSync(absolute).mode & 0o111) === 0 ? '100644' : '100755';
}

export function canonicalPayloadDigest(root, { exclude = [RECEIPT_FILE] } = {}) {
  const absoluteRoot = path.resolve(root);
  const excluded = new Set(exclude);
  const tree = walkTree(absoluteRoot);
  if (tree.links.length || tree.special.length) {
    throw new Error('canonical payloads may contain regular files and directories only');
  }
  const records = [];
  const files = tree.files.filter((relative) => !excluded.has(relative)).sort(utf8Compare);
  for (const relative of files) {
    const absolute = path.join(absoluteRoot, ...relative.split('/'));
    const record = Buffer.concat([
      Buffer.from(relative, 'utf8'), Buffer.from([0]),
      Buffer.from(canonicalMode(absolute), 'ascii'), Buffer.from([0]),
      Buffer.from(sha256(readFileSync(absolute)), 'ascii'), Buffer.from('\n', 'ascii'),
    ]);
    records.push(record);
  }
  return {
    algorithm: DIGEST_ALGORITHM,
    ordering: DIGEST_ORDER,
    record_format: DIGEST_RECORD,
    excludes: [...exclude],
    file_count: files.length,
    sha256: sha256(Buffer.concat(records)),
  };
}

function readText(absolute, relative, issues) {
  const bytes = readFileSync(absolute);
  if (bytes.includes(0)) {
    issues.push(`${relative}: binary or NUL-bearing content is not allowed`);
    return null;
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    issues.push(`${relative}: content is not valid UTF-8 text`);
    return null;
  }
}

function scanString(label, text, allowedUrls, issues) {
  if (personalEmailPattern.test(text)) issues.push(`${label}: personal email address`);
  for (const pattern of absolutePathPatterns) {
    if (pattern.test(text)) issues.push(`${label}: absolute filesystem path`);
  }
  for (const pattern of secretPatterns) {
    if (pattern.test(text)) issues.push(`${label}: secret-shaped value`);
  }
  for (const [id, pattern] of overclaimPatterns) {
    if (pattern.test(text)) issues.push(`${label}: unsupported claim ${id}`);
  }
  remoteUrlPattern.lastIndex = 0;
  for (const match of text.matchAll(remoteUrlPattern)) {
    if (!allowedUrls.has(match[0])
        && !nonFetchProtocolIdentifiers.has(match[0])
        && !loopbackUrlPattern.test(match[0])) {
      issues.push(`${label}: undocumented remote URL ${match[0]}`);
    }
  }
}

function scanJsonValue(value, label, allowedUrls, issues) {
  if (typeof value === 'string') {
    scanString(label, value, allowedUrls, issues);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => scanJsonValue(item, `${label}[${index}]`, allowedUrls, issues));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      scanString(`${label}{key:${key}}`, key, allowedUrls, issues);
      scanJsonValue(child, `${label}.${key}`, allowedUrls, issues);
    }
  }
}

function checkJsonLocalPaths(value, label, root, issues, keyName = null) {
  if (typeof value === 'string') {
    const escapesUpward = /^\.\.\//u.test(value);
    const declaredRepositoryPath = /^\.\//u.test(value) && /(?:^|_)(?:path|file)$/iu.test(keyName ?? '');
    if (!escapesUpward && !declaredRepositoryPath) return;
    const withoutSuffix = value.split(/[?#]/u, 1)[0];
    const resolved = path.resolve(root, withoutSuffix);
    if (!isContained(root, resolved)) issues.push(`${label}: local path escapes the repository (${value})`);
    else if (!existsSync(resolved)) issues.push(`${label}: local path is missing (${value})`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => checkJsonLocalPaths(item, `${label}[${index}]`, root, issues, keyName));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) checkJsonLocalPaths(child, `${label}.${key}`, root, issues, key);
  }
}

function parseMachineReadable(relative, text, root, allowedUrls, issues) {
  if (relative.endsWith('.json')) {
    try {
      const value = JSON.parse(text);
      scanJsonValue(value, `${relative}#$`, allowedUrls, issues);
      checkJsonLocalPaths(value, `${relative}#$`, root, issues);
      return value;
    } catch (error) {
      issues.push(`${relative}: invalid JSON (${error.message})`);
      return null;
    }
  }
  if (relative.endsWith('.jsonl')) {
    const values = [];
    const lines = text.split(/\r?\n/u);
    for (let index = 0; index < lines.length; index += 1) {
      if (!lines[index].trim()) continue;
      try {
        const value = JSON.parse(lines[index]);
        values.push(value);
        scanJsonValue(value, `${relative}#line-${index + 1}`, allowedUrls, issues);
        checkJsonLocalPaths(value, `${relative}#line-${index + 1}`, root, issues);
      } catch (error) {
        issues.push(`${relative}:${index + 1}: invalid JSONL row (${error.message})`);
      }
    }
    return values;
  }
  return null;
}

function localTargetIssue(root, fromRelative, rawReference) {
  const reference = rawReference.trim();
  if (!reference || reference.startsWith('#')) return null;
  if (/^(?:data|mailto|tel|javascript):/iu.test(reference)) {
    return `unsupported link scheme (${reference.split(':', 1)[0]})`;
  }
  if (/^https?:\/\//iu.test(reference)) return null;
  if (reference.startsWith('//')) return `scheme-relative URL is not allowed (${reference})`;
  if (reference.startsWith('/')) return `root-relative reference is not subpath-safe (${reference})`;
  const withoutSuffix = reference.split(/[?#]/u, 1)[0];
  if (!withoutSuffix) return null;
  let decoded;
  try { decoded = decodeURIComponent(withoutSuffix); } catch { return `invalid URL encoding (${reference})`; }
  const from = path.join(root, ...fromRelative.split('/'));
  const target = path.resolve(path.dirname(from), decoded);
  if (!isContained(root, target)) return `local reference escapes the repository (${reference})`;
  if (!existsSync(target)) return `local reference is missing (${reference})`;
  return null;
}

function checkDocumentLinks(relative, text, root, issues) {
  const references = [];
  if (relative.endsWith('.html')) {
    for (const match of text.matchAll(/(?:^|[\s<])(?:href|src|action)\s*=\s*(["'])(.*?)\1/gimu)) references.push(match[2]);
  }
  if (relative.endsWith('.css')) {
    for (const match of text.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/giu)) references.push(match[2]);
  }
  if (relative.endsWith('.md')) {
    for (const match of text.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/gu)) references.push(match[1]);
  }
  for (const reference of references) {
    const issue = localTargetIssue(root, relative, reference);
    if (issue) issues.push(`${relative}: ${issue}`);
  }
}

function resolveModuleTarget(root, fromRelative, specifier) {
  const from = path.join(root, ...fromRelative.split('/'));
  const base = path.resolve(path.dirname(from), specifier);
  const candidates = [base, `${base}.mjs`, `${base}.js`, `${base}.json`, path.join(base, 'index.mjs')];
  return { base, candidates };
}

function checkModuleImports(relative, text, root, issues) {
  const patterns = [
    /\bimport\s*\(\s*(["'])([^"']+)\1\s*\)/gu,
    /\bimport\s+(["'])([^"']+)\1/gu,
    /\b(?:import|export)\s+[\s\S]*?\s+from\s+(["'])([^"']+)\1/gu,
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      const specifier = match[2];
      if (specifier.startsWith('node:')) continue;
      if (!specifier.startsWith('.')) {
        issues.push(`${relative}: non-local module import (${specifier})`);
        continue;
      }
      const { base, candidates } = resolveModuleTarget(root, relative, specifier);
      if (!isContained(root, base)) issues.push(`${relative}: module import escapes the repository (${specifier})`);
      else if (!candidates.some((candidate) => existsSync(candidate))) issues.push(`${relative}: module import is missing (${specifier})`);
    }
  }
}

function checkBoundaryShape(boundary, issues) {
  if (!boundary || typeof boundary !== 'object' || Array.isArray(boundary)) return;
  if (boundary.schema_version !== 1) issues.push(`${BOUNDARY_FILE}: schema_version must equal 1`);
  if (boundary.repository !== 'kannon-flagship-lab') issues.push(`${BOUNDARY_FILE}: unexpected repository name`);
  for (const key of ['files', 'generated_files', 'required_root_files', 'executable_files', 'documented_source_links']) {
    if (!Array.isArray(boundary[key]) || boundary[key].some((value) => typeof value !== 'string')) {
      issues.push(`${BOUNDARY_FILE}: ${key} must be an array of strings`);
    } else if (new Set(boundary[key]).size !== boundary[key].length) {
      issues.push(`${BOUNDARY_FILE}: ${key} contains duplicates`);
    }
  }
  if (Array.isArray(boundary.files)) {
    for (const value of boundary.files) if (!safeManifestPath(value)) issues.push(`${BOUNDARY_FILE}: unsafe documented path (${value})`);
    if (JSON.stringify(boundary.files) !== JSON.stringify([...boundary.files].sort(utf8Compare))) {
      issues.push(`${BOUNDARY_FILE}: files must use ascending UTF-8 path order`);
    }
    if (!boundary.files.includes(BOUNDARY_FILE)) issues.push(`${BOUNDARY_FILE}: manifest must document itself`);
  }
  if (Array.isArray(boundary.generated_files)) {
    for (const value of boundary.generated_files) if (!safeManifestPath(value)) issues.push(`${BOUNDARY_FILE}: unsafe generated path (${value})`);
    if (JSON.stringify(boundary.generated_files) !== JSON.stringify([RECEIPT_FILE])) {
      issues.push(`${BOUNDARY_FILE}: generated_files must contain only ${RECEIPT_FILE}`);
    }
  }
  if (boundary.boundary?.source_policy !== 'explicit-file-allowlist'
      || boundary.boundary?.unknown_entries !== 'reject'
      || boundary.boundary?.symbolic_links !== 'reject'
      || boundary.boundary?.nested_repositories !== 'reject'
      || boundary.boundary?.automated_authority !== 'reject-only'
      || boundary.boundary?.publication_authority !== 'external-human-only'
      || boundary.boundary?.human_taste !== 'pending') {
    issues.push(`${BOUNDARY_FILE}: fail-closed boundary declarations changed`);
  }
}

function allowedDirectories(files) {
  const directories = new Set();
  for (const file of files) {
    const parts = file.split('/');
    for (let index = 1; index < parts.length; index += 1) directories.add(parts.slice(0, index).join('/'));
  }
  return directories;
}

function checkReceipt(receipt, digest, root, issues, {
  expectedSourceSha = null,
  requireCleanReceipt = false,
  requirePublicationAuthorization = false,
  expectedPublicationTarget = null,
} = {}) {
  if (!receipt || typeof receipt !== 'object' || Array.isArray(receipt)) {
    issues.push(`${RECEIPT_FILE}: receipt must be a JSON object`);
    return;
  }
  if (receipt.schema_version !== 2 || receipt.receipt_id !== 'kannon-flagship-lab-release-v2') {
    issues.push(`${RECEIPT_FILE}: unsupported receipt schema`);
  }
  if (receipt.repository !== 'kannon-flagship-lab') issues.push(`${RECEIPT_FILE}: repository mismatch`);
  if (!/^[0-9a-f]{40}$/u.test(receipt.source?.commit ?? '')) issues.push(`${RECEIPT_FILE}: source.commit must be a full Git revision`);
  if (expectedSourceSha !== null && receipt.source?.commit !== expectedSourceSha) {
    issues.push(`${RECEIPT_FILE}: source.commit does not match the expected revision`);
  }
  if (typeof receipt.source?.clean !== 'boolean') issues.push(`${RECEIPT_FILE}: source.clean must be boolean`);
  if (requireCleanReceipt && receipt.source?.clean !== true) issues.push(`${RECEIPT_FILE}: a clean source receipt is required`);
  const expectedSourceStatus = receipt.source?.clean ? 'clean' : 'dirty';
  if (receipt.source?.worktree_status !== expectedSourceStatus) issues.push(`${RECEIPT_FILE}: source status mismatch`);
  const expectedStatus = receipt.source?.clean
    ? 'SOURCE_CLEAN_AUTOMATED_BOUNDARY_PASS'
    : 'NONRELEASABLE_SOURCE_DIRTY_AUTOMATED_BOUNDARY_PASS';
  if (receipt.status !== expectedStatus) issues.push(`${RECEIPT_FILE}: status does not match source cleanliness`);
  if (receipt.generator?.name !== 'flagship-public-cut'
      || receipt.generator?.version !== 2
      || receipt.generator?.authority !== 'record-only') {
    issues.push(`${RECEIPT_FILE}: generator identity mismatch`);
  }
  if (Object.hasOwn(receipt.generator ?? {}, 'source_sha256')) {
    issues.push(`${RECEIPT_FILE}: generator source digest is not independently verifiable from this repository`);
  }
  const copiedVerifier = path.join(root, 'scripts', 'verify-public.mjs');
  const copiedBoundary = path.join(root, BOUNDARY_FILE);
  if (!recordedFileDigestMatches(copiedVerifier, receipt.generator?.standalone_verifier_sha256)) {
    issues.push(`${RECEIPT_FILE}: copied verifier digest mismatch`);
  }
  if (!recordedFileDigestMatches(copiedBoundary, receipt.generator?.boundary_sha256)) {
    issues.push(`${RECEIPT_FILE}: public boundary digest mismatch`);
  }
  if (receipt.payload?.algorithm !== digest.algorithm
      || receipt.payload?.ordering !== digest.ordering
      || receipt.payload?.record_format !== digest.record_format
      || JSON.stringify(receipt.payload?.excludes) !== JSON.stringify(digest.excludes)
      || receipt.payload?.file_count !== digest.file_count
      || receipt.payload?.sha256 !== digest.sha256) {
    issues.push(`${RECEIPT_FILE}: canonical payload digest mismatch`);
  }
  const publicationVerification = receipt.publication?.authorized
    ? ` --require-publication-authorization --expect-publication-target ${receipt.publication?.scope?.target ?? ''}`
    : '';
  const strictCommand = `node scripts/verify-public.mjs --root . --expect-source-sha ${receipt.source?.commit ?? ''} --require-clean-receipt${publicationVerification}`;
  const expectedVerificationStatus = receipt.source?.clean ? 'pass' : 'blocked-source-dirty';
  if (receipt.verification?.command !== strictCommand
      || receipt.verification?.expected_source_sha !== receipt.source?.commit
      || receipt.verification?.require_clean_receipt !== true
      || receipt.verification?.require_publication_authorization !== (receipt.publication?.authorized === true)
      || receipt.verification?.expected_publication_target !== (receipt.publication?.authorized ? receipt.publication?.scope?.target : null)
      || receipt.verification?.status !== expectedVerificationStatus) {
    issues.push(`${RECEIPT_FILE}: standalone verification declaration mismatch`);
  }
  const publication = receipt.publication;
  if (publication?.authorized === false) {
    if (publication.authority !== 'not-recorded' || publication.scope !== null) {
      issues.push(`${RECEIPT_FILE}: unauthorized publication must not name authority or scope`);
    }
  } else if (publication?.authorized === true) {
    const scope = publication.scope;
    if (publication.authority !== 'external-human'
        || receipt.source?.clean !== true
        || scope?.source_commit !== receipt.source?.commit
        || scope?.payload_sha256 !== digest.sha256
        || scope?.provider !== 'github'
        || scope?.target !== AUTHORIZED_PUBLICATION_TARGET
        || scope?.visibility !== 'public'
        || scope?.pages?.branch !== 'main'
        || scope?.pages?.directory !== 'docs') {
      issues.push(`${RECEIPT_FILE}: publication authorization scope does not bind the reviewed GitHub source and Pages artifact`);
    }
  } else {
    issues.push(`${RECEIPT_FILE}: publication.authorized must be boolean`);
  }
  if (receipt.human_review?.taste !== 'pending') issues.push(`${RECEIPT_FILE}: publication cannot promote human taste authority`);
  if (requirePublicationAuthorization && publication?.authorized !== true) {
    issues.push(`${RECEIPT_FILE}: explicit publication authorization is required`);
  }
  if (expectedPublicationTarget !== null && publication?.scope?.target !== expectedPublicationTarget) {
    issues.push(`${RECEIPT_FILE}: publication target does not match the expected destination`);
  }
}

export function verifyPublicTree(root, {
  requireReceipt = true,
  expectedSourceSha = null,
  requireCleanReceipt = false,
  requirePublicationAuthorization = false,
  expectedPublicationTarget = null,
} = {}) {
  const absoluteRoot = path.resolve(root);
  const issues = [];
  if (!existsSync(absoluteRoot)) return { ok: false, root: absoluteRoot, files: 0, payload_sha256: null, issues: ['root: directory does not exist'] };
  let realRoot;
  try {
    realRoot = realpathSync(absoluteRoot);
  } catch (error) {
    return { ok: false, root: absoluteRoot, files: 0, payload_sha256: null, issues: [`root: ${error.message}`] };
  }
  if (!lstatSync(realRoot).isDirectory()) return { ok: false, root: realRoot, files: 0, payload_sha256: null, issues: ['root: expected a directory'] };

  const tree = walkTree(realRoot);
  for (const relative of tree.links) issues.push(`${relative}: symbolic links are not allowed`);
  for (const relative of tree.special) issues.push(`${relative}: special filesystem entries are not allowed`);
  for (const relative of [...tree.files, ...tree.directories, ...tree.links, ...tree.special]) {
    const parts = relative.split('/');
    if (parts.includes('.git') || relative === '.gitmodules') issues.push(`${relative}: nested repositories and submodules are not allowed`);
  }

  let boundary = null;
  const boundaryPath = path.join(realRoot, BOUNDARY_FILE);
  if (!existsSync(boundaryPath) || !lstatSync(boundaryPath).isFile()) {
    issues.push(`${BOUNDARY_FILE}: required manifest is missing`);
  } else {
    try { boundary = JSON.parse(readFileSync(boundaryPath, 'utf8')); }
    catch (error) { issues.push(`${BOUNDARY_FILE}: invalid JSON (${error.message})`); }
  }
  checkBoundaryShape(boundary, issues);

  const documented = Array.isArray(boundary?.files) ? boundary.files : [];
  const generated = Array.isArray(boundary?.generated_files) ? boundary.generated_files : [];
  const expectedFiles = new Set([...documented, ...(requireReceipt ? generated : [])]);
  for (const relative of tree.files) if (!expectedFiles.has(relative)) issues.push(`${relative}: undocumented file`);
  for (const relative of expectedFiles) if (!tree.files.includes(relative)) issues.push(`${relative}: documented file is missing`);
  const expectedDirectories = allowedDirectories([...expectedFiles]);
  for (const relative of tree.directories) if (!expectedDirectories.has(relative)) issues.push(`${relative}: undocumented directory`);

  for (const required of boundary?.required_root_files ?? []) {
    if (!['LICENSE', 'NOTICE', 'README.md'].includes(required) || !tree.files.includes(required)) {
      issues.push(`${required}: required root document is missing or invalid`);
    }
  }
  for (const required of ['LICENSE', 'NOTICE', 'README.md']) {
    if (!tree.files.includes(required)) issues.push(`${required}: required root document is missing`);
  }

  const executable = new Set(boundary?.executable_files ?? []);
  for (const relative of tree.files) {
    const actualMode = canonicalMode(path.join(realRoot, ...relative.split('/')));
    const expectedMode = executable.has(relative) ? '100755' : '100644';
    if (actualMode !== expectedMode) issues.push(`${relative}: mode ${actualMode} does not match ${expectedMode}`);
  }

  const allowedUrls = new Set(boundary?.documented_source_links ?? []);
  for (const url of allowedUrls) {
    if (!/^https:\/\/[^\s]+$/u.test(url)) issues.push(`${BOUNDARY_FILE}: source link must be an exact HTTPS URL (${url})`);
  }

  const parsed = new Map();
  for (const relative of tree.files) {
    const absolute = path.join(realRoot, ...relative.split('/'));
    const text = readText(absolute, relative, issues);
    if (text === null) continue;
    scanString(relative, text, allowedUrls, issues);
    scanString(`${relative}{entry-name}`, relative, allowedUrls, issues);
    const machine = parseMachineReadable(relative, text, realRoot, allowedUrls, issues);
    if (machine !== null) parsed.set(relative, machine);
    checkDocumentLinks(relative, text, realRoot, issues);
    if (/\.(?:mjs|cjs|js)$/u.test(relative)) checkModuleImports(relative, text, realRoot, issues);
  }

  let digest = null;
  if (!tree.links.length && !tree.special.length) {
    try { digest = canonicalPayloadDigest(realRoot); }
    catch (error) { issues.push(`payload: ${error.message}`); }
  }
  if (expectedSourceSha !== null && !/^[0-9a-f]{40}$/u.test(expectedSourceSha)) {
    issues.push('options: expected source revision must be a full lowercase Git SHA');
  }
  if (expectedPublicationTarget !== null && expectedPublicationTarget !== AUTHORIZED_PUBLICATION_TARGET) {
    issues.push('options: expected publication target is not the reviewed destination');
  }
  if (requireReceipt) checkReceipt(parsed.get(RECEIPT_FILE), digest ?? {}, realRoot, issues, {
    expectedSourceSha,
    requireCleanReceipt,
    requirePublicationAuthorization,
    expectedPublicationTarget,
  });

  return {
    ok: issues.length === 0,
    root: realRoot,
    files: tree.files.length,
    payload_sha256: digest?.sha256 ?? null,
    issues: uniqueSorted(issues),
  };
}

function parseArgs(argv) {
  const options = {
    root: '.',
    json: false,
    expectedSourceSha: null,
    requireCleanReceipt: false,
    requirePublicationAuthorization: false,
    expectedPublicationTarget: null,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--root') options.root = argv[++index];
    else if (arg.startsWith('--root=')) options.root = arg.slice('--root='.length);
    else if (arg === '--expect-source-sha') options.expectedSourceSha = argv[++index];
    else if (arg.startsWith('--expect-source-sha=')) options.expectedSourceSha = arg.slice('--expect-source-sha='.length);
    else if (arg === '--require-clean-receipt') options.requireCleanReceipt = true;
    else if (arg === '--require-publication-authorization') options.requirePublicationAuthorization = true;
    else if (arg === '--expect-publication-target') options.expectedPublicationTarget = argv[++index];
    else if (arg.startsWith('--expect-publication-target=')) options.expectedPublicationTarget = arg.slice('--expect-publication-target='.length);
    else if (arg === '--json') options.json = true;
    else throw new Error(`unknown argument: ${arg}`);
  }
  if (!options.root) throw new Error('--root requires a directory');
  return options;
}

function isMain() {
  if (!process.argv[1]) return false;
  return import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
}

if (isMain()) {
  try {
    const options = parseArgs(process.argv.slice(2));
    const report = verifyPublicTree(options.root, {
      expectedSourceSha: options.expectedSourceSha,
      requireCleanReceipt: options.requireCleanReceipt,
      requirePublicationAuthorization: options.requirePublicationAuthorization,
      expectedPublicationTarget: options.expectedPublicationTarget,
    });
    if (options.json || !report.ok) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    else process.stdout.write(`flagship public boundary: pass (${report.files} files, ${report.payload_sha256})\n`);
    if (!report.ok) process.exitCode = 1;
  } catch (error) {
    process.stderr.write(`flagship public boundary: ${error.message}\n`);
    process.exitCode = 2;
  }
}
