import {
  deepFreeze,
  hashJson,
  isPlainObject,
  sameJson,
  sha256Bytes,
} from '../runtime/canonical.mjs';
import { CORPUS, CORPUS_BY_ID, documentText } from '../retrieval/corpus.mjs';
import { selectEligible } from '../retrieval/eligibility.mjs';
import { citationSpan, tokenize } from '../retrieval/lexical.mjs';
import {
  FIXTURE_ID,
  corpusDigest,
  documentDigest,
  queryDigest,
} from '../retrieval/fixture.mjs';
import { QUERIES_ALL } from '../retrieval/queries.mjs';

export const FLAGSHIP_DIRECTION_TRACE_KIND = 'flagship-direction-trace';
export const FLAGSHIP_DIRECTION_TRACE_SCHEMA_VERSION = 1;
export const FLAGSHIP_PIPELINE_ID = 'kannon-retrieval-to-render-v1';
export const RENDER_RETRIEVAL_MODES = Object.freeze(['semantic']);
export const RENDER_RETRIEVAL_TOP_K_MAX = 5;

// These two render plans are the only retrieval results permitted to cross the
// public renderer boundary. The attestation is derived from the checked-in
// vector fixture and verified again by the public happy-path tests. Keeping the
// expected file digest, full-order digest, and top-five prefix in this pure
// module lets renderFlagship validate a trace without filesystem authority.
const RECORDED_FIXTURE_FILE_SHA256 = 'a306c490afd13d19d0f7637531459e0446e6de45a929bcf07e5779efdc1708d0';
const RENDER_RANKING_ATTESTATIONS = Object.freeze({
  'q-08': Object.freeze({
    semantic: Object.freeze({
      rankedIdsSha256: 'a12ef9119f86c14688503451d0b7ac3a95d9579eb9cb488b3cbd8ccc600e981a',
      topIds: Object.freeze(['dd-008', 'dd-001', 'dd-015', 'dd-007', 'dd-002']),
    }),
  }),
  'q-20': Object.freeze({
    semantic: Object.freeze({
      rankedIdsSha256: 'ce2ff2cb91b7f05e903b3d8dbdb832a08ef898f7d0a5f0213913e840f3bbb23e',
      topIds: Object.freeze(['dd-001', 'dd-007', 'dd-010', 'dd-008', 'dd-012']),
    }),
  }),
});

const SHA256_PATTERN = /^[a-f0-9]{64}$/;
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TRACE_KEYS = Object.freeze([
  'schemaVersion',
  'kind',
  'pipelineId',
  'fixture',
  'query',
  'selection',
  'directions',
  'traceSha256',
]);
const FIXTURE_KEYS = Object.freeze([
  'id', 'fileSha256', 'corpusSha256', 'querySha256',
]);
const QUERY_KEYS = Object.freeze([
  'id', 'inputSha256', 'filters', 'mode', 'topK',
]);
const SELECTION_KEYS = Object.freeze([
  'considered',
  'eligibleIdsSha256',
  'rejectedSha256',
  'rankedIdsSha256',
  'selectedCount',
]);
const DIRECTION_KEYS = Object.freeze([
  'rank',
  'documentId',
  'title',
  'status',
  'authority',
  'documentSha256',
  'citation',
]);
const CITATION_KEYS = Object.freeze([
  'documentId',
  'documentSha256',
  'charStart',
  'charEnd',
  'quote',
  'quoteSha256',
]);

