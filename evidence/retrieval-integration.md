# Retrieval lane — integration snippet

A public, synthetic semantic-retrieval lane over eighteen invented design
directions. It answers one question: can an embedding model help rank results
without ever being allowed to decide which results exist?

The machine-readable record is [`retrieval-lane.json`](./retrieval-lane.json).
The recorded vectors are in
[`../fixtures/retrieval/design-directions.v1.json`](../fixtures/retrieval/design-directions.v1.json).

## The contract

```text
1. deterministic eligibility   ->  the candidate set        (authored facets only)
2. ranking                     ->  a permutation of it      (lexical | semantic | hybrid)
3. citation binding            ->  exact offsets + digest   (byte-identical quotes)
```

Step 2 may only permute. `assertReorderingOnly` runs on every call, not only in
tests, and throws if a ranking adds a document, drops one, duplicates one, or
reports a `status`, `authority`, `surface`, `motion_tier`, or `contrast_floor`
that differs from the authored corpus. A withdrawn document handed the query
vector itself — the highest cosine obtainable — still does not appear.

## Use it

The product seam is one call:

```js
import { renderRetrievedFlagship } from './packages/pipeline/index.mjs';

const bundle = renderRetrievedFlagship({ brief, contract, retrieval });
console.log(bundle.manifest.directionTrace.directions);
```

The retrieval plan identifies a checked-in query, mode, and bounded `topK`.
Eligibility runs before ranking; exact citations and selected direction IDs are
then bound into `directionTrace`, the input digest, the output manifest, and a
visible HTML summary. A withdrawn or superseded record, or a citation whose
bytes no longer match its source, fails before rendering. The trace explains
which evidence crossed the boundary; it does not translate arbitrary prose
into CSS.

The lower-level retrieval API remains directly inspectable:

```js
import {
  loadFixture, search, selectEligible, verifyCitations,
} from './packages/retrieval/index.mjs';

// Recorded vectors. This reads one local file and opens no socket.
const fixture = loadFixture();

// 1. Deterministic first. Inspect the candidate set before any ranking runs.
const eligibility = selectEligible({ surface: 'product-dashboard', minContrastFloor: 'wcag-aaa' });
console.log(eligibility.eligible_ids);   // what may be returned
console.log(eligibility.rejected);       // [{ id, rule }] — why the rest may not

// 2. Rank. Semantic mode requires a recorded query vector; there is no
//    live-embedding fallback, so an offline run cannot silently degrade.
const response = search({
  text: 'strictest measured contrast guidance for dashboards',
  filters: { minContrastFloor: 'wcag-aaa' },
  mode: 'semantic',
  queryVector: fixture.queries.get('q-18'),
  documentVectors: fixture.documents,
  topK: 5,
});

// 3. Every result quotes its source by exact offset and digest.
verifyCitations(response);
for (const result of response.results) {
  console.log(result.rank, result.document_id, result.authority);
  console.log(result.citation.char_start, result.citation.char_end);
  console.log(result.citation.quote);          // byte-identical substring
  console.log(result.citation.document_sha256);
}
```

`mode` is `lexical`, `semantic`, or `hybrid`. The lexical baseline is Okapi
BM25 with a fixed stopword list and no stemming; it needs no fixture and no
model, so the lane always has a working answer. Hybrid is reciprocal-rank
fusion over the two orderings.

## Verify it, offline

```bash
node --test tests/retrieval-fixture.test.mjs tests/retrieval-invariants.test.mjs \
             tests/retrieval-metrics.test.mjs tests/retrieval-mutation.test.mjs
node scripts/build-retrieval-fixture.mjs          # check mode; makes no model call
```

The default script path is offline. One of the tests reruns it in a child
process with `globalThis.fetch` replaced by a throwing stub, so "no model call
in verify" is asserted rather than asserted-in-prose.

Regeneration is opt-in and loopback-only:

```bash
node scripts/build-retrieval-fixture.mjs --execute
```

That is the only command in this lane that contacts a model, it refuses any
non-loopback host, and it rewrites both the fixture and the evidence record.

## Recorded numbers

Eighteen documents, twenty-two authored queries, k = 5, cosine over stored
256-dimension vectors.

| Lane | recall@5 | nDCG@5 | MRR |
| --- | --- | --- | --- |
| lexical BM25 | 0.879 | 0.852 | 0.877 |
| semantic | 0.985 | 0.963 | 0.977 |
| hybrid (RRF) | 0.970 | 0.922 | 0.932 |

Split by query kind:

| Subset | lexical recall@5 | semantic recall@5 |
| --- | --- | --- |
| 20 non-seeded authored queries | 0.967 | 0.983 |
| 2 **seeded** queries | 0.000 | 1.000 |

The seeded pair (`q-10`, `q-22`) is constructed, not discovered. Neither query
shares a single content token with any document in the corpus, so every BM25
score is exactly zero and the lexical ordering collapses to the document-id
tie-break. They demonstrate that the semantic lane *can* recover a case term
matching cannot reach. They are not evidence of how often that happens on real
material, and the headline averages above are pulled down for the lexical lane
by exactly those two constructed cases. The twenty non-seeded authored queries are the
honest comparison, and there the gap is small.

## Model and storage

| Field | Value |
| --- | --- |
| Model | `qwen3-embedding:8b` |
| Local model id | `64b933495768` |
| Architecture | qwen3 |
| Quantization | Q4_K_M |
| Native dimensions | 4096 |
| Stored dimensions | 256 (leading prefix, renormalized) |
| License | Apache-2.0, per the official model card |
| Encoding | base64 little-endian float32, ~61 KB total |

Truncation was checked rather than assumed: at 4096 dimensions semantic
recall@5 is 0.985 and nDCG@5 is 0.963; at 256 the same figures are 0.985 and
0.963, with 0.945 top-5 set agreement between the two widths. The 4096 side is
a generation-time observation and is not stored, so it cannot be re-derived
offline — only by rerunning with `--execute` against the same local model.

## Limits

- The corpus, the queries, and the gold labels are synthetic and were written
  by the same author. Every number here is a self-consistency measurement of an
  authored benchmark, not an estimate of real-world retrieval quality.
- Eighteen documents cannot characterize behaviour at scale. Absolute figures
  do not transfer to a larger or noisier collection.
- Gold labels are author-assigned by construction. They are not independent
  human annotation and no inter-rater agreement exists.
- The embedding call itself is not guaranteed bit-identical across runs, hosts,
  or model reinstalls. Only the recorded fixture is reproducible; everything
  downstream of it is deterministic.
- No latency, throughput, cost, or production-traffic figure is claimed.
- Automation in this lane can reject a candidate. It cannot approve taste,
  authorize a release, or promote a document's authority. Human taste is
  pending.
