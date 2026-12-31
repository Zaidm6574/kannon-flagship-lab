# Kannon Flagship Lab

Kannon turns a structured brief into a deterministic static site while keeping
the design-direction evidence attached to its source. Eligibility is decided
before ranking; selected directions and exact citations are bound into the
rendered HTML and manifest.

[Open the Kannon product page](./docs/) ·
[View Morrow & Pine](./docs/examples/morrow-pine-air/) ·
[View Harbor Line](./docs/examples/harbor-line-press/)

![Kannon's brief-to-evidence constraint pipeline](./docs/assets/constraint-press.svg)

## Try the whole public slice

Node 20.10+ is the only requirement. The generated demo has no runtime
dependencies, remote fonts, remote images, analytics, forms, or API calls.
Offline verification uses the checked-in vectors; the optional fixture
regenerator can call only a local loopback model endpoint when explicitly run
with `--execute`.

```bash
npm test
npm run build:check
npm run retrieval:check
npm run smoke:consumer
```

The clean-consumer smoke copies only the documented public files into a fresh
temporary workspace, removes the surrounding repository and inherited home,
builds the product page and both examples without an install, verifies their
file manifests, and reruns the exact 121-test public suite. Its source scan
rejects undocumented executable network paths; it is not a packet-level audit.

## Four things worth inspecting

### 1. A retrieval-to-render chain of custody

`renderRetrievedFlagship({ brief, contract, retrieval })` runs a checked-in,
attested semantic query, validates exact citations, and calls the same bounded
renderer with an immutable direction trace. The trace records the query,
eligible-set hashes, selected direction IDs, source digests, citation offsets,
and its own digest. A withdrawn or superseded direction cannot cross this seam.

```js
import { renderRetrievedFlagship } from './packages/pipeline/index.mjs';

const bundle = renderRetrievedFlagship({ brief, contract, retrieval });
bundle.manifest.directionTrace; // cited, eligibility-checked, digest-bound
```

This trace makes the selection inspectable; it does not claim that arbitrary
direction prose is automatically translated into CSS.

### 2. A small deterministic renderer

`renderFlagship({ brief, contract })` accepts data, validates the bounded
contract, and returns immutable HTML, CSS, JavaScript, and a content-hash
manifest. It has no filesystem, network, browser, package-manager, or release
authority.

```js
import { renderFlagship } from './packages/runtime/index.mjs';

const bundle = renderFlagship({ brief, contract });
// bundle.files: favicon.svg, index.html, styles.css, runtime.js
// bundle.manifest.files[path]: mediaType, byteSize, sha256
```

Both checked-in example sites are built through this interface. Their H1 and primary
CTA are native HTML, motion is finite and fail-open, and reduced-motion users
receive the same settled information.

### 3. Constraint-preserving semantic retrieval

The retrieval lane starts with deterministic eligibility. Semantic, lexical,
or hybrid ranking may reorder only the eligible documents; runtime assertions
reject any attempt to add, remove, or mutate that set.

The recorded fixture contains 18 synthetic design-direction documents and 22
authored synthetic queries. At `k=5`, the recorded 256-dimensional semantic
lane reached `0.985` recall and `0.963` nDCG, compared with `0.879` recall and
`0.852` nDCG for lexical ranking. Twenty non-seeded authored queries and two deliberately
seeded vocabulary-mismatch queries are reported separately so the seeded win
does not masquerade as non-seeded performance.

The embeddings were generated locally with Qwen3-Embedding-8B and stored as a
recorded fixture. Verification is offline and makes no model call. This is
semantic retrieval over a small authored benchmark; it does not generate
answers or assemble retrieved context into a generative response. It is not
production search or an independently labeled evaluation.

[Inspect the retrieval receipt](./evidence/retrieval-lane.json) ·
[Read the integration notes](./evidence/retrieval-integration.md)

### 4. A second subject, not a second screenshot

Morrow & Pine Air and Harbor Line Press use different industries, copy,
palettes, and compositions while importing the same public renderer. The fresh
consumer smoke checks that both build byte-for-byte from only the documented
files. The examples prove reuse across two synthetic inputs; they do not prove
outside adoption.

[Inspect the example inputs](./examples/) ·
[See the adoption boundary](./evidence/ADOPTION-BOUNDARY.md) ·
[Contribute](./CONTRIBUTING.md)

## Why I built it

A generated site can look polished while its authority is murky: content may be
invented, constraints can disappear during ranking, motion can hide the first
screen, and a green browser run can be mistaken for taste approval. Kannon
treats those as product-system failures rather than cleanup tasks.

This public lab is a deliberately narrow extraction from a larger private
design system. AI tools assisted implementation and critique. Zaid Martinez
defined the product constraints, made the integration and release decisions,
and is responsible for explaining and maintaining the result.

## Repository map

```text
packages/runtime/       deterministic data-only renderer
packages/pipeline/      retrieval-to-render trace boundary
packages/retrieval/     eligibility, lexical/semantic ranking, metrics
fixtures/               retrieval plans + recorded embedding fixture
examples/               independent second-subject build
docs/                   Kannon product page, two builds, extension guide
scripts/                builds, public verification, clean consumer smoke
tests/                  121 focused public tests + release-boundary test
evidence/               provenance, metrics, adoption and claim limits
```

## Status and limits

- Both showcased organizations, all copy, and all retrieval records are
  synthetic. No customer, review, conversion, or production outcome is claimed.
- External users, contributors, package consumers, and testimonials remain
  pending; none are known today.
- The extracted runtime is intentionally smaller than the private source system. Private
  client data, corpora, source, providers, pipelines, and operational systems
  are not included.
- The semantic lane retrieves cited records and binds them into render evidence. It does not generate copy or
  assemble retrieved context into a generative answer.
- The corpus, queries, and relevance labels share an author, so the metrics are
  a bounded self-consistency result—not an estimate of real-world search quality.
- Automated checks are reject-only. They do not certify accessibility, approve
  taste, authorize publication, or turn a synthetic example into adoption.
- Automated checks still do not approve human taste. Zaid accepted this exact
  artifact for the scoped public GitHub and Pages release; that release choice
  is not a general taste certification or an adoption claim.

Released under the [MIT License](./LICENSE). See [NOTICE](./NOTICE) for model,
asset, and evidence provenance.
