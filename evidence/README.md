# Evidence boundary

This directory records lineage without exporting the private evidence corpus.
It separates two subjects that must not be conflated:

1. the exact v27 synthetic canary produced in the source project; and
2. the fictional Pages demo built by this public extraction.

## Source subject

The source reference is commit
`bd471436694792102fa86b038bcfa8392248614b`. Its completion receipt has file
SHA-256 `4b9230eb2c98ee6c66e23a7d55a918b88fae8d4f43fc578af64f3a3964323f12`.

That receipt reports a `not_rejected` browser/motion machine floor for the v27
Northline Air synthetic canary: 12/12 browser cases, 8/8 motion cases, and no
reported failures. It also records native no-JavaScript H1/CTA visibility,
finite/reduced motion checks, and exact subject binding.

These facts remain historical source evidence. This extraction does not include
the private replay reports, source site tree, generated canary media, or
filmstrip images, and cannot independently replay those source claims.

## Public-demo subject

The public demo has a different fictional identity, copy, vector artwork, and
bundle manifest. Its focused tests verify the exported renderer interface,
deterministic bytes, path safety, source-visible H1/CTA/disclosure, local-only
assets, and reduced-motion contract. They do not inherit source-v27 performance
numbers.

## Authority boundary

Automation may reject a build for a violated contract. It cannot approve taste,
authorize a release, establish production readiness, certify accessibility, or
claim an external outcome. For both subjects:

- human taste is pending;
- no award is claimed;
- no customer, review, conversion, adoption, or revenue is claimed;
- field LCP/INP/CLS is unmeasured here;
- physical-device coverage is not claimed here; and
- a local lab result is not a field/RUM measurement.

The complete structured statement is
[`source-v27-summary.json`](./source-v27-summary.json).
