import { illustration, controls, mark, feature } from './illustrations.mjs';
import {
  canonicalJson,
  deepFreeze,
  hashJson,
  isPlainObject,
  sameJson,
  sha256Bytes,
} from './canonical.mjs';
import {
  buildFlagshipMotionRuntime,
  FLAGSHIP_PUBLIC_MOTION_ID,
  FLAGSHIP_PUBLIC_MOTION_MAX_BYTES,
} from './motion.mjs';
import { buildFlagshipStylesheet } from './styles.mjs';
import { validateDirectionTrace } from '../pipeline/trace.mjs';

export const FLAGSHIP_RENDERER_ID = 'kannon-flagship-public-runtime-v1';
export const FLAGSHIP_CONTRACT_ID = 'kannon-flagship-public-contract-v1';
export const FLAGSHIP_EXTRACTED_SOURCE_COMMIT = 'bd471436694792102fa86b038bcfa8392248614b';
export const FLAGSHIP_EXTRACTED_SOURCE_MODULES = deepFreeze([
  {
    id: 'flagship-prototype-renderer',
    sha256: '83db7e36040eb82bc077f375c3d2039a14d309e9099c98323ad770e6d8c85aae',
  },
  {
    id: 'flagship-full-site-renderer',
    sha256: '36629db3a0a22282ddcece5fc8546f961b2080385cdbaa0188e9f23e7700430a',
  },
  {
    id: 'flagship-motion-runtime',
    sha256: '293d9ad510e8f3fb0c536c9048c0bc8e7955613ea718925de384944e071a4aed',
  },
  {
    id: 'flagship-full-quality-gate',
    sha256: '5e2ca30a14f8071a89bf7eecdfb53bd892c086cd7f17d89633970aa983cf695f',
  },
]);
export const FLAGSHIP_EXTRACTED_SOURCE_RECEIPT_SHA256 = hashJson({
  sourceCommit: FLAGSHIP_EXTRACTED_SOURCE_COMMIT,
  sourceModules: FLAGSHIP_EXTRACTED_SOURCE_MODULES,
});

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SHA256_PATTERN = /^[a-f0-9]{64}$/;
const COMMIT_PATTERN = /^[a-f0-9]{40}$/;
const HEX_COLOR_PATTERN = /^#[a-f0-9]{6}$/i;
const LOCAL_HREF_PATTERN = /^(?:#[a-z][a-z0-9-]*|(?:\.\/)?[a-z0-9][a-z0-9/_-]*(?:\.html)?(?:#[a-z][a-z0-9-]*)?)$/;
const EXTERNAL_SCHEME_PATTERN = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;
const FORBIDDEN_DEMO_TOKEN_PATTERN = /(?:^|[^a-z0-9])(?:dummy|placeholder)(?:$|[^a-z0-9])/i;
const CHAPTER_PATTERNS = Object.freeze(['folio', 'split', 'index', 'panorama']);
const CONTINUITY_STATES = Object.freeze(['A', 'B', 'C']);
const FILE_MEDIA_TYPES = Object.freeze({
  'favicon.svg': 'image/svg+xml',
  'index.html': 'text/html',
  'runtime.js': 'text/javascript',
  'styles.css': 'text/css',
});

function buildFavicon(brief) {
  return `<svg viewBox="0 0 64 64" role="img" aria-label="${escapeHtml(brief.identity.name)} mark">
  <rect width="64" height="64" rx="8" fill="${brief.palette.ink}"/>
  <path d="M14 42V22h9l9 12 9-12h9v20h-7V31L32 45 21 31v11z" fill="${brief.palette.ground}"/>
  <path d="M12 12h16" stroke="${brief.palette.accent}" stroke-width="4"/>
</svg>
`;
}

export class FlagshipRenderError extends Error {
  constructor(errors) {
    const unique = [...new Set(errors)];
    super(`BLOCKED_FLAGSHIP_PUBLIC_RENDER:\n- ${unique.join('\n- ')}`);
    this.name = 'FlagshipRenderError';
    this.code = 'BLOCKED_FLAGSHIP_PUBLIC_RENDER';
    this.errors = Object.freeze(unique);
  }
}

function exactKeys(value, expected, label, errors) {
  if (!isPlainObject(value)) {
    errors.push(`${label} must be a plain object`);
    return false;
  }
  const expectedSet = new Set(expected);
  for (const key of expected) {
    if (!Object.hasOwn(value, key)) errors.push(`${label}.${key} is required`);
  }
  for (const key of Object.keys(value)) {
    if (!expectedSet.has(key)) errors.push(`${label}.${key} is unexpected`);
  }
  return true;
}

function text(value, label, errors, { max = 320 } = {}) {
  if (typeof value !== 'string' || value.trim().length === 0 || value !== value.trim()) {
    errors.push(`${label} must be exact non-empty trimmed text`);
    return;
  }
  if ([...value].length > max) errors.push(`${label} exceeds its ${max}-character bound`);
  if (FORBIDDEN_DEMO_TOKEN_PATTERN.test(value)) {
    errors.push(`${label} contains a forbidden dummy or placeholder token`);
  }
}

function safeId(value, label, errors) {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) {
    errors.push(`${label} must be a stable lowercase hyphenated id`);
  }
}

