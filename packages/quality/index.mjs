import {
  canonicalJson,
  deepFreeze,
  hashJson,
  isPlainObject,
  sameJson,
  sha256Bytes,
} from '../runtime/canonical.mjs';
import {
  FLAGSHIP_EXTRACTED_SOURCE_RECEIPT_SHA256,
  FLAGSHIP_RENDERER_ID,
  flagshipInputSha256,
  validateFlagshipInputs,
} from '../runtime/index.mjs';
import { validateDirectionTrace } from '../pipeline/trace.mjs';
import {
  FLAGSHIP_PUBLIC_MOTION_ID,
  FLAGSHIP_PUBLIC_MOTION_MAX_BYTES,
} from '../runtime/motion.mjs';

export const FLAGSHIP_QUALITY_GATE_ID = 'kannon-flagship-public-quality-v1';

const FILE_MEDIA_TYPES = Object.freeze({
  'favicon.svg': 'image/svg+xml',
  'index.html': 'text/html',
  'runtime.js': 'text/javascript',
  'styles.css': 'text/css',
});
const EXPECTED_BUNDLE_KEYS = Object.freeze([
  'schemaVersion', 'kind', 'rendererId', 'inputSha256', 'files', 'manifest',
]);
const EXPECTED_MANIFEST_KEYS = Object.freeze([
  'schemaVersion',
  'artifactKind',
  'entrypoint',
  'rendererId',
  'motionRuntimeId',
  'inputSha256',
  'bundleSha256',
  'files',
  'scenes',
  'authority',
  'capabilities',
  'quality',
  'directionTrace',
  'provenance',
]);
const FORBIDDEN_RUNTIME_PATTERNS = Object.freeze([
  ['network request API', /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource)\b/],
  ['beacon API', /\bsendBeacon\b/],
  ['persistent browser storage', /\b(?:localStorage|sessionStorage|indexedDB)\b/],
  ['cookie mutation', /document\.cookie/],
  ['dynamic code evaluation', /\b(?:eval|Function)\s*\(/],
  ['dynamic module loading', /\bimport\s*\(/],
  ['ambient timer or frame loop', /\b(?:setInterval|setTimeout|requestAnimationFrame)\s*\(/],
  ['content mutation API', /\b(?:innerHTML|outerHTML|insertAdjacentHTML|document\.write)\b/],
  ['broad inline style mutation', /\.style\b/],
  ['ambient authority source', /\b(?:Math\.random|Date\.now|performance\.now)\b/],
]);

export class FlagshipQualityError extends Error {
  constructor(report) {
    super(`${report.code}:\n- ${report.errors.join('\n- ')}`);
    this.name = 'FlagshipQualityError';
    this.code = report.code;
    this.errors = report.errors;
    this.report = report;
  }
}

function exactKeys(value, expected, label) {
  if (!isPlainObject(value)) return [`${label} must be a plain object`];
  const errors = [];
  const expectedSet = new Set(expected);
  for (const key of expected) if (!Object.hasOwn(value, key)) errors.push(`${label}.${key} is required`);
  for (const key of Object.keys(value)) if (!expectedSet.has(key)) errors.push(`${label}.${key} is unexpected`);
  return errors;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function orderedUnique(values) {
  return values.filter((value, index) => values.indexOf(value) === index);
}

function channel(value) {
  const normalized = value / 255;
  return normalized <= 0.04045
    ? normalized / 12.92
    : ((normalized + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const bytes = [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
  return (0.2126 * channel(bytes[0])) + (0.7152 * channel(bytes[1])) + (0.0722 * channel(bytes[2]));
}

export function contrastRatio(foreground, background) {
  const left = luminance(foreground);
  const right = luminance(background);
  return (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05);
}

function bundleShapeErrors(bundle) {
  const errors = exactKeys(bundle, EXPECTED_BUNDLE_KEYS, 'bundle');
  if (!isPlainObject(bundle)) return errors;
  if (bundle.schemaVersion !== 1) errors.push('bundle.schemaVersion must equal 1');
  if (bundle.kind !== 'flagship-static-bundle') errors.push('bundle.kind is unsupported');
  if (bundle.rendererId !== FLAGSHIP_RENDERER_ID) errors.push('bundle.rendererId is stale');
  if (!isPlainObject(bundle.files)) errors.push('bundle.files must be a plain object');
  else if (!sameJson(Object.keys(bundle.files).sort(), Object.keys(FILE_MEDIA_TYPES).sort())) {
    errors.push('bundle.files must contain exactly favicon.svg, index.html, runtime.js, and styles.css');
  }
  errors.push(...exactKeys(bundle.manifest, EXPECTED_MANIFEST_KEYS, 'bundle.manifest'));
  if (bundle.manifest?.schemaVersion !== 1
    || bundle.manifest?.artifactKind !== 'flagship-static-bundle-manifest') {
    errors.push('bundle.manifest identity is unsupported');
  }
  if (bundle.manifest?.entrypoint !== 'index.html') errors.push('bundle.manifest.entrypoint must equal index.html');
  if (bundle.manifest?.rendererId !== FLAGSHIP_RENDERER_ID) errors.push('bundle.manifest.rendererId is stale');
  if (bundle.manifest?.motionRuntimeId !== FLAGSHIP_PUBLIC_MOTION_ID) {
    errors.push('bundle.manifest.motionRuntimeId is stale');
  }
  return errors;
}

function byteBindingErrors(brief, contract, bundle) {
  const errors = [];
  let inputSha256 = '';
  try {
    inputSha256 = flagshipInputSha256({
      brief,
      contract,
      directionTrace: bundle?.manifest?.directionTrace ?? null,
    });
  }
  catch (error) { errors.push(`canonical input digest failed: ${error.message}`); }
  if (bundle?.inputSha256 !== inputSha256 || bundle?.manifest?.inputSha256 !== inputSha256) {
    errors.push('bundle input digest is stale');
  }
  const expectedRecords = {};
  for (const path of Object.keys(FILE_MEDIA_TYPES).sort()) {
    const content = bundle?.files?.[path];
    if (typeof content !== 'string') {
      errors.push(`bundle file ${path} must be a UTF-8 string`);
      continue;
    }
    expectedRecords[path] = {
      mediaType: FILE_MEDIA_TYPES[path],
      encoding: 'utf8',
      byteSize: Buffer.byteLength(content, 'utf8'),
      sha256: sha256Bytes(content),
    };
  }
  if (!sameJson(bundle?.manifest?.files, expectedRecords)) {
    errors.push('bundle manifest file records do not bind the exact returned bytes');
  }
  const expectedBundleSha256 = hashJson({
    rendererId: FLAGSHIP_RENDERER_ID,
    inputSha256,
    files: expectedRecords,
  });
  if (bundle?.manifest?.bundleSha256 !== expectedBundleSha256) {
    errors.push('bundle manifest self-binding digest is stale');
  }
  return errors;
}

function syntheticTruthErrors(brief, bundle) {
  const errors = [];
  const html = bundle?.files?.['index.html'] ?? '';
  if (!html.includes('data-fl-synthetic-fixture="true"')) {
    errors.push('rendered root does not declare the synthetic fixture boundary');
  }
  if (!html.includes('data-fl-synthetic-disclosure="true"')) {
    errors.push('rendered page omits the visible synthetic disclosure');
  }
  for (const [label, value] of [
    ['synthetic label', brief?.metadata?.label],
    ['fictional notice', brief?.metadata?.notice],
    ['fixture identity', brief?.identity?.name],
  ]) {
    if (typeof value !== 'string' || !html.includes(escapeHtml(value))) {
      errors.push(`rendered page omits the canonical ${label}`);
    }
  }
  const expectedFactIds = (brief?.chapters ?? []).flatMap((chapter) => chapter.facts.map((fact) => fact.id));
  const renderedFactIds = [...html.matchAll(/\bdata-fl-fact-id="([a-z0-9-]+)"/g)].map((match) => match[1]);
  if (!sameJson(renderedFactIds.sort(), [...expectedFactIds].sort())) {
    errors.push('rendered fact ledger does not exactly cover the canonical chapter facts');
  }
  const proofIds = [...html.matchAll(/\bdata-fl-proof-id="([a-z0-9-]+)"/g)].map((match) => match[1]);
  if (!sameJson(proofIds, (brief?.proof?.items ?? []).map((item) => item.id))) {
    errors.push('rendered proof ledger does not preserve canonical order and coverage');
  }
  return errors;
}

function directionTraceErrors(bundle) {
  const errors = [];
  const html = bundle?.files?.['index.html'] ?? '';
  const trace = bundle?.manifest?.directionTrace;
  if (trace === null) {
    if (/\bdata-fl-direction-(?:trace|trace-sha256|ids|summary)=/u.test(html)) {
      errors.push('rendered page claims a direction trace when the manifest has none');
    }
    return errors;
  }
  if (!isPlainObject(trace)) {
    errors.push('manifest directionTrace must be null or a verified trace object');
    return errors;
  }
  const verdict = validateDirectionTrace(trace);
  errors.push(...verdict.errors);
  const ids = Array.isArray(trace.directions)
    ? trace.directions.map((direction) => direction.documentId)
    : [];
  if (!html.includes('data-fl-direction-trace="bound"')) {
    errors.push('rendered page omits the bound direction-trace state');
  }
  if (!html.includes(`data-fl-direction-trace-sha256="${escapeHtml(trace.traceSha256)}"`)) {
    errors.push('rendered page direction-trace digest differs from the manifest');
  }
  if (!html.includes(`data-fl-direction-ids="${escapeHtml(ids.join(' '))}"`)) {
    errors.push('rendered page direction ids differ from the manifest');
  }
  const visible = `Retrieved and bound direction trace:</strong> ${ids.map(escapeHtml).join(' · ')}`;
  if (!html.includes('data-fl-direction-summary="true"') || !html.includes(visible)) {
    errors.push('rendered page omits the visible direction summary');
  }
  return errors;
}

function htmlCoreErrors(brief, contract, bundle) {
  const errors = [];
  const html = bundle?.files?.['index.html'] ?? '';
  if (!/^<!doctype html>\n<html\b/i.test(html)) errors.push('entrypoint lacks a server-visible HTML document root');
  if ((html.match(/<h1\b/g) ?? []).length !== 1) errors.push('entrypoint must contain exactly one h1');
  if (!/<details\b[^>]*\bopen\b[^>]*><summary>/i.test(html)) {
    errors.push('entrypoint must expose its proof through an open native details/summary control');
  }
  if (!/<a\b[^>]*data-fl-primary-action="true"[^>]*href=/i.test(html)) {
    errors.push('entrypoint lacks a native primary action');
  }
  if (!/<a\b[^>]*class="fl-skip"[^>]*href="#main-content"/i.test(html)) {
    errors.push('entrypoint lacks its native skip link');
  }
  if (/<(?:script|style)\b[^>]*>\s*[^<\s]/i.test(html)) {
    errors.push('entrypoint contains inline executable or style content');
  }
  if (/\son[a-z]+\s*=/i.test(html)) errors.push('entrypoint contains an inline event handler');
  const references = [...html.matchAll(/\b(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
  for (const reference of references) {
    if (!(reference.startsWith('#') || reference.startsWith(contract?.basePath ?? './'))
      || /^(?:[a-z][a-z0-9+.-]*:|\/\/|\/)/i.test(reference)
      || reference.includes('..') || reference.includes('\\')) {
      errors.push(`entrypoint contains a non-local reference: ${reference}`);
    }
  }
  const sceneIds = [...html.matchAll(/\bdata-fl-scene="([a-z0-9-]+)"/g)].map((match) => match[1]);
  const expectedSceneIds = [
    'ground',
    'machine-proof',
    ...(brief?.chapters ?? []).map((chapter) => chapter.id),
    'contact',
  ];
  if (!sameJson(sceneIds, expectedSceneIds)) errors.push('rendered scene order differs from the canonical brief');
  const sceneOrders = [...html.matchAll(/\bdata-fl-scene-order="([0-9]+)"/g)]
    .map((match) => Number.parseInt(match[1], 10));
  if (!sameJson(sceneOrders, expectedSceneIds.map((ignored, index) => index + 1))) {
    errors.push('rendered scene order attributes are not contiguous');
  }
  if (!sameJson(bundle?.manifest?.scenes?.map((scene) => scene.id), expectedSceneIds)) {
    errors.push('manifest scene order differs from live HTML');
  }
  if (sceneIds.length < contract?.grammar?.totalSceneMin || sceneIds.length > contract?.grammar?.totalSceneMax) {
    errors.push('rendered site falls outside the 6-8 scene contract');
  }
  return errors;
}

function responsiveCssErrors(brief, contract, bundle) {
  const errors = [];
  const css = bundle?.files?.['styles.css'] ?? '';
  if (!css.includes('@media (max-width: 767px)')) errors.push('stylesheet lacks the bounded mobile composition');
  if (!css.includes('@media (min-width: 768px) and (max-width: 1023px)')) {
    errors.push('stylesheet lacks the bounded intermediate composition');
  }
  if (!css.includes('@media (prefers-reduced-motion: reduce)')) {
    errors.push('stylesheet lacks a reduced-motion final-state rule');
  }
  if (!/\[data-fl-reveal\]\s*\{\s*opacity:\s*1;\s*transform:\s*none;/m.test(css)) {
    errors.push('stylesheet does not keep the no-JavaScript reveal baseline visible');
  }
  if (!css.includes('html[data-fl-motion-state="active"] [data-fl-reveal-state="pending"]')) {
    errors.push('pending reveal styles are not scoped behind successful JavaScript activation');
  }
  if (/\burl\s*\(/i.test(css) || /@import\b/i.test(css)) {
    errors.push('stylesheet introduces an external or implicit asset channel');
  }
  const actualColors = orderedUnique([...css.matchAll(/#[a-f0-9]{6}\b/gi)]
    .map((match) => match[0].toLowerCase())).sort();
  const expectedColors = orderedUnique(Object.values(brief?.palette ?? {})
    .map((value) => String(value).toLowerCase())).sort();
  if (!sameJson(actualColors, expectedColors)) {
    errors.push('stylesheet contains raw colors outside the canonical palette inputs');
  }
  if (!css.includes(`min-block-size: ${contract?.constraints?.interactiveTargetCssPxMin}px;`)) {
    errors.push('stylesheet does not encode the contracted minimum interactive target');
  }
  return errors;
}

function motionBoundaryErrors(contract, bundle) {
  const errors = [];
  const source = bundle?.files?.['runtime.js'] ?? '';
  const byteSize = Buffer.byteLength(source, 'utf8');
  if (byteSize > (contract?.motion?.runtimeBytesMax ?? FLAGSHIP_PUBLIC_MOTION_MAX_BYTES)) {
    errors.push('runtime exceeds the contracted byte ceiling');
  }
  for (const required of [
    'prefers-reduced-motion: reduce',
    'IntersectionObserver',
    'settle("reduced")',
    'settle("fallback")',
    'data-fl-reveal-state',
    'ambientLoop: false',
  ]) {
    if (!source.includes(required)) errors.push(`runtime omits required finite-motion invariant: ${required}`);
  }
  for (const [label, pattern] of FORBIDDEN_RUNTIME_PATTERNS) {
    if (pattern.test(source)) errors.push(`runtime contains forbidden ${label}`);
  }
  if (contract?.motion?.ambientLoop !== false || contract?.motion?.contentMutation !== false) {
    errors.push('motion contract weakens the no-loop or no-content-mutation boundary');
  }
  return errors;
}

function externalAuthorityErrors(bundle) {
  const errors = [];
  for (const [path, content] of Object.entries(bundle?.files ?? {})) {
    if (typeof content !== 'string') continue;
    if (/\bhttps?:\/\//i.test(content) || /\b(?:ftp|wss?):\/\//i.test(content)) {
      errors.push(`${path} contains a remote URL`);
    }
  }
  const authority = bundle?.manifest?.authority;
  const expected = {
    kind: 'data-only',
    filesystem: false,
    shell: false,
    browser: false,
    network: false,
    provider: false,
    approval: false,
    release: false,
  };
  if (!sameJson(authority, expected)) errors.push('manifest authority differs from the closed data-only boundary');
  if (bundle?.manifest?.capabilities?.externalNetwork !== false) {
    errors.push('manifest does not deny external network capability');
  }
  return errors;
}

function accessibilityFloorErrors(brief, contract, bundle) {
  const errors = [];
  const palette = brief?.palette;
  const minimum = contract?.constraints?.bodyTextContrastMin ?? 4.5;
  if (isPlainObject(palette)) {
    for (const [label, foreground, background] of [
      ['body ink on ground', palette.ink, palette.ground],
      ['muted body text on ground', palette.muted, palette.ground],
      ['body ink on paper', palette.ink, palette.paper],
      ['accent action text', palette.accentInk, palette.accent],
    ]) {
      const ratio = contrastRatio(foreground, background);
      if (ratio < minimum) errors.push(`${label} contrast ${ratio.toFixed(2)} is below ${minimum}`);
    }
  }
  const html = bundle?.files?.['index.html'] ?? '';
  for (const image of html.match(/<img\b[^>]*>/gi) ?? []) {
    if (!/\balt="[^"]+"/.test(image) || !/\bwidth="[0-9]+"/.test(image) || !/\bheight="[0-9]+"/.test(image)) {
      errors.push('rendered image lacks non-empty alt text or intrinsic dimensions');
    }
  }
  if (!/\brole="note"/.test(html)) errors.push('synthetic disclosure lacks its note landmark');
  if (!/\brole="img"[^>]*\baria-label="[^"]+"/.test(html)) {
    errors.push('material stage lacks a textual accessible name');
  }
  return errors;
}

function provenanceAndAuthorityErrors(contract, bundle) {
  const errors = [];
  if (!sameJson(bundle?.manifest?.provenance, contract?.provenance)) {
    errors.push('manifest provenance differs from the exact committed extraction receipt');
  }
  if (bundle?.manifest?.provenance?.sourceReceiptSha256 !== FLAGSHIP_EXTRACTED_SOURCE_RECEIPT_SHA256) {
    errors.push('manifest extraction receipt is stale');
  }
  if (bundle?.manifest?.quality?.machineFloor !== 'not-run') {
    errors.push('renderer manifest must not pre-claim a machine-floor result');
  }
  if (bundle?.manifest?.quality?.humanTaste !== 'pending'
    || bundle?.manifest?.quality?.visualApprovalClaimed !== false) {
    errors.push('renderer manifest overclaims visual or human approval');
  }
  if (contract?.constraints?.rejectOnly !== true
    || contract?.constraints?.humanTaste !== 'pending') {
    errors.push('quality contract must remain reject-only with human taste pending');
  }
  return errors;
}

export function evaluateFlagshipQuality({ brief, contract, bundle } = {}) {
  const checks = [];
  const run = (id, evaluate) => {
    let errors;
    try { errors = evaluate(); }
    catch (error) { errors = [`${id} check could not complete: ${error.message}`]; }
    const unique = [...new Set(errors)];
    checks.push({ id, ok: unique.length === 0, errors: unique });
  };

  run('input-contract', () => validateFlagshipInputs({ brief, contract }).errors);
  run('bundle-shape', () => bundleShapeErrors(bundle));
  run('byte-bindings', () => byteBindingErrors(brief, contract, bundle));
  run('synthetic-truth', () => syntheticTruthErrors(brief, bundle));
  run('direction-trace', () => directionTraceErrors(bundle));
  run('html-core', () => htmlCoreErrors(brief, contract, bundle));
  run('responsive-css', () => responsiveCssErrors(brief, contract, bundle));
  run('motion-boundary', () => motionBoundaryErrors(contract, bundle));
  run('external-authority', () => externalAuthorityErrors(bundle));
  run('accessibility-floor', () => accessibilityFloorErrors(brief, contract, bundle));
  run('provenance-and-authority', () => provenanceAndAuthorityErrors(contract, bundle));

  const errors = checks.flatMap((check) => check.errors.map((error) => `${check.id}: ${error}`));
  const ok = errors.length === 0;
  const bindings = ok ? {
    inputSha256: bundle.inputSha256,
    bundleSha256: bundle.manifest.bundleSha256,
    sourceReceiptSha256: bundle.manifest.provenance.sourceReceiptSha256,
  } : {};
  return deepFreeze({
    schemaVersion: 1,
    gateId: FLAGSHIP_QUALITY_GATE_ID,
    ok,
    code: ok
      ? 'FLAGSHIP_MACHINE_FLOOR_HUMAN_PENDING'
      : 'BLOCKED_FLAGSHIP_QUALITY_FAILED',
    authority: 'reject-only',
    humanTasteStatus: 'pending',
    approvalAuthority: false,
    releaseAuthority: false,
    checks,
    errors,
    bindings,
  });
}

export function assertFlagshipQuality(options = {}) {
  const report = evaluateFlagshipQuality(options);
  if (!report.ok) throw new FlagshipQualityError(report);
  return report;
}

export {
  canonicalJson,
  hashJson,
};
