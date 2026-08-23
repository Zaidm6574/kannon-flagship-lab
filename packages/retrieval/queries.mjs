// Held-out evaluation queries for the synthetic design-direction corpus.
//
// Provenance of the labels: the gold sets are author-assigned by construction,
// written alongside the corpus in `corpus.mjs`. They are not human annotations
// collected from independent raters, and they are not model-generated. Treat
// every number derived from them as a self-consistency measurement of an
// authored benchmark, not as an estimate of real-world retrieval quality.
//
// `seeded: true` marks a query whose vocabulary was deliberately chosen to be
// disjoint from its gold document so that the lexical baseline fails and the
// semantic lane succeeds. Those cases are constructed demonstrations. They are
// not evidence that this gap occurs naturally at this rate.

const QUERIES = [
  {
    id: 'q-01',
    text: 'hero section that stays still on a marketing page',
    filters: { surface: 'marketing-site' },
    gold: ['dd-001'],
    seeded: false,
  },
  {
    id: 'q-02',
    text: 'cinematic scroll storytelling for a product launch page',
    filters: { surface: 'marketing-site', maxMotionTier: 'cinematic' },
    gold: ['dd-002'],
    seeded: false,
  },
  {
    id: 'q-03',
    text: 'button press feedback on a dashboard control',
    filters: { surface: 'product-dashboard' },
    gold: ['dd-003'],
    seeded: false,
  },
  {
    id: 'q-04',
    text: 'reading long dense data tables comfortably',
    filters: { surface: 'product-dashboard' },
    gold: ['dd-004'],
    seeded: false,
  },
  {
    id: 'q-05',
    text: 'layered depth background treatment behind a section',
    filters: { surface: 'marketing-site' },
    gold: ['dd-015'],
    seeded: false,
    note: 'The withdrawn document dd-005 is the strongest lexical match and must never be returned.',
  },
  {
    id: 'q-06',
    text: 'one-handed phone use for the main action',
    filters: { surface: 'mobile-app' },
    gold: ['dd-006'],
    seeded: false,
  },
  {
    id: 'q-07',
    text: 'what happens when someone turns on reduce motion',
    filters: {},
    gold: ['dd-007'],
    seeded: false,
  },
  {
    id: 'q-08',
    text: 'warm neutral color ramp with one accent',
    filters: { surface: 'marketing-site' },
    gold: ['dd-008'],
    seeded: false,
  },
  {
    id: 'q-09',
    text: 'gradient accents on cards and buttons',
    filters: { surface: 'marketing-site' },
    gold: ['dd-008'],
    seeded: false,
    note: 'dd-009 is the superseded gradient study and is filtered out before ranking.',
  },
  {
    id: 'q-10',
    text: 'a panel with zero rows ought to look completely quiet',
    filters: {},
    gold: ['dd-010'],
    seeded: true,
    note: 'Seeded. Not one content token in this query occurs anywhere in the corpus, so every BM25 score is exactly zero and the lexical ordering degenerates to the document-id tie-break.',
  },
  {
    id: 'q-11',
    text: 'placeholder shimmer while data is loading',
    filters: { surface: 'product-dashboard' },
    gold: ['dd-011'],
    seeded: false,
  },
  {
    id: 'q-12',
    text: 'telling users the app lost its network connection',
    filters: { surface: 'mobile-app' },
    gold: ['dd-012'],
    seeded: false,
  },
  {
    id: 'q-13',
    text: 'type sizes and line length on small screens',
    filters: { surface: 'mobile-app' },
    gold: ['dd-013'],
    seeded: false,
  },
  {
    id: 'q-14',
    text: 'keyboard focus indicator ring',
    filters: { surface: 'product-dashboard' },
    gold: ['dd-014'],
    seeded: false,
  },
  {
    id: 'q-15',
    text: 'form validation error recovery',
    filters: { surface: 'mobile-app' },
    gold: ['dd-016'],
    seeded: false,
  },
  {
    id: 'q-16',
    text: 'sound and vibration policy',
    filters: { surface: 'mobile-app' },
    gold: ['dd-018'],
    seeded: false,
  },
  {
    id: 'q-17',
    text: 'case study page layout with a metadata rail',
    filters: { surface: 'marketing-site', allowSuperseded: true },
    gold: ['dd-017'],
    seeded: false,
    note: 'Only reachable once the caller widens the lifecycle filter.',
  },
  {
    id: 'q-18',
    text: 'strictest measured contrast guidance for dashboards',
    filters: { minContrastFloor: 'wcag-aaa' },
    gold: ['dd-004', 'dd-014'],
    seeded: false,
  },
  {
    id: 'q-19',
    text: 'normative direction for phone surfaces',
    filters: { minAuthority: 'normative' },
    gold: ['dd-006', 'dd-012', 'dd-013'],
    seeded: false,
  },
  {
    id: 'q-20',
    text: 'motionless marketing direction',
    filters: { maxMotionTier: 'still' },
    gold: ['dd-001', 'dd-007', 'dd-008'],
    seeded: false,
  },
  {
    id: 'q-21',
    text: 'how much animation is too much for a control surface',
    filters: { surface: 'product-dashboard' },
    gold: ['dd-003', 'dd-011'],
    seeded: false,
  },
  {
    id: 'q-22',
    text: 'i want everything onscreen to look utterly calm unless somebody asks otherwise',
    filters: {},
    gold: ['dd-007', 'dd-010'],
    seeded: true,
    note: 'Seeded. Zero corpus term overlap again, and both gold documents sit outside the first five document ids, so the lexical tie-break cannot reach them by accident.',
  },
];

/** Frozen, ordered query set. Order is part of the digest. */
export const QUERIES_ALL = Object.freeze(QUERIES.map((query) => Object.freeze({
  ...query,
  filters: Object.freeze({ ...query.filters }),
  gold: Object.freeze([...query.gold]),
})));

/** The subset explicitly constructed to favour the semantic lane. */
export const SEEDED_QUERY_IDS = Object.freeze(QUERIES_ALL.filter((query) => query.seeded).map((query) => query.id));

/** The text handed to the embedding model, including the recorded instruction prefix. */
export const QUERY_INSTRUCTION = 'Instruct: Given a design-direction question, retrieve the design directions that answer it\nQuery: ';

export function queryText(query) {
  return `${QUERY_INSTRUCTION}${query.text}`;
}
