# Examples

Two synthetic examples, one interface. Both are fictional. Neither represents a
company, a customer, an order, or a measured outcome.

| Example | Trade | Chapters / scenes | Palette | Inputs |
| --- | --- | --- | --- | --- |
| Morrow & Pine Air | Fictional home-comfort service | 4 / 7 | Warm, pale ground with a rust action color | [`../evidence/demo-brief.json`](../evidence/demo-brief.json) |
| Harbor Line Press | Fictional letterpress studio | 5 / 8 | Deep, cool ground with a green action color | [`harbor-line-press/brief.json`](harbor-line-press/brief.json) |

Both run the identical contract (`kannon-flagship-public-contract-v1`),
retrieval-to-render boundary, and renderer (`kannon-flagship-public-runtime-v1`).
Nothing in those packages names either subject; tests also assert that no
display copy or color from one example appears in the other.

## Build them

The first example builds into its checked-in Pages subdirectory:

```bash
node scripts/build-demo.mjs           # write docs/examples/morrow-pine-air/
node scripts/build-demo.mjs --check   # verify it equals a fresh render
```

The repository build writes the second example to its Pages subdirectory:

```bash
node examples/harbor-line-press/build.mjs --out docs/examples/harbor-line-press
node examples/harbor-line-press/build.mjs --out docs/examples/harbor-line-press --check
```

Each build retrieves cited directions, binds that trace into the render,
renders twice, rejects byte drift between the two renders, verifies
every manifest digest, rejects unsafe or non-subpath-safe output paths, checks
that the h1, the primary action, the disclosure, and the proof ledger are in the
served HTML, and checks the reduced-motion contract. Then it writes.

## Add a third

Copy `harbor-line-press/brief.json`, change the words and colors, keep the
contract as it is, and point a build at it. The extension guide walks through
the bounds the validator enforces:
[`../docs/extension-guide.html`](../docs/extension-guide.html).

If the renderer rejects your brief, the error names every broken term at once,
prefixed `BLOCKED_FLAGSHIP_PUBLIC_RENDER`. That is the intended way to learn the
schema.

## What these examples do not prove

Two examples show the runtime generalizes across briefs. They show nothing about
anyone choosing to use it. External adoption is pending, and the evidence that
would change that is written down in
[`../evidence/ADOPTION-BOUNDARY.md`](../evidence/ADOPTION-BOUNDARY.md).
