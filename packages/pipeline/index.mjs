import { QUERIES_ALL } from '../retrieval/queries.mjs';
import { loadFixture } from '../retrieval/fixture.mjs';
import { search, verifyCitations } from '../retrieval/search.mjs';
import { renderFlagship } from '../runtime/index.mjs';
import {
  DirectionTraceError,
  hasRecordedDirectionAttestation,
  RENDER_RETRIEVAL_MODES,
  RENDER_RETRIEVAL_TOP_K_MAX,
  createDirectionTrace,
} from './trace.mjs';
const PLAN_KEYS = Object.freeze(['schemaVersion', 'queryId', 'mode', 'topK']);

function validatePlan(retrieval) {
  const errors = [];
  if (retrieval === null || typeof retrieval !== 'object' || Array.isArray(retrieval)) {
    return { errors: ['retrieval must be a plain object'] };
  }
  const expected = new Set(PLAN_KEYS);
  for (const key of PLAN_KEYS) if (!Object.hasOwn(retrieval, key)) errors.push(`retrieval.${key} is required`);
  for (const key of Object.keys(retrieval)) if (!expected.has(key)) errors.push(`retrieval.${key} is unexpected`);
  if (retrieval.schemaVersion !== 1) errors.push('retrieval.schemaVersion must equal 1');
  const query = QUERIES_ALL.find((candidate) => candidate.id === retrieval.queryId) ?? null;
  if (!query) errors.push(`retrieval.queryId is unknown: ${retrieval.queryId}`);
  if (query?.filters.allowSuperseded === true) {
    errors.push('retrieval.queryId widens eligibility to superseded directions and cannot render');
  }
  if (!RENDER_RETRIEVAL_MODES.includes(retrieval.mode)) {
    errors.push(`retrieval.mode must be one of ${RENDER_RETRIEVAL_MODES.join(', ')}`);
  }
  if (query && RENDER_RETRIEVAL_MODES.includes(retrieval.mode)
      && !hasRecordedDirectionAttestation(query.id, retrieval.mode)) {
    errors.push('retrieval query and mode do not have a recorded render attestation');
  }
  if (!Number.isInteger(retrieval.topK)
      || retrieval.topK < 1
      || retrieval.topK > RENDER_RETRIEVAL_TOP_K_MAX) {
    errors.push(`retrieval.topK must be an integer from 1 to ${RENDER_RETRIEVAL_TOP_K_MAX}`);
  }
  return { errors, query };
}

/**
 * Recorded semantic retrieval -> verified citations -> deterministic renderer.
 * The only model output is the checked-in vector fixture; this function makes
 * no network or provider call and has no clock or randomness input.
 */
export function renderRetrievedFlagship({ brief, contract, retrieval } = {}) {
  const plan = validatePlan(retrieval);
  if (plan.errors.length) throw new DirectionTraceError(plan.errors);

  const fixture = loadFixture();
  const response = search({
    text: plan.query.text,
    filters: plan.query.filters,
    mode: retrieval.mode,
    queryVector: fixture.queries.get(plan.query.id),
    documentVectors: fixture.documents,
    topK: retrieval.topK,
  });
  verifyCitations(response);
  const directionTrace = createDirectionTrace({
    query: plan.query,
    response,
    fixture,
    mode: retrieval.mode,
    topK: retrieval.topK,
  });
  return renderFlagship({ brief, contract, directionTrace });
}

export {
  DirectionTraceError,
  FLAGSHIP_DIRECTION_TRACE_KIND,
  FLAGSHIP_DIRECTION_TRACE_SCHEMA_VERSION,
  FLAGSHIP_PIPELINE_ID,
  RENDER_RETRIEVAL_MODES,
  RENDER_RETRIEVAL_TOP_K_MAX,
  assertDirectionTrace,
  createDirectionTrace,
  validateDirectionTrace,
} from './trace.mjs';
