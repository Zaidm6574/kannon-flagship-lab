# Contributing

This is a small, deliberately bounded lab. The most useful contribution is a
reproduction report: run it on your machine and tell me what actually happened.
The second most useful is a third example brief that breaks an assumption.

## Before anything else

You need Node 20.10 or newer. That is the whole toolchain. There are no runtime
dependencies, no install step, no build server, no network access, and no
account.

```bash
node --version
node scripts/build-demo.mjs --check
node --test tests/demo-build.test.mjs tests/demo-page.test.mjs tests/quality-gate.test.mjs tests/runtime-motion.test.mjs tests/runtime-renderer.test.mjs tests/consumer-example.test.mjs tests/consumer-fresh-copy.test.mjs
node scripts/smoke-clean-consumer.mjs
```

`scripts/smoke-clean-consumer.mjs` is the one that matters for a stranger: it
copies the documented files into a scratch directory, drops your environment,
and builds both examples there. If that passes on your machine and you are not
the author, please say so in an issue. That report is currently the missing
evidence, as recorded in
[`evidence/ADOPTION-BOUNDARY.md`](evidence/ADOPTION-BOUNDARY.md).

## Reporting

- **Reproduction reports** use the reproduction issue template. Paste unedited
  command output, including the failure. A summary of a failure is much less
  useful than the failure.
- **Feedback and questions** use the feedback template. Disagreement about what
  the evidence supports is in scope and welcome.
- **Security-relevant findings** belong in a private report, not an issue.

## Changing code

1. **Read the boundary first.** `PUBLIC-BOUNDARY.json` is an explicit file
   allowlist. Any new file must be added to it, in ascending path order, or the
   verifier rejects the tree. Adding a file without documenting it is the most
   common way to break the build.
2. **Keep the renderer pure.** `packages/runtime/` has no filesystem, network,
   clock, randomness, shell, or approval authority. Identical inputs must
   produce identical bytes; the renderer double-renders and rejects drift.
3. **Change data before you change code.** Most visible behavior lives in the
   brief. If a change can be made in a brief, it should be.
4. **Keep the core readable without JavaScript.** The h1, the primary action,
   the disclosure, the proof ledger, and every chapter fact must be in the
   served HTML. Motion is an enhancement that settles.
5. **Add a test with the change,** and wire it into the smoke's file list in
   `scripts/smoke-clean-consumer.mjs`, updating `EXPECTED_TEST_COUNT`. Tests
   assert an exact test count, not merely zero failures, because a suite that
   collects nothing otherwise reads as a pass.

## Evidence rules

These are not style preferences. They are why the repository exists.

- **Observed or pending.** Never record a result that was not observed. An empty
  or unrun check is `pending`, never `verified`.
- **Automation is reject-only.** A green run can disqualify an artifact. It
  cannot approve taste, invent a user, claim an outcome, or authorize a release.
- **Subjects do not transfer.** Measurements belong to the exact artifact and
  digest they were taken against. A later build does not inherit them by
  resemblance.
- **No invented people.** Do not add a customer, testimonial, contributor,
  review, download count, or adoption claim. Every subject in this repository is
  fictional and labelled as such, in the fixture and on the rendered page.
- **Human taste is the final gate,** and it is the author's call. A pull request
  cannot claim it, and neither can a passing test.

## What is likely to be declined

- New runtime dependencies, remote fonts, analytics, forms, or any network call.
- Ambient or looping motion, or motion that hides first-screen content.
- Copy that implies use, popularity, endorsement, or a measured outcome.
- Files added outside the documented allowlist.

An extension walkthrough lives in
[`docs/extension-guide.html`](docs/extension-guide.html); the examples index is
in [`examples/README.md`](examples/README.md).
