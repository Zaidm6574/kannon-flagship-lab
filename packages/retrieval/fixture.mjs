// Recorded-fixture loading, input digests, and fail-closed validation.
//
// The fixture is the only place a model result enters this repository. It is
// recorded, not live: `verify` never calls a model. If the corpus or the query
// set changes, the digests below stop matching and the fixture is rejected
// rather than silently reused.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CORPUS, documentText } from './corpus.mjs';
import { QUERIES_ALL, QUERY_INSTRUCTION, queryText } from './queries.mjs';
import { decodeVector } from './vectors.mjs';

export const FIXTURE_SCHEMA_VERSION = 1;
export const FIXTURE_ID = 'design-directions-v1';
export const STORED_DIMENSIONS = 256;
export const FULL_DIMENSIONS = 4096;

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** Repository-relative location of the recorded fixture. */
export const FIXTURE_RELATIVE_PATH = 'fixtures/retrieval/design-directions.v1.json';

export function fixtureAbsolutePath() {
  return path.resolve(HERE, '..', '..', 'fixtures', 'retrieval', 'design-directions.v1.json');
}

const sha256 = (value) => createHash('sha256').update(value).digest('hex');

/** Field separator. No id, facet slug, hex digest, or filter encoding contains it. */
const FIELD_SEPARATOR = '|';

/**
 * Digest of the exact corpus the model saw, including the facet fields the
 * eligibility layer reads. Any edit to text or facets changes this value.
 */
export function corpusDigest(corpus = CORPUS) {
  const records = corpus.map((document) => [
    document.id,
    document.surface,
    document.motion_tier,
    document.status,
    document.contrast_floor,
    document.authority,
    sha256(documentText(document)),
  ].join(FIELD_SEPARATOR));
  return sha256(`${records.join('\n')}\n`);
}

/** Digest of the query set, including filters, gold labels, and the instruction prefix. */
export function queryDigest(queries = QUERIES_ALL) {
  const records = queries.map((query) => [
    query.id,
    sha256(queryText(query)),
    JSON.stringify(query.filters, Object.keys(query.filters).sort()),
    [...query.gold].join(','),
    String(query.seeded),
  ].join(FIELD_SEPARATOR));
  return sha256(`${QUERY_INSTRUCTION}\n${records.join('\n')}\n`);
}

/** Per-document text digest, used for exact citation binding in results. */
export function documentDigest(document) {
  return sha256(documentText(document));
}

function assertShape(fixture) {
  const issues = [];
  if (fixture.schema_version !== FIXTURE_SCHEMA_VERSION) issues.push('schema_version mismatch');
  if (fixture.fixture_id !== FIXTURE_ID) issues.push('fixture_id mismatch');
  if (fixture.model?.stored_dimensions !== STORED_DIMENSIONS) issues.push('stored_dimensions mismatch');
  if (fixture.model?.full_dimensions !== FULL_DIMENSIONS) issues.push('full_dimensions mismatch');
  if (fixture.inputs?.corpus_digest_sha256 !== corpusDigest()) issues.push('corpus digest mismatch: the fixture does not describe this corpus');
  if (fixture.inputs?.query_digest_sha256 !== queryDigest()) issues.push('query digest mismatch: the fixture does not describe this query set');
  if (fixture.inputs?.query_instruction !== QUERY_INSTRUCTION) issues.push('query instruction mismatch');
  if (fixture.encoding?.format !== 'base64-float32le') issues.push('unsupported vector encoding');
  for (const document of CORPUS) {
    if (typeof fixture.documents?.[document.id] !== 'string') issues.push(`missing document vector: ${document.id}`);
  }
  for (const query of QUERIES_ALL) {
    if (typeof fixture.queries?.[query.id] !== 'string') issues.push(`missing query vector: ${query.id}`);
  }
  const extraDocuments = Object.keys(fixture.documents ?? {}).filter((id) => !CORPUS.some((d) => d.id === id));
  for (const id of extraDocuments) issues.push(`fixture carries a vector for an unknown document: ${id}`);
  return issues;
}

/**
 * Parse and validate a fixture object. Throws on any mismatch; there is no
 * partial-trust mode. Returns decoded, frozen vector maps.
 */
export function loadFixtureObject(fixture) {
  const issues = assertShape(fixture);
  if (issues.length) throw new Error(`recorded fixture rejected:\n- ${issues.join('\n- ')}`);
  const documents = new Map();
  for (const document of CORPUS) {
    documents.set(document.id, decodeVector(fixture.documents[document.id], STORED_DIMENSIONS));
  }
  const queries = new Map();
  for (const query of QUERIES_ALL) {
    queries.set(query.id, decodeVector(fixture.queries[query.id], STORED_DIMENSIONS));
  }
  return {
    meta: fixture,
    dimensions: STORED_DIMENSIONS,
    documents,
    queries,
  };
}

/** Read, digest, and validate the checked-in fixture file. */
export function loadFixture(absolutePath = fixtureAbsolutePath()) {
  const bytes = readFileSync(absolutePath);
  const fixture = JSON.parse(bytes.toString('utf8'));
  const loaded = loadFixtureObject(fixture);
  return { ...loaded, file_sha256: sha256(bytes), byte_size: bytes.length };
}
