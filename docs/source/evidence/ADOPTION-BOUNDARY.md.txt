# Adoption boundary

**External adoption of this repository is pending.** Nobody outside the author
is known to have used it. This file exists so that the absence stays legible
instead of being implied away by polish, examples, or a passing test suite.

## What is claimed

- The public pipeline renders more than one subject. Two synthetic fixtures
  from different trades, with different copy, composition, palettes, and
  retrieval plans, build through the same
  `renderRetrievedFlagship({ brief, contract, retrieval })` export.
- A copy containing only documented files builds both examples with no install
  step, no neighbouring directory, and no inherited environment. Static source
  checks reject undocumented executable network paths; the recorded-vector
  check is offline, and only an explicit regeneration command can contact a
  loopback model. This is not packet-level network observation. See
  [`../scripts/smoke-clean-consumer.mjs`](../scripts/smoke-clean-consumer.mjs).
- The build is deterministic on the machine that ran it, and every emitted file
  is bound to a byte count and a SHA-256 digest in its manifest.

## What is not claimed

| Not claimed | Status |
| --- | --- |
| An external person, team, or company using this | Pending; none known |
| Installs, downloads, dependents, or package-registry use | None; this is not published as a package |
| A site built with this and served to the public | None |
| A contributor other than the author | None |
| A review, testimonial, rating, or endorsement | None |
| Conversion, revenue, engagement, or field performance | Never measured |
| Accessibility conformance certification | Not certified; only bounded machine checks run |
| Human taste approval | Pending; the author is the final visual gate |

Passing checks are a software result. They are not a user, not a customer, and
not an approval.

## What future evidence would count

Each row below is the smallest artifact that would let the corresponding claim
move from pending to supported. Anything less stays pending.

| Claim | Evidence that would count | Where it would be recorded |
| --- | --- | --- |
| Someone else can run this | An issue filed from the reproduction template by a person who is not the author, containing their operating system, Node version, the exact command, and its unedited output | A dated entry in this file linking the issue number |
| Someone else built a different site with it | A third brief authored by someone else, plus the `demo.manifest.json` their build produced, reproducible from their brief on a second machine | A dated entry naming the author of the brief and the input digest |
| The lab is used, not just cloned | A repository, branch, or site by an unaffiliated author that imports this runtime, identified by a durable reference | A dated entry naming the project and what it uses |
| Adoption at any scale | A count that comes from a system neither the author nor this repository controls, quoted with its source and date | A dated entry quoting the exact number and its source |
| Accessibility beyond the machine floor | An audit performed by a person against a named standard, listing method, tools, and findings | A separate audit record, referenced from here |
| Taste approved | The author's explicit approval of the exact published artifact, recorded by the author | The human gate, never a test result |

Rules for every future entry:

- Observed or pending. A record with no observation attached is `pending`; it is
  never `verified`. An empty result is not a passing result.
- The subject is exact. Evidence attaches to the artifact, digest, and date it
  was observed against, and does not transfer to a later build by resemblance.
- Automation cannot promote a row here. Machine checks in this repository are
  reject-only: they can disqualify an artifact, and they cannot invent a user,
  approve taste, or authorize a release.
- No inference from silence. Traffic, stars, forks, or clone counts are not
  adoption, and are not recorded as such.

## Current record

| Date | Claim | Status | Evidence |
| --- | --- | --- | --- |
| — | External adoption | Pending | None observed |
| — | External reproduction | Pending | None observed |
| — | External contribution | Pending | None observed |
| — | Human taste approval | Pending | Author gate not recorded |

The table is intentionally empty of results. If it is still empty, nothing has
been observed yet.
