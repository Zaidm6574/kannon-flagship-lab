# What this changes

<!-- One or two sentences. If it changes what a visitor sees, say so plainly. -->

## Classification

- [ ] Visible change (a visitor would notice)
- [ ] Invisible change (tooling, tests, docs, refactor)

<!-- Do not present an invisible change as visible progress. -->

## Commands run

<!-- Paste unedited output, not a summary. -->

```text
node scripts/build-demo.mjs --check
node --test tests/demo-build.test.mjs tests/demo-page.test.mjs tests/quality-gate.test.mjs tests/runtime-motion.test.mjs tests/runtime-renderer.test.mjs tests/consumer-example.test.mjs tests/consumer-fresh-copy.test.mjs
node scripts/smoke-clean-consumer.mjs
```

## Boundary checklist

- [ ] Every new file is listed in `PUBLIC-BOUNDARY.json` in ascending path order
- [ ] Every new test file is in the smoke's test list and `EXPECTED_TEST_COUNT` is updated
- [ ] No new dependency, remote font, analytics call, form, or network request
- [ ] The renderer still has no filesystem, network, clock, randomness, or shell authority
- [ ] The h1, primary action, disclosure, proof ledger, and chapter facts are still in the served HTML
- [ ] Reduced motion still settles to the final composition
- [ ] `docs/` was rebuilt if the renderer or the demo brief changed

## Evidence checklist

- [ ] Every result stated here was observed; nothing unrun is described as verified
- [ ] No customer, user, contributor, testimonial, review, download, or adoption claim was added
- [ ] Measurements name the exact artifact and digest they were taken against
- [ ] Nothing here claims taste approval or release authority

## Anything left pending

<!-- Name it. Pending is an acceptable state; a silent gap is not. -->