export class DirectionTraceError extends Error {
  constructor(errors) {
    const unique = [...new Set(errors)];
    super(`BLOCKED_DIRECTION_TRACE:\n- ${unique.join('\n- ')}`);
    this.name = 'DirectionTraceError';
    this.code = 'BLOCKED_DIRECTION_TRACE';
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

function sha256(value, label, errors) {
  if (typeof value !== 'string' || !SHA256_PATTERN.test(value)) {
    errors.push(`${label} must be a lowercase SHA-256 digest`);
  }
}

function traceCore(trace) {
  return {
    schemaVersion: trace.schemaVersion,
    kind: trace.kind,
    pipelineId: trace.pipelineId,
    fixture: trace.fixture,
    query: trace.query,
    selection: trace.selection,
    directions: trace.directions,
  };
}

function queryRecord(query) {
  return {
    id: query.id,
    text: query.text,
    filters: query.filters,
  };
}

function attestationFor(queryId, mode) {
  return RENDER_RANKING_ATTESTATIONS[queryId]?.[mode] ?? null;
}

export function hasRecordedDirectionAttestation(queryId, mode) {
  return attestationFor(queryId, mode) !== null;
}

/** Build the immutable trace from a response already produced by search(). */
export function createDirectionTrace({ query, response, fixture, mode, topK } = {}) {
  if (!query || !QUERIES_ALL.some((candidate) => candidate.id === query.id)) {
    throw new DirectionTraceError(['query must be one of the checked-in retrieval queries']);
  }
  if (!RENDER_RETRIEVAL_MODES.includes(mode)) {
    throw new DirectionTraceError([`render mode must be one of ${RENDER_RETRIEVAL_MODES.join(', ')}`]);
  }
  if (!Number.isInteger(topK) || topK < 1 || topK > RENDER_RETRIEVAL_TOP_K_MAX) {
    throw new DirectionTraceError([`topK must be an integer from 1 to ${RENDER_RETRIEVAL_TOP_K_MAX}`]);
  }
  if (query.filters.allowSuperseded === true) {
    throw new DirectionTraceError(['render queries may not widen eligibility to superseded directions']);
  }
  const attestation = attestationFor(query.id, mode);
  if (!attestation) {
    throw new DirectionTraceError(['query and mode do not have a recorded render attestation']);
  }
  if (!response
      || response.mode !== mode
      || response.query !== query.text
      || !sameJson(response.filters, query.filters)) {
    throw new DirectionTraceError(['retrieval response does not match the requested query and mode']);
  }

  const expectedSelection = selectEligible(query.filters);
  if (!sameJson(response.eligible_ids, expectedSelection.eligible_ids)
      || !sameJson(response.rejected, expectedSelection.rejected)
      || response.considered !== expectedSelection.considered) {
    throw new DirectionTraceError(['retrieval response bypassed deterministic eligibility']);
  }
  const rankedIds = [...(response.ranked_ids ?? [])];
  if (rankedIds.length !== expectedSelection.eligible_ids.length
      || new Set(rankedIds).size !== rankedIds.length
      || !sameJson([...rankedIds].sort(), [...expectedSelection.eligible_ids].sort())) {
    throw new DirectionTraceError(['retrieval ranking is not a permutation of the eligible set']);
  }
  const returnedIds = (response.results ?? []).map((result) => result.document_id);
  if (!sameJson(returnedIds, rankedIds.slice(0, returnedIds.length))) {
    throw new DirectionTraceError(['retrieval results are not the ranked prefix']);
  }
  if (!fixture?.meta || fixture.meta.fixture_id !== FIXTURE_ID
      || fixture.file_sha256 !== RECORDED_FIXTURE_FILE_SHA256) {
    throw new DirectionTraceError(['recorded retrieval fixture metadata is missing or stale']);
  }
  if (hashJson(rankedIds) !== attestation.rankedIdsSha256) {
    throw new DirectionTraceError(['retrieval ranking differs from the recorded render attestation']);
  }
  const expectedReturnedIds = attestation.topIds.slice(0, topK);
  if (!sameJson(returnedIds, expectedReturnedIds)) {
    throw new DirectionTraceError(['retrieval results differ from the recorded top-k prefix']);
  }

  const directions = response.results.slice(0, topK).map((result, index) => ({
    rank: index + 1,
    documentId: result.document_id,
    title: result.title,
    status: result.status,
    authority: result.authority,
    documentSha256: result.citation.document_sha256,
    citation: {
      documentId: result.citation.document_id,
      documentSha256: result.citation.document_sha256,
      charStart: result.citation.char_start,
      charEnd: result.citation.char_end,
      quote: result.citation.quote,
      quoteSha256: sha256Bytes(result.citation.quote),
    },
  }));
  const core = {
    schemaVersion: FLAGSHIP_DIRECTION_TRACE_SCHEMA_VERSION,
    kind: FLAGSHIP_DIRECTION_TRACE_KIND,
    pipelineId: FLAGSHIP_PIPELINE_ID,
    fixture: {
      id: FIXTURE_ID,
      fileSha256: fixture.file_sha256,
      corpusSha256: corpusDigest(),
      querySha256: queryDigest(),
    },
    query: {
      id: query.id,
      inputSha256: hashJson(queryRecord(query)),
      filters: { ...query.filters },
      mode,
      topK,
    },
    selection: {
      considered: response.considered,
      eligibleIdsSha256: hashJson([...response.eligible_ids]),
      rejectedSha256: hashJson([...response.rejected]),
      rankedIdsSha256: hashJson([...response.ranked_ids]),
      selectedCount: directions.length,
    },
    directions,
  };
  const trace = { ...core, traceSha256: hashJson(core) };
  const verdict = validateDirectionTrace(trace);
  if (!verdict.ok) throw new DirectionTraceError(verdict.errors);
  return deepFreeze(trace);
}

/**
 * Validate every authority-bearing trace field against the authored corpus.
 * This is intentionally independent of similarity scores: eligibility is
 * deterministic, while ranking is allowed only to choose an order inside it.
 */
export function validateDirectionTrace(trace) {
  const errors = [];
  try {
    if (!exactKeys(trace, TRACE_KEYS, 'directionTrace', errors)) {
      return deepFreeze({ ok: false, errors: [...new Set(errors)] });
    }
    if (trace.schemaVersion !== FLAGSHIP_DIRECTION_TRACE_SCHEMA_VERSION) {
      errors.push(`directionTrace.schemaVersion must equal ${FLAGSHIP_DIRECTION_TRACE_SCHEMA_VERSION}`);
    }
    if (trace.kind !== FLAGSHIP_DIRECTION_TRACE_KIND) {
      errors.push(`directionTrace.kind must equal ${FLAGSHIP_DIRECTION_TRACE_KIND}`);
    }
    if (trace.pipelineId !== FLAGSHIP_PIPELINE_ID) {
      errors.push(`directionTrace.pipelineId must equal ${FLAGSHIP_PIPELINE_ID}`);
    }

    if (exactKeys(trace.fixture, FIXTURE_KEYS, 'directionTrace.fixture', errors)) {
      if (trace.fixture.id !== FIXTURE_ID) errors.push(`directionTrace.fixture.id must equal ${FIXTURE_ID}`);
      if (trace.fixture.fileSha256 !== RECORDED_FIXTURE_FILE_SHA256) {
        errors.push('directionTrace.fixture.fileSha256 differs from the recorded fixture');
      }
      if (trace.fixture.corpusSha256 !== corpusDigest()) {
        errors.push('directionTrace.fixture.corpusSha256 differs from the authored corpus');
      }
      if (trace.fixture.querySha256 !== queryDigest()) {
        errors.push('directionTrace.fixture.querySha256 differs from the checked-in query set');
      }
    }

    let query = null;
    let attestation = null;
    if (exactKeys(trace.query, QUERY_KEYS, 'directionTrace.query', errors)) {
      query = QUERIES_ALL.find((candidate) => candidate.id === trace.query.id) ?? null;
      if (!query) errors.push(`directionTrace.query.id is unknown: ${trace.query.id}`);
      if (!RENDER_RETRIEVAL_MODES.includes(trace.query.mode)) {
        errors.push(`directionTrace.query.mode must be one of ${RENDER_RETRIEVAL_MODES.join(', ')}`);
      }
      if (!Number.isInteger(trace.query.topK)
          || trace.query.topK < 1
          || trace.query.topK > RENDER_RETRIEVAL_TOP_K_MAX) {
        errors.push(`directionTrace.query.topK must be an integer from 1 to ${RENDER_RETRIEVAL_TOP_K_MAX}`);
      }
      if (trace.query.filters?.allowSuperseded === true) {
        errors.push('directionTrace may not widen eligibility to superseded directions');
      }
      if (query) {
        if (!sameJson(trace.query.filters, query.filters)) {
          errors.push('directionTrace.query.filters differ from the checked-in query');
        }
        if (trace.query.inputSha256 !== hashJson(queryRecord(query))) {
          errors.push('directionTrace.query.inputSha256 is stale');
        }
        attestation = attestationFor(query.id, trace.query.mode);
        if (!attestation) {
          errors.push('directionTrace query and mode do not have a recorded render attestation');
        }
      }
    }

    let selection = null;
    if (query) {
      try { selection = selectEligible(query.filters); }
      catch (error) { errors.push(`directionTrace eligibility failed: ${error.message}`); }
    }
    if (exactKeys(trace.selection, SELECTION_KEYS, 'directionTrace.selection', errors) && selection) {
      if (trace.selection.considered !== CORPUS.length) {
        errors.push(`directionTrace.selection.considered must equal ${CORPUS.length}`);
      }
      if (trace.selection.eligibleIdsSha256 !== hashJson([...selection.eligible_ids])) {
        errors.push('directionTrace.selection.eligibleIdsSha256 is stale');
      }
      if (trace.selection.rejectedSha256 !== hashJson([...selection.rejected])) {
        errors.push('directionTrace.selection.rejectedSha256 is stale');
      }
      if (attestation && trace.selection.rankedIdsSha256 !== attestation.rankedIdsSha256) {
        errors.push('directionTrace.selection.rankedIdsSha256 differs from the recorded ranking');
      }
      const expectedSelectedCount = Math.min(trace.query?.topK ?? 0, selection.eligible_ids.length);
      if (trace.selection.selectedCount !== expectedSelectedCount) {
        errors.push('directionTrace.selection.selectedCount differs from the recorded top-k bound');
      }
    }

    if (!Array.isArray(trace.directions)) {
      errors.push('directionTrace.directions must be an array');
    } else {
      if (trace.directions.length !== trace.selection?.selectedCount) {
        errors.push('directionTrace.directions length differs from selectedCount');
      }
      if (attestation) {
        const actualIds = trace.directions.map((direction) => direction?.documentId);
        const expectedIds = attestation.topIds.slice(0, trace.selection?.selectedCount ?? 0);
        if (!sameJson(actualIds, expectedIds)) {
          errors.push('directionTrace.directions differ from the recorded top-k prefix');
        }
      }
      const seen = new Set();
      for (const [index, direction] of trace.directions.entries()) {
        const label = `directionTrace.directions[${index}]`;
        if (!exactKeys(direction, DIRECTION_KEYS, label, errors)) continue;
        if (direction.rank !== index + 1) errors.push(`${label}.rank must preserve retrieval order`);
        if (typeof direction.documentId !== 'string' || !ID_PATTERN.test(direction.documentId)) {
          errors.push(`${label}.documentId must be a stable lowercase id`);
        }
        if (seen.has(direction.documentId)) errors.push(`${label}.documentId is duplicated`);
        seen.add(direction.documentId);
        const document = CORPUS_BY_ID.get(direction.documentId);
        if (!document) {
          errors.push(`${label}.documentId is unknown`);
          continue;
        }
        if (!selection?.eligible_ids.includes(document.id)) {
          errors.push(`${label} bypasses deterministic eligibility for ${document.id}`);
        }
        if (document.status !== 'active' || direction.status !== 'active') {
          errors.push(`${label} may contain only active directions`);
        }
        if (direction.title !== document.title
            || direction.authority !== document.authority
            || direction.documentSha256 !== documentDigest(document)) {
          errors.push(`${label} differs from the authored direction record`);
        }
        sha256(direction.documentSha256, `${label}.documentSha256`, errors);

        if (exactKeys(direction.citation, CITATION_KEYS, `${label}.citation`, errors)) {
          const citation = direction.citation;
          if (citation.documentId !== document.id
              || citation.documentSha256 !== documentDigest(document)) {
            errors.push(`${label}.citation is not bound to ${document.id}`);
          }
          const source = documentText(document);
          if (!Number.isInteger(citation.charStart)
              || !Number.isInteger(citation.charEnd)
              || citation.charStart < 0
              || citation.charEnd > source.length
              || citation.charStart >= citation.charEnd) {
            errors.push(`${label}.citation span is out of range`);
          } else if (source.slice(citation.charStart, citation.charEnd) !== citation.quote) {
            errors.push(`${label}.citation quote is not an exact source substring`);
          }
          if (query) {
            const expectedSpan = citationSpan(document, tokenize(query.text));
            const expectedQuote = source.slice(expectedSpan.start, expectedSpan.end);
            if (citation.charStart !== expectedSpan.start
                || citation.charEnd !== expectedSpan.end
                || citation.quote !== expectedQuote) {
              errors.push(`${label}.citation differs from the recorded query citation`);
            }
          }
          if (typeof citation.quote !== 'string' || citation.quote.length > 720) {
            errors.push(`${label}.citation quote exceeds its text bound`);
          }
          if (citation.quoteSha256 !== sha256Bytes(citation.quote ?? '')) {
            errors.push(`${label}.citation.quoteSha256 is stale`);
          }
        }
      }
    }

    sha256(trace.traceSha256, 'directionTrace.traceSha256', errors);
    if (trace.traceSha256 !== hashJson(traceCore(trace))) {
      errors.push('directionTrace.traceSha256 does not bind the exact trace');
    }
  } catch (error) {
    errors.push(`directionTrace validation could not complete: ${error.message}`);
  }
  return deepFreeze({ ok: errors.length === 0, errors: [...new Set(errors)] });
}

export function assertDirectionTrace(trace) {
  const verdict = validateDirectionTrace(trace);
  if (!verdict.ok) throw new DirectionTraceError(verdict.errors);
  return trace;
}