function localHref(value, label, errors) {
  if (typeof value !== 'string' || !LOCAL_HREF_PATTERN.test(value)
    || EXTERNAL_SCHEME_PATTERN.test(value) || value.includes('..') || value.includes('\\')) {
    errors.push(`${label} must be a normalized local page or fragment target`);
  }
}

function localAsset(value, label, errors) {
  if (typeof value !== 'string' || value.length === 0
    || value.startsWith('/') || value.startsWith('./') || value.includes('\\')
    || value.split('/').some((part) => part.length === 0 || part === '.' || part === '..')
    || EXTERNAL_SCHEME_PATTERN.test(value) || /[?#]/.test(value)) {
    errors.push(`${label} must be a normalized package-relative asset path`);
  }
}

function primaryCta(value, label, errors) {
  if (!exactKeys(value, ['id', 'label', 'href'], label, errors)) return;
  safeId(value.id, `${label}.id`, errors);
  text(value.label, `${label}.label`, errors, { max: 72 });
  localHref(value.href, `${label}.href`, errors);
}

function validateContract(contract, errors) {
  if (!exactKeys(contract, [
    'schemaVersion',
    'contractId',
    'target',
    'synthetic',
    'basePath',
    'authority',
    'rendererId',
    'grammar',
    'motion',
    'constraints',
    'provenance',
  ], 'contract', errors)) return;
  if (contract.schemaVersion !== 1) errors.push('contract.schemaVersion must equal 1');
  if (contract.contractId !== FLAGSHIP_CONTRACT_ID) {
    errors.push(`contract.contractId must equal ${FLAGSHIP_CONTRACT_ID}`);
  }
  if (contract.target !== 'static-service-v1') errors.push('contract.target must equal static-service-v1');
  if (contract.synthetic !== true) errors.push('contract.synthetic must remain true');
  if (contract.basePath !== './') errors.push('contract.basePath must equal ./ for subpath-safe output');
  if (contract.authority !== 'deterministic-data-only') {
    errors.push('contract.authority must remain deterministic-data-only');
  }
  if (contract.rendererId !== FLAGSHIP_RENDERER_ID) {
    errors.push(`contract.rendererId must equal ${FLAGSHIP_RENDERER_ID}`);
  }

  if (exactKeys(contract.grammar, [
    'chapterPatterns', 'continuityStates', 'totalSceneMin', 'totalSceneMax',
  ], 'contract.grammar', errors)) {
    if (!sameJson(contract.grammar.chapterPatterns, CHAPTER_PATTERNS)) {
      errors.push('contract.grammar.chapterPatterns differs from the closed composition grammar');
    }
    if (!sameJson(contract.grammar.continuityStates, CONTINUITY_STATES)) {
      errors.push('contract.grammar.continuityStates differs from the closed A/B/C continuity grammar');
    }
    if (contract.grammar.totalSceneMin !== 6 || contract.grammar.totalSceneMax !== 8) {
      errors.push('contract.grammar must bound the rendered site to 6-8 ordered scenes');
    }
  }

  if (exactKeys(contract.motion, [
    'enabled',
    'reduced',
    'finite',
    'ambientLoop',
    'contentMutation',
    'allowedProperties',
    'runtimeBytesMax',
  ], 'contract.motion', errors)) {
    if (contract.motion.enabled !== true) errors.push('contract.motion.enabled must remain true');
    if (contract.motion.reduced !== 'settled') errors.push('contract.motion.reduced must equal settled');
    if (contract.motion.finite !== true) errors.push('contract.motion.finite must remain true');
    if (contract.motion.ambientLoop !== false) errors.push('contract.motion.ambientLoop must remain false');
    if (contract.motion.contentMutation !== false) errors.push('contract.motion.contentMutation must remain false');
    if (!sameJson(contract.motion.allowedProperties, ['transform', 'opacity'])) {
      errors.push('contract.motion.allowedProperties must equal transform and opacity');
    }
    if (contract.motion.runtimeBytesMax !== FLAGSHIP_PUBLIC_MOTION_MAX_BYTES) {
      errors.push(`contract.motion.runtimeBytesMax must equal ${FLAGSHIP_PUBLIC_MOTION_MAX_BYTES}`);
    }
  }

  if (exactKeys(contract.constraints, [
    'noExternalAssets',
    'noExternalNetwork',
    'noJsCore',
    'rejectOnly',
    'humanTaste',
    'bodyTextContrastMin',
    'interactiveTargetCssPxMin',
  ], 'contract.constraints', errors)) {
    for (const key of ['noExternalAssets', 'noExternalNetwork', 'noJsCore', 'rejectOnly']) {
      if (contract.constraints[key] !== true) errors.push(`contract.constraints.${key} must remain true`);
    }
    if (contract.constraints.humanTaste !== 'pending') {
      errors.push('contract.constraints.humanTaste must remain pending');
    }
    if (contract.constraints.bodyTextContrastMin !== 4.5) {
      errors.push('contract.constraints.bodyTextContrastMin must equal 4.5');
    }
    if (contract.constraints.interactiveTargetCssPxMin !== 44) {
      errors.push('contract.constraints.interactiveTargetCssPxMin must equal 44');
    }
  }

  if (exactKeys(contract.provenance, [
    'sourceCommit', 'sourceModules', 'sourceReceiptSha256',
  ], 'contract.provenance', errors)) {
    if (typeof contract.provenance.sourceCommit !== 'string'
      || !COMMIT_PATTERN.test(contract.provenance.sourceCommit)
      || contract.provenance.sourceCommit !== FLAGSHIP_EXTRACTED_SOURCE_COMMIT) {
      errors.push('contract.provenance.sourceCommit differs from the extracted committed source revision');
    }
    if (!sameJson(contract.provenance.sourceModules, FLAGSHIP_EXTRACTED_SOURCE_MODULES)) {
      errors.push('contract.provenance.sourceModules differs from the extracted module byte digests');
    }
    if (typeof contract.provenance.sourceReceiptSha256 !== 'string'
      || !SHA256_PATTERN.test(contract.provenance.sourceReceiptSha256)
      || contract.provenance.sourceReceiptSha256 !== FLAGSHIP_EXTRACTED_SOURCE_RECEIPT_SHA256) {
      errors.push('contract.provenance.sourceReceiptSha256 is stale');
    }
  }
}

function validateBrief(brief, contract, errors) {
  if (!exactKeys(brief, [
    'schemaVersion',
    'kind',
    'slug',
    'metadata',
    'identity',
    'hero',
    'proof',
    'chapters',
    'finale',
    'palette',
  ], 'brief', errors)) return;
  if (brief.schemaVersion !== 1) errors.push('brief.schemaVersion must equal 1');
  if (brief.kind !== 'synthetic-service-brief') {
    errors.push('brief.kind must equal synthetic-service-brief');
  }
  safeId(brief.slug, 'brief.slug', errors);

  if (exactKeys(brief.metadata, [
    'fixtureId', 'synthetic', 'redistributable', 'label', 'notice',
  ], 'brief.metadata', errors)) {
    if (brief.metadata.fixtureId !== brief.slug) errors.push('brief.metadata.fixtureId must equal brief.slug');
    if (brief.metadata.synthetic !== true) errors.push('brief.metadata.synthetic must remain true');
    if (brief.metadata.redistributable !== true) {
      errors.push('brief.metadata.redistributable must remain true');
    }
    text(brief.metadata.label, 'brief.metadata.label', errors, { max: 80 });
    text(brief.metadata.notice, 'brief.metadata.notice', errors, { max: 260 });
    if (typeof brief.metadata.label === 'string' && !/\bsynthetic\b/i.test(brief.metadata.label)) {
      errors.push('brief.metadata.label must visibly identify the fixture as synthetic');
    }
    if (typeof brief.metadata.notice === 'string' && !/\bfictional\b/i.test(brief.metadata.notice)) {
      errors.push('brief.metadata.notice must explicitly identify the subject as fictional');
    }
  }

  if (exactKeys(brief.identity, ['name', 'tagline', 'disclosure'], 'brief.identity', errors)) {
    text(brief.identity.name, 'brief.identity.name', errors, { max: 80 });
    text(brief.identity.tagline, 'brief.identity.tagline', errors, { max: 140 });
    text(brief.identity.disclosure, 'brief.identity.disclosure', errors, { max: 260 });
    if (brief.identity.disclosure !== brief.metadata?.notice) {
      errors.push('brief.identity.disclosure must equal the explicit synthetic metadata notice');
    }
  }

  if (exactKeys(brief.hero, [
    'eyebrow', 'headline', 'body', 'primaryCta',
    ...(Object.hasOwn(brief.hero ?? {}, 'illustration') ? ['illustration'] : []),
  ], 'brief.hero', errors)) {
    if (brief.hero.illustration !== undefined && !['maritime','landscape'].includes(brief.hero.illustration)) errors.push('Unknown illustration');
    text(brief.hero.eyebrow, 'brief.hero.eyebrow', errors, { max: 100 });
    text(brief.hero.headline, 'brief.hero.headline', errors, { max: 120 });
    text(brief.hero.body, 'brief.hero.body', errors, { max: 320 });
    primaryCta(brief.hero.primaryCta, 'brief.hero.primaryCta', errors);
  }

  const allIds = new Set();
  const reserveId = (id, label) => {
    safeId(id, label, errors);
    if (allIds.has(id)) errors.push(`${label} duplicates the stable id ${id}`);
    allIds.add(id);
  };
  if (typeof brief.hero?.primaryCta?.id === 'string') reserveId(brief.hero.primaryCta.id, 'brief.hero.primaryCta.id');

  if (exactKeys(brief.proof, ['heading', 'summary', 'items'], 'brief.proof', errors)) {
    text(brief.proof.heading, 'brief.proof.heading', errors, { max: 120 });
    text(brief.proof.summary, 'brief.proof.summary', errors, { max: 280 });
    if (!Array.isArray(brief.proof.items)
      || brief.proof.items.length < 3 || brief.proof.items.length > 6) {
      errors.push('brief.proof.items must contain 3-6 bounded proof records');
    }
    for (const [index, item] of (brief.proof.items ?? []).entries()) {
      const label = `brief.proof.items[${index}]`;
      if (!exactKeys(item, ['id', 'label', 'value', 'note'], label, errors)) continue;
      reserveId(item.id, `${label}.id`);
      text(item.label, `${label}.label`, errors, { max: 72 });
      text(item.value, `${label}.value`, errors, { max: 100 });
      text(item.note, `${label}.note`, errors, { max: 240 });
    }
  }

  const sceneMin = contract?.grammar?.totalSceneMin ?? 6;
  const sceneMax = contract?.grammar?.totalSceneMax ?? 8;
  if (!Array.isArray(brief.chapters)
    || brief.chapters.length + 3 < sceneMin
    || brief.chapters.length + 3 > sceneMax) {
    errors.push(`brief.chapters must produce ${sceneMin}-${sceneMax} total ordered scenes`);
  }
  for (const [index, chapter] of (brief.chapters ?? []).entries()) {
    const label = `brief.chapters[${index}]`;
    if (!exactKeys(chapter, [
      'id', 'kicker', 'heading', 'body', 'facts', 'asset',
    ], label, errors)) continue;
    reserveId(chapter.id, `${label}.id`);
    text(chapter.kicker, `${label}.kicker`, errors, { max: 80 });
    text(chapter.heading, `${label}.heading`, errors, { max: 140 });
    text(chapter.body, `${label}.body`, errors, { max: 360 });
    if (!Array.isArray(chapter.facts) || chapter.facts.length < 1 || chapter.facts.length > 4) {
      errors.push(`${label}.facts must contain 1-4 bounded truth records`);
    }
    for (const [factIndex, fact] of (chapter.facts ?? []).entries()) {
      const factLabel = `${label}.facts[${factIndex}]`;
      if (!exactKeys(fact, ['id', 'label', 'value'], factLabel, errors)) continue;
      reserveId(fact.id, `${factLabel}.id`);
      text(fact.label, `${factLabel}.label`, errors, { max: 72 });
      text(fact.value, `${factLabel}.value`, errors, { max: 260 });
    }
    if (chapter.asset !== null) {
      const assetLabel = `${label}.asset`;
      if (exactKeys(chapter.asset, ['src', 'alt', 'caption'], assetLabel, errors)) {
        localAsset(chapter.asset.src, `${assetLabel}.src`, errors);
        text(chapter.asset.alt, `${assetLabel}.alt`, errors, { max: 180 });
        text(chapter.asset.caption, `${assetLabel}.caption`, errors, { max: 180 });
      }
    }
  }

  if (exactKeys(brief.finale, [
    'kicker', 'heading', 'body', 'primaryCta',
  ], 'brief.finale', errors)) {
    text(brief.finale.kicker, 'brief.finale.kicker', errors, { max: 80 });
    text(brief.finale.heading, 'brief.finale.heading', errors, { max: 140 });
    text(brief.finale.body, 'brief.finale.body', errors, { max: 320 });
    primaryCta(brief.finale.primaryCta, 'brief.finale.primaryCta', errors);
    if (!sameJson(brief.finale.primaryCta, brief.hero?.primaryCta)) {
      errors.push('brief.finale.primaryCta must replay the exact canonical primary action');
    }
  }

  if (exactKeys(brief.palette, [
    'ground', 'paper', 'ink', 'muted', 'accent', 'accentInk',
  ], 'brief.palette', errors)) {
    for (const [key, value] of Object.entries(brief.palette)) {
      if (typeof value !== 'string' || !HEX_COLOR_PATTERN.test(value)) {
        errors.push(`brief.palette.${key} must be a six-digit hexadecimal color`);
      }
    }
    if (new Set(Object.values(brief.palette).map((value) => String(value).toLowerCase())).size < 5) {
      errors.push('brief.palette must preserve a legible multi-role token distinction');
    }
  }
}

export function validateFlagshipInputs({ brief, contract } = {}) {
  const errors = [];
  try {
    canonicalJson({ brief, contract });
  } catch (error) {
    errors.push(`inputs are not canonical JSON values: ${error.message}`);
  }
  validateContract(contract, errors);
  validateBrief(brief, contract, errors);
  return deepFreeze({
    ok: errors.length === 0,
    errors: [...new Set(errors)],
  });
}

export function flagshipInputSha256({ brief, contract, directionTrace = null } = {}) {
  return directionTrace === null
    ? hashJson({ brief, contract })
    : hashJson({ brief, contract, directionTrace });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function continuityMarkup(state, sourceId) {
  return `<div class="fl-continuity" aria-hidden="true" data-fl-continuity-object="signature-element" data-fl-continuity="${state}" data-fl-continuity-source="${escapeHtml(sourceId)}"><span></span><span></span><span></span><span></span></div>`;
}

function factMarkup(fact, { ledger = false } = {}) {
  const motionRole = ledger ? ' data-fl-motion-role="ledger-row"' : '';
  return `<div class="fl-fact" data-fl-fact-id="${escapeHtml(fact.id)}"${motionRole}><dt>${escapeHtml(fact.label)}</dt><dd>${escapeHtml(fact.value)}</dd></div>`;
}

function assetMarkup(asset, basePath) {
  if (asset === null) return '';
  return `<figure class="fl-asset"><img src="${escapeHtml(`${basePath}${asset.src}`)}" alt="${escapeHtml(asset.alt)}" width="960" height="1200" loading="lazy" decoding="async"><figcaption>${escapeHtml(asset.caption)}</figcaption></figure>`;
}

function chapterMarkup(chapter, index, state, order, total, contract, plate) {
  const pattern = contract.grammar.chapterPatterns[index % contract.grammar.chapterPatterns.length];
  const ledger = index === 0;
  const ledgerAttributes = ledger
    ? ' data-fl-motion-moment="ledger-tally" data-fl-motion-role="ledger-tally"'
    : '';
  const asset = assetMarkup(chapter.asset, contract.basePath);
  const assetLine = asset ? `\n      ${asset}` : '';
  return `<section id="${escapeHtml(chapter.id)}" class="fl-scene" data-take="${index+1}" data-fl-scene="${escapeHtml(chapter.id)}" data-fl-scene-order="${order}" data-fl-scene-total="${total}" data-fl-pattern="${pattern}" data-fl-reveal data-fl-reveal-state="seen"${ledgerAttributes}>
  <div class="fl-grid">
    <div class="fl-chapter-copy">
      <p class="fl-kicker">${escapeHtml(chapter.kicker)}</p>
      <h2 class="fl-heading">${escapeHtml(chapter.heading)}</h2>
      <p class="fl-body">${escapeHtml(chapter.body)}</p>
      <details class="annotation"><summary>${asset ? 'Airflow diagram' : plate==='maritime' ? 'Print specifications' : 'Visit notes'}</summary>
${assetLine}
        <dl class="fl-facts">${chapter.facts.map((fact) => factMarkup(fact, { ledger })).join('')}</dl>
      </details>
    </div>
    <div class="fl-chapter-support">${feature(plate,index)}</div>
    ${continuityMarkup(state, chapter.id)}
  </div>
</section>`;
}

function renderOnce(brief, contract, directionTrace = null) {
  const verdict = validateFlagshipInputs({ brief, contract });
  if (!verdict.ok) throw new FlagshipRenderError(verdict.errors);
  if (directionTrace !== null) {
    const traceVerdict = validateDirectionTrace(directionTrace);
    if (!traceVerdict.ok) {
      throw new FlagshipRenderError(
        traceVerdict.errors.map((error) => `direction trace: ${error}`),
      );
    }
  }

  const boundDirectionTrace = directionTrace === null
    ? null
    : JSON.parse(canonicalJson(directionTrace));

  const motion = buildFlagshipMotionRuntime({ runtimeBytesMax: contract.motion.runtimeBytesMax });
  const stylesheet = buildFlagshipStylesheet(brief.palette, {
    interactiveTargetCssPx: contract.constraints.interactiveTargetCssPxMin,
  });
  const inputSha256 = flagshipInputSha256({
    brief,
    contract,
    directionTrace: boundDirectionTrace,
  });
  const totalScenes = brief.chapters.length + 3;
  const continuitySeed = hashJson([
    brief.slug,
    brief.identity.name,
    brief.hero.headline,
    contract.provenance.sourceReceiptSha256,
  ]);
  const stateOffset = Number.parseInt(continuitySeed.slice(0, 8), 16)
    % contract.grammar.continuityStates.length;
  const stateFor = (index) => contract.grammar.continuityStates[
    (stateOffset + index) % contract.grammar.continuityStates.length
  ];
  const scenes = [
    { id: 'ground', pattern: 'ground', continuity: stateFor(0) },
    { id: 'machine-proof', pattern: 'tone', continuity: stateFor(1) },
    ...brief.chapters.map((chapter, index) => ({
      id: chapter.id,
      pattern: contract.grammar.chapterPatterns[index % contract.grammar.chapterPatterns.length],
      continuity: stateFor(index + 2),
    })),
    { id: 'contact', pattern: 'closing', continuity: stateFor(totalScenes - 1) },
  ];

  const proofItems = brief.proof.items.map((item) => `<li class="fl-proof-item" data-fl-proof-id="${escapeHtml(item.id)}"><strong>${escapeHtml(item.label)}</strong><span>${escapeHtml(item.value)}</span><small>${escapeHtml(item.note)}</small></li>`).join('');
  const chapterSections = brief.chapters.map((chapter, index) => chapterMarkup(
    chapter,
    index,
    stateFor(index + 2),
    index + 3,
    totalScenes,
    contract,
    brief.hero.illustration,
  )).join('\n');
  const cta = brief.hero.primaryCta;
  const directionIds = boundDirectionTrace?.directions.map((direction) => direction.documentId) ?? [];
  const directionAttributes = boundDirectionTrace === null
    ? ''
    : ` data-fl-direction-trace="bound" data-fl-direction-trace-sha256="${escapeHtml(boundDirectionTrace.traceSha256)}" data-fl-direction-ids="${escapeHtml(directionIds.join(' '))}"`;
  const directionSummary = boundDirectionTrace === null
    ? ''
    : `<p class="fl-body" data-fl-direction-summary="true"><strong>Retrieved and bound direction trace:</strong> ${directionIds.map(escapeHtml).join(' · ')}</p>`;
  const plate = brief.hero.illustration;
  const chapterLink = (index, label) => `<a href="#${escapeHtml(brief.chapters[index].id)}">${label}</a>`;
  const navigation = plate==='maritime'
    ? chapterLink(0,'The press')+chapterLink(1,'Process')+chapterLink(brief.chapters.length-1,'Proof')
    : chapterLink(0,'Room study')+chapterLink(1,'Airflow')+chapterLink(2,'Readings');
  const html = `<!doctype html>
<html lang="en" data-fl-renderer="${FLAGSHIP_RENDERER_ID}" data-fl-quality="flagship" data-fl-synthetic-fixture="true" data-fl-human-taste="pending"${directionAttributes}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(brief.identity.disclosure)}">
  <title>${escapeHtml(brief.identity.name)} — ${escapeHtml(brief.hero.headline)}</title>
  <link rel="icon" href="${contract.basePath}favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="${contract.basePath}styles.css">
  <script defer data-fl-motion-runtime="${FLAGSHIP_PUBLIC_MOTION_ID}" src="${contract.basePath}runtime.js"></script>
</head>
<body data-plate="${brief.hero.illustration ?? 'plain'}">
  <a class="fl-skip" href="#main-content">Skip to content</a>
  <aside class="fl-disclosure" role="note" aria-label="Synthetic fixture notice" data-fl-synthetic-disclosure="true"><strong>${escapeHtml(brief.metadata.label)}</strong> · ${escapeHtml(brief.identity.disclosure)}</aside>
  <header class="fl-hud">
    <a class="fl-brand" href="#main-content">${mark(plate)}${escapeHtml(brief.identity.name)}</a>
    <nav aria-label="Explore">${navigation}</nav>
    <a class="fl-cta" data-fl-primary-action="true" href="${escapeHtml(cta.href)}">${escapeHtml(cta.label)}</a>
    <a class="fl-index" href="#machine-proof">Build notes</a>
  </header>
  <main id="main-content">
    <section class="fl-scene fl-hero" data-fl-scene="ground" data-fl-scene-order="1" data-fl-scene-total="${totalScenes}" data-fl-pattern="ground" data-fl-reveal data-fl-reveal-state="seen">
      <div class="fl-grid">
        <div class="fl-hero-copy">
          <p class="fl-kicker">${escapeHtml(brief.hero.eyebrow)}</p>
          <h1 class="fl-heading">${escapeHtml(brief.hero.headline)}</h1>
          <p class="fl-body">${escapeHtml(brief.hero.body)}</p>
          <div class="fl-hero-actions"><a class="fl-cta" data-fl-primary-action="true" href="${escapeHtml(cta.href)}">${escapeHtml(cta.label)}</a><span class="fl-action-rule" aria-hidden="true"></span></div>
        </div>
        <div class="fl-material-stage" role="img" aria-label="${escapeHtml(brief.identity.tagline)}">
          ${illustration(brief.hero.illustration) || escapeHtml(brief.identity.tagline)}
        </div>
        ${controls(plate, escapeHtml(brief.chapters[0].id), escapeHtml(brief.chapters.at(-1).id))}
        ${continuityMarkup(stateFor(0), 'ground')}
      </div>
    </section>
    <section id="machine-proof" class="fl-scene fl-proof-scene" data-fl-scene="machine-proof" data-fl-scene-order="2" data-fl-scene-total="${totalScenes}" data-fl-pattern="tone" data-fl-reveal data-fl-reveal-state="seen">
      <div class="fl-grid">
        <div class="fl-proof-copy">
          <a class="fl-kicker" href="#main-content">Close build notes ↑</a>
          <h2 class="fl-heading">${escapeHtml(brief.proof.heading)}</h2>
          <p class="fl-body">${escapeHtml(brief.proof.summary)}</p>
          ${directionSummary}
        </div>
        <details class="fl-proof" open><summary>Inspect build checks</summary><ol class="fl-proof-list">${proofItems}</ol></details>
        ${continuityMarkup(stateFor(1), 'machine-proof')}
      </div>
    </section>
    ${chapterSections}
    <section id="contact" class="fl-scene fl-finale" data-fl-scene="contact" data-fl-scene-order="${totalScenes}" data-fl-scene-total="${totalScenes}" data-fl-pattern="closing" data-fl-motion-role="finale-readiness" data-fl-reveal data-fl-reveal-state="seen">
      <div class="fl-grid">
${plate==='maritime'?'<div class="end-print" aria-hidden="true">✳</div>':''}
        <div class="fl-finale-copy">
          <p class="fl-kicker">${escapeHtml(brief.finale.kicker)}</p>
          <h2 class="fl-heading">${escapeHtml(brief.finale.heading)}</h2>
          <p class="fl-body">${escapeHtml(brief.finale.body)}</p>
        </div>
        ${brief.finale.primaryCta.href === '#contact'
          ? `<fieldset class="fl-checklist"><legend>${escapeHtml(cta.label)}</legend>${brief.chapters.map(chapter=>`<label><input type="checkbox"> ${escapeHtml(chapter.kicker)}</label>`).join('')}</fieldset>`
          : `<a class="fl-cta" data-fl-primary-action="true" href="${escapeHtml(cta.href)}">${escapeHtml(cta.label)}</a>`}
        ${continuityMarkup(stateFor(totalScenes - 1), 'contact')}
      </div>
    </section>
  </main>
  <footer class="fl-footer"><a href="#main-content">Back to top ↑</a> ${escapeHtml(brief.metadata.label)} · ${escapeHtml(brief.metadata.notice)}</footer>
</body>
</html>
`;

  const files = {
    'favicon.svg': buildFavicon(brief),
    'index.html': html,
    'styles.css': stylesheet,
    'runtime.js': motion.content,
  };
  const fileRecords = Object.fromEntries(Object.keys(files).sort().map((path) => [path, {
    mediaType: FILE_MEDIA_TYPES[path],
    encoding: 'utf8',
    byteSize: Buffer.byteLength(files[path], 'utf8'),
    sha256: sha256Bytes(files[path]),
  }]));
  const bundleSha256 = hashJson({
    rendererId: FLAGSHIP_RENDERER_ID,
    inputSha256,
    files: fileRecords,
  });
  return {
    schemaVersion: 1,
    kind: 'flagship-static-bundle',
    rendererId: FLAGSHIP_RENDERER_ID,
    inputSha256,
    files,
    manifest: {
      schemaVersion: 1,
      artifactKind: 'flagship-static-bundle-manifest',
      entrypoint: 'index.html',
      rendererId: FLAGSHIP_RENDERER_ID,
      motionRuntimeId: FLAGSHIP_PUBLIC_MOTION_ID,
      inputSha256,
      bundleSha256,
      files: fileRecords,
      scenes,
      authority: {
        kind: 'data-only',
        filesystem: false,
        shell: false,
        browser: false,
        network: false,
        provider: false,
        approval: false,
        release: false,
      },
      capabilities: {
        deterministic: true,
        responsive: true,
        noJsCore: true,
        reducedMotion: 'settled',
        finiteMotion: true,
        externalNetwork: false,
        syntheticFixture: true,
      },
      quality: {
        machineFloor: 'not-run',
        humanTaste: 'pending',
        visualApprovalClaimed: false,
      },
      directionTrace: boundDirectionTrace,
      provenance: {
        sourceCommit: contract.provenance.sourceCommit,
        sourceModules: contract.provenance.sourceModules.map((module) => ({ ...module })),
        sourceReceiptSha256: contract.provenance.sourceReceiptSha256,
      },
    },
  };
}

/**
 * Pure renderer: no filesystem, browser, clock, randomness, network, shell,
 * provider, approval, or release authority. Identical canonical inputs are
 * rendered twice and must produce identical canonical output.
 */
export function renderFlagship({ brief, contract, directionTrace = null } = {}) {
  const first = renderOnce(brief, contract, directionTrace);
  const second = renderOnce(brief, contract, directionTrace);
  if (canonicalJson(first) !== canonicalJson(second)) {
    throw new FlagshipRenderError(['renderer produced different bytes for identical canonical inputs']);
  }
  return deepFreeze(first);
}

export {
  canonicalJson,
  hashJson,
  sha256Bytes,
};
