// Synthetic design-direction corpus for the public retrieval lane.
//
// Every document below is invented for this repository. No sentence is quoted
// from a real brief, a real engagement, a real person, or any external record.
// The surfaces ("Aperture Studio", "Halyard", "Tidewater") are fictional
// placeholder product names with no commercial referent.
//
// Facet fields are the deterministic layer. They are authored data, never
// inferred by a model, and the eligibility filter reads only these fields.

/** Motion tiers, ordered from least to most motion. */
export const MOTION_TIERS = Object.freeze(['still', 'micro', 'cinematic']);

/** Authority levels, ordered from weakest to strongest. */
export const AUTHORITY_LEVELS = Object.freeze(['exploratory', 'advisory', 'normative']);

/** Contrast floors. `unverified` means nobody measured it. */
export const CONTRAST_FLOORS = Object.freeze(['unverified', 'wcag-aa', 'wcag-aaa']);

/** Lifecycle states. `withdrawn` is a hard, non-overridable rejection. */
export const LIFECYCLE_STATES = Object.freeze(['active', 'superseded', 'withdrawn']);

/** Surfaces the directions apply to. */
export const SURFACES = Object.freeze(['marketing-site', 'product-dashboard', 'mobile-app']);

const DOCUMENTS = [
  {
    id: 'dd-001',
    title: 'Settled marketing hero with no ambient motion',
    surface: 'marketing-site',
    motion_tier: 'still',
    status: 'active',
    contrast_floor: 'wcag-aa',
    authority: 'normative',
    body: 'The marketing hero section renders in its final composition on first paint and stays still. No looping background video, no drifting gradient, no parallax layer behind the headline. Hierarchy is carried by type size, measure, and whitespace rather than by movement. A hero that has to move to hold attention is a hero whose typography failed.',
  },
  {
    id: 'dd-002',
    title: 'Cinematic scroll sequence for launch storytelling',
    surface: 'marketing-site',
    motion_tier: 'cinematic',
    status: 'active',
    contrast_floor: 'wcag-aa',
    authority: 'advisory',
    body: 'A launch page may run one cinematic scroll sequence and only one. The sequence is scrubbed by scroll position, never autoplayed on a timer, so the reader keeps control of pace. Each scroll stage must remain legible as a static frame, because a stage that only reads while moving is a stage that does not read. Total sequence length stays under four viewport heights.',
  },
  {
    id: 'dd-003',
    title: 'Micro feedback for dashboard controls',
    surface: 'product-dashboard',
    motion_tier: 'micro',
    status: 'active',
    contrast_floor: 'wcag-aa',
    authority: 'normative',
    body: 'A dashboard control acknowledges a press within one hundred milliseconds using a change of tone or elevation, not a bounce. Button feedback exists to confirm receipt of input, so it ends before the operation it acknowledges. The animation budget for an entire control surface is small and shared; spending it on decorative easing leaves nothing for state changes that actually carry meaning.',
  },
  {
    id: 'dd-004',
    title: 'Reading rhythm for dense data tables',
    surface: 'product-dashboard',
    motion_tier: 'still',
    status: 'active',
    contrast_floor: 'wcag-aaa',
    authority: 'normative',
    body: 'Dense tables are read by scanning down a column, not across a row, so column alignment outranks row banding. Numeric columns use tabular figures and right alignment. Row height is tuned for comfortable long reading rather than maximum density, and grouping is expressed through spacing before it is expressed through rules or fills. Sorting never animates row positions.',
  },
  {
    id: 'dd-005',
    title: 'Withdrawn multi-layer parallax stack',
    surface: 'marketing-site',
    motion_tier: 'cinematic',
    status: 'withdrawn',
    contrast_floor: 'unverified',
    authority: 'exploratory',
    body: 'This direction proposed five independently scrolling depth layers behind the primary content. It was withdrawn after the layered depth background treatment produced unreadable text at mid-scroll, unbounded compositing cost on low-end hardware, and no accessible still frame. It remains in the corpus only as a negative example and must never be returned as guidance.',
  },
  {
    id: 'dd-006',
    title: 'Thumb-reach placement for the primary mobile action',
    surface: 'mobile-app',
    motion_tier: 'micro',
    status: 'active',
    contrast_floor: 'wcag-aa',
    authority: 'normative',
    body: 'The primary action on a phone screen sits inside the one-handed thumb arc measured from the bottom trailing corner. Destructive actions sit deliberately outside that arc. Touch targets are at least forty-four points on their shortest edge, and a target never overlaps the home indicator region. One-handed use is the default assumption, not the accommodation.',
  },
  {
    id: 'dd-007',
    title: 'Reduced-motion fallback contract',
    surface: 'marketing-site',
    motion_tier: 'still',
    status: 'active',
    contrast_floor: 'wcag-aaa',
    authority: 'normative',
    body: 'When a visitor has requested reduced motion, the page delivers the settled end state of every transition immediately. Reduced motion is not a degraded experience and it is not an empty page; it is the same composition without the travel. Opacity fades under one hundred fifty milliseconds are permitted. Parallax, scroll scrubbing, and autoplaying sequences are removed entirely rather than shortened.',
  },
  {
    id: 'dd-008',
    title: 'Warm neutral palette ladder',
    surface: 'marketing-site',
    motion_tier: 'still',
    status: 'active',
    contrast_floor: 'wcag-aaa',
    authority: 'normative',
    body: 'The palette is a nine-step warm neutral ramp with a single saturated accent reserved for the primary action. Accent color is a budget, not a texture: once it appears twice on a screen it has stopped meaning anything. Gradient accents are restricted to a single low-contrast wash behind flat content and may never sit under body text. Every adjacent pair on the ramp clears the strictest contrast level for large text.',
  },
  {
    id: 'dd-009',
    title: 'Superseded saturated gradient accent study',
    surface: 'marketing-site',
    motion_tier: 'micro',
    status: 'superseded',
    contrast_floor: 'wcag-aa',
    authority: 'advisory',
    body: 'An earlier study used bright saturated gradient accents across cards, headings, and buttons. It was superseded by the warm neutral palette ladder because the gradients competed with content, drifted out of contrast at the light end, and read as generic. Kept for lineage; use the successor direction for new work.',
  },
  {
    id: 'dd-010',
    title: 'Quiescent surfaces and the empty state',
    surface: 'product-dashboard',
    motion_tier: 'still',
    status: 'active',
    contrast_floor: 'wcag-aa',
    authority: 'normative',
    body: 'A surface with no pending work holds its composition and does nothing at all. There is no idle breathing glow, no ambient drift, no periodic pulse to prove the product is alive. An empty region states plainly what would appear there and what action produces it, then rests. Stillness is the default condition of a working interface, and anything that stirs without cause is noise.',
  },
  {
    id: 'dd-011',
    title: 'Loading skeleton restraint',
    surface: 'product-dashboard',
    motion_tier: 'micro',
    status: 'active',
    contrast_floor: 'wcag-aa',
    authority: 'advisory',
    body: 'A loading skeleton is a placeholder shimmer only when the wait is expected to exceed four hundred milliseconds; shorter waits show nothing. The skeleton matches the real layout box for box so that content arrival does not shift the page. Shimmer sweeps once per one and a half seconds at low contrast. The animation budget for a loading state is smaller than the budget for the loaded state.',
  },
  {
    id: 'dd-012',
    title: 'Offline and degraded connectivity messaging',
    surface: 'mobile-app',
    motion_tier: 'still',
    status: 'active',
    contrast_floor: 'wcag-aa',
    authority: 'normative',
    body: 'When the app loses connectivity it says so in place, next to the data that is stale, rather than in a global banner that blocks the screen. The message names the last successful sync time and the single action that retries. Cached content stays visible and is marked stale instead of being blanked. Losing the network is an expected state, not an error dialog.',
  },
  {
    id: 'dd-013',
    title: 'Typographic scale for small screens',
    surface: 'mobile-app',
    motion_tier: 'still',
    status: 'active',
    contrast_floor: 'wcag-aaa',
    authority: 'normative',
    body: 'The small-screen type scale has five steps and no more. Body text never renders below sixteen pixels, line length stays between thirty and forty characters, and headings shrink faster than body text as the viewport narrows. Text respects the operating system text-size preference up to two hundred percent without clipping or horizontal scrolling.',
  },
  {
    id: 'dd-014',
    title: 'Focus-visible ring specification',
    surface: 'product-dashboard',
    motion_tier: 'still',
    status: 'active',
    contrast_floor: 'wcag-aaa',
    authority: 'normative',
    body: 'Every interactive element exposes a keyboard focus indicator that is a two pixel ring plus a one pixel offset in the background color, so the ring survives on both light and dark fills. The focus ring is never removed, never replaced by a color change alone, and never animated. Focus order follows document order, and a custom control that cannot show this indicator is not shippable.',
  },
  {
    id: 'dd-015',
    title: 'Exploratory shader backdrop for a single section',
    surface: 'marketing-site',
    motion_tier: 'cinematic',
    status: 'active',
    contrast_floor: 'unverified',
    authority: 'exploratory',
    body: 'An exploratory direction places one procedural shader backdrop behind a single non-text section. The layered depth background treatment stays below the text plane and pauses when the section leaves the viewport. Contrast against the shader has not been measured, so this direction cannot be applied under body copy and carries no normative weight.',
  },
  {
    id: 'dd-016',
    title: 'Form error recovery choreography',
    surface: 'mobile-app',
    motion_tier: 'micro',
    status: 'active',
    contrast_floor: 'wcag-aa',
    authority: 'advisory',
    body: 'Form validation errors appear beneath the field that produced them, on blur rather than on every keystroke, and never as a shake. The first invalid field receives focus on submit. Error text says what to change, not that something is invalid. Recovery from an error costs at most one interaction, and the submit control stays enabled so the reason for failure is always discoverable.',
  },
  {
    id: 'dd-017',
    title: 'Superseded case study page layout',
    surface: 'marketing-site',
    motion_tier: 'still',
    status: 'superseded',
    contrast_floor: 'wcag-aa',
    authority: 'advisory',
    body: 'The original case study page layout ran a fixed two-column grid with a sticky metadata rail. It was superseded because the rail collapsed badly between breakpoints and the fixed grid could not absorb long project titles. The replacement direction is a single column with inline metadata. Kept for lineage only.',
  },
  {
    id: 'dd-018',
    title: 'Sound and haptic restraint',
    surface: 'mobile-app',
    motion_tier: 'still',
    status: 'active',
    contrast_floor: 'unverified',
    authority: 'exploratory',
    body: 'Sound and vibration are reserved for events the user cannot see: a background task finishing, a scan succeeding while the phone is at an angle. Nothing that is already visible on screen also plays audio or fires haptic feedback. Every audible or tactile cue has a settings switch, defaults to off, and never carries information that is not also available visually.',
  },
];

/** Frozen, ordered corpus. Order is the authored order and is part of the digest. */
export const CORPUS = Object.freeze(DOCUMENTS.map((document) => Object.freeze({ ...document })));

/** Map from document id to document. */
export const CORPUS_BY_ID = Object.freeze(new Map(CORPUS.map((document) => [document.id, document])));

/**
 * The exact text handed to the embedding model and to the lexical baseline.
 * Both lanes read the same bytes, so neither can claim an input advantage.
 */
export function documentText(document) {
  return `${document.title}\n${document.body}`;
}

/** Sentence spans, used to produce exact citation offsets into `documentText`. */
export function sentenceSpans(document) {
  const text = documentText(document);
  const spans = [];
  let start = 0;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    const isBreak = character === '\n' || (character === '.' && (index + 1 === text.length || text[index + 1] === ' '));
    if (!isBreak) continue;
    const end = character === '\n' ? index : index + 1;
    if (end > start) spans.push([start, end]);
    start = end + 1;
  }
  if (start < text.length) spans.push([start, text.length]);
  return spans;
}
