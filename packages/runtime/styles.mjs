export function buildFlagshipStylesheet(palette, { interactiveTargetCssPx }) {
  return `:root {
  color-scheme: light;
  --fl-ground: ${palette.ground};
  --fl-paper: ${palette.paper};
  --fl-ink: ${palette.ink};
  --fl-muted: ${palette.muted};
  --fl-accent: ${palette.accent};
  --fl-accent-ink: ${palette.accentInk};
  --fl-line: color-mix(in srgb, var(--fl-ink) 20%, transparent);
  --fl-hairline: color-mix(in srgb, var(--fl-ink) 12%, transparent);
  --fl-display: ui-serif, Georgia, Cambria, "Times New Roman", serif;
  --fl-body: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --fl-meta: ui-monospace, SFMono-Regular, Consolas, monospace;
  --fl-gutter: clamp(1.25rem, 4.5vw, 4.5rem);
  --fl-measure: min(100%, 78rem);
  background: var(--fl-ground);
  color: var(--fl-ink);
  font-family: var(--fl-body);
  scroll-behavior: auto;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  overflow-x: clip;
  background: var(--fl-ground);
  color: var(--fl-ink);
  -webkit-font-smoothing: antialiased;
}

a {
  color: inherit;
}

:where(main, section)[id],
#main-content {
  scroll-margin-block-start: 7rem;
}

.fl-skip {
  position: fixed;
  z-index: 100;
  inset-block-start: -8rem;
  inset-inline-start: 1rem;
  display: inline-flex;
  align-items: center;
  min-block-size: ${interactiveTargetCssPx}px;
  padding: .75rem 1rem;
  border: 1px solid var(--fl-line);
  background: var(--fl-paper);
  color: var(--fl-ink);
}

.fl-skip:focus {
  inset-block-start: 1rem;
}

/* ---- masthead: fictional-demo disclosure, kept loud enough to read ------- */

.fl-disclosure {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: baseline;
  gap: .3rem 1.5rem;
  padding: .7rem var(--fl-gutter) .75rem;
  border-block-start: .2rem solid var(--fl-accent);
  background: var(--fl-ink);
  color: var(--fl-paper);
  font-size: .78rem;
  line-height: 1.5;
}

.fl-disclosure strong {
  font-family: var(--fl-meta);
  font-size: .67rem;
  font-weight: 700;
  letter-spacing: .12em;
  text-transform: uppercase;
  white-space: nowrap;
}

.fl-hud {
  position: sticky;
  z-index: 50;
  inset-block-start: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 1rem;
  min-block-size: 4.25rem;
  padding-inline: var(--fl-gutter);
  border-block-end: 1px solid var(--fl-line);
  background: color-mix(in srgb, var(--fl-ground) 92%, transparent);
  backdrop-filter: blur(16px);
}

.fl-brand {
  display: inline-flex;
  align-items: center;
  max-inline-size: 28ch;
  min-block-size: ${interactiveTargetCssPx}px;
  overflow: hidden;
  font-family: var(--fl-display);
  font-size: 1.08rem;
  font-weight: 640;
  letter-spacing: -.012em;
  text-decoration: none;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fl-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-block-size: ${interactiveTargetCssPx}px;
  padding: .8rem 1.35rem;
  border: 1px solid var(--fl-accent);
  border-radius: .15rem;
  background: var(--fl-accent);
  color: var(--fl-accent-ink);
  font-size: .8rem;
  font-weight: 720;
  letter-spacing: .01em;
  line-height: 1.2;
  text-decoration: none;
}

.fl-cta:hover,
.fl-cta:focus-visible {
  text-decoration: underline;
  text-decoration-thickness: .1em;
  text-underline-offset: .22em;
}

.fl-cta:focus-visible,
.fl-brand:focus-visible,
.fl-proof summary:focus-visible {
  outline: max(2px, .16rem) solid var(--fl-ink);
  outline-offset: .28rem;
}

/* ---- scene shell --------------------------------------------------------- */

.fl-scene {
  position: relative;
  display: grid;
  min-block-size: clamp(27rem, 58svh, 40rem);
  padding: clamp(3.5rem, 6.5vw, 6.5rem) var(--fl-gutter);
  overflow: clip;
  border-block-end: 1px solid var(--fl-hairline);
}

.fl-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: clamp(1.25rem, 2.4vw, 2.5rem);
  align-content: center;
  inline-size: var(--fl-measure);
  margin-inline: auto;
}

.fl-kicker {
  margin: 0;
  color: var(--fl-muted);
  font-family: var(--fl-meta);
  font-size: .68rem;
  font-weight: 700;
  letter-spacing: .14em;
  line-height: 1.4;
  text-transform: uppercase;
}

.fl-kicker::before {
  display: inline-block;
  inline-size: 1.6rem;
  block-size: 2px;
  margin-inline-end: .7rem;
  background: var(--fl-accent);
  content: "";
  vertical-align: .22em;
}

.fl-heading {
  max-inline-size: 17ch;
  margin: 0;
  font-family: var(--fl-display);
  font-size: clamp(2.35rem, 3.7vw, 4.05rem);
  font-weight: 660;
  letter-spacing: -.028em;
  line-height: 1.02;
  text-wrap: balance;
}

.fl-body {
  max-inline-size: 34rem;
  margin: 0;
  color: var(--fl-muted);
  font-size: clamp(1rem, .95vw, 1.1rem);
  line-height: 1.62;
}

/* ---- opening scene ------------------------------------------------------- */

.fl-hero {
  min-block-size: calc(100svh - 7rem);
  align-items: center;
  padding-block: clamp(3rem, 5.5vw, 5.5rem);
}

.fl-hero .fl-grid {
  align-items: center;
}

.fl-hero-copy {
  z-index: 2;
  grid-column: 1 / span 6;
  display: grid;
  align-content: center;
  gap: clamp(1.1rem, 1.9vw, 1.7rem);
}

.fl-hero .fl-heading {
  max-inline-size: 13ch;
  font-size: clamp(2.9rem, 5.1vw, 5.15rem);
  line-height: .98;
  letter-spacing: -.034em;
}

.fl-hero .fl-body {
  max-inline-size: 30rem;
}

.fl-hero-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1.15rem;
  margin-block-start: .35rem;
}

.fl-action-rule {
  inline-size: clamp(3rem, 8vw, 8rem);
  block-size: 1px;
  background: var(--fl-line);
}

/* Focal plate: a measured airflow study drawn from the palette only. */
.fl-material-stage {
  position: relative;
  grid-column: 8 / -1;
  align-self: center;
  min-block-size: clamp(17rem, 46svh, 25rem);
  border: 1px solid var(--fl-line);
  background: var(--fl-paper);
}

.fl-material-stage::before,
.fl-material-stage::after {
  position: absolute;
  background: var(--fl-accent);
  content: "";
}

.fl-material-stage::before {
  inset: 1.1rem 1.1rem auto auto;
  inline-size: 1.4rem;
  block-size: 1px;
}

.fl-material-stage::after {
  inset: 1.1rem 1.1rem auto auto;
  inline-size: 1px;
  block-size: 1.4rem;
}

.fl-material-ledger {
  position: absolute;
  inset: 22% 12% auto 12%;
  display: grid;
  gap: clamp(1.5rem, 4.5vw, 2.8rem);
}

.fl-material-ledger span {
  position: relative;
  block-size: 2px;
  background: var(--fl-line);
}

.fl-material-ledger span::after {
  position: absolute;
  inset-block-end: 0;
  inset-inline-end: 0;
  inline-size: 1px;
  block-size: .9rem;
  background: inherit;
  content: "";
}

.fl-material-ledger span:nth-child(1) { inline-size: 88%; }
.fl-material-ledger span:nth-child(2) { inline-size: 54%; background: var(--fl-accent); }
.fl-material-ledger span:nth-child(3) { inline-size: 71%; }

.fl-stage-note {
  position: absolute;
  inset: auto 1.1rem 1.1rem;
  max-inline-size: 34ch;
  margin: 0;
  padding: .7rem 0 0 .8rem;
  border-block-start: 1px solid var(--fl-hairline);
  border-inline-start: .16rem solid var(--fl-accent);
  color: var(--fl-muted);
  font-family: var(--fl-meta);
  font-size: .66rem;
  letter-spacing: .07em;
  line-height: 1.5;
  text-transform: uppercase;
}

/* ---- proof drawer -------------------------------------------------------- */

.fl-proof-scene {
  min-block-size: auto;
  background: color-mix(in srgb, var(--fl-accent) 4%, var(--fl-ground));
}

.fl-proof-copy {
  grid-column: 1 / span 5;
  display: grid;
  align-content: start;
  gap: 1.1rem;
}

.fl-proof-copy .fl-heading {
  max-inline-size: 14ch;
  font-size: clamp(2.1rem, 3vw, 3.15rem);
}

.fl-proof {
  grid-column: 6 / -1;
  align-self: start;
  border: 1px solid var(--fl-line);
  background: var(--fl-paper);
}

.fl-proof summary {
  display: flex;
  align-items: center;
  min-block-size: ${interactiveTargetCssPx}px;
  padding: 1rem 1.25rem;
  border-inline-start: .16rem solid var(--fl-accent);
  cursor: pointer;
  font-family: var(--fl-meta);
  font-size: .7rem;
  font-weight: 700;
  letter-spacing: .1em;
  text-transform: uppercase;
}

.fl-proof-list,
.fl-facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin: 0;
  padding: 0;
  list-style: none;
}

.fl-proof-item,
.fl-fact {
  display: grid;
  align-content: start;
  gap: .35rem;
  padding: 1.1rem 1.25rem;
  border-block-start: 1px solid var(--fl-hairline);
}

.fl-proof-item:nth-child(even),
.fl-fact:nth-child(even) {
  border-inline-start: 1px solid var(--fl-hairline);
}

.fl-proof-item strong,
.fl-fact dt {
  color: var(--fl-muted);
  font-family: var(--fl-meta);
  font-size: .64rem;
  font-weight: 700;
  letter-spacing: .1em;
  text-transform: uppercase;
}

.fl-proof-item span {
  color: var(--fl-ink);
  font-family: var(--fl-display);
  font-size: 1.24rem;
  letter-spacing: -.015em;
  line-height: 1.2;
}

.fl-proof-item small,
.fl-fact dd {
  margin: 0;
  color: var(--fl-muted);
  font-size: .88rem;
  line-height: 1.55;
}

.fl-fact dd {
  font-size: .95rem;
}

/* ---- chapters ------------------------------------------------------------ */

.fl-chapter-copy {
  grid-column: 1 / span 6;
  display: grid;
  align-content: center;
  gap: 1.15rem;
}

.fl-chapter-support {
  grid-column: 8 / -1;
  align-self: center;
  display: grid;
  gap: 1.25rem;
}

.fl-scene[data-fl-pattern="split"] {
  background: var(--fl-paper);
}

.fl-scene[data-fl-pattern="split"] .fl-chapter-copy {
  grid-column: 7 / -1;
  grid-row: 1;
}

.fl-scene[data-fl-pattern="split"] .fl-chapter-support {
  grid-column: 1 / span 5;
  grid-row: 1;
}

.fl-scene[data-fl-pattern="index"] {
  min-block-size: clamp(22rem, 46svh, 32rem);
}

.fl-scene[data-fl-pattern="panorama"] .fl-chapter-copy {
  grid-column: 1 / span 7;
}

.fl-scene[data-fl-pattern="panorama"] .fl-chapter-support {
  grid-column: 1 / -1;
}

.fl-facts {
  border: 1px solid var(--fl-hairline);
  background: var(--fl-paper);
}

.fl-asset {
  margin: 0;
  overflow: clip;
  border: 1px solid var(--fl-hairline);
  background: var(--fl-paper);
}

.fl-asset img {
  display: block;
  inline-size: 100%;
  block-size: auto;
  aspect-ratio: 4 / 3;
  object-fit: cover;
}

.fl-asset figcaption {
  padding: .7rem 1rem;
  border-block-start: 1px solid var(--fl-hairline);
  color: var(--fl-muted);
  font-family: var(--fl-meta);
  font-size: .62rem;
  letter-spacing: .08em;
  line-height: 1.45;
  text-transform: uppercase;
}

/* Folio mark: a quiet registration rule, one accent tick per continuity state. */
.fl-continuity {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: 1.6rem 1.6rem 1.6rem minmax(0, 1fr);
  align-items: center;
  gap: .55rem;
  min-block-size: 1.6rem;
  margin-block-start: clamp(1.75rem, 3.5vw, 3.25rem);
  padding-block-start: .9rem;
  border-block-start: 1px solid var(--fl-hairline);
}

.fl-continuity span {
  block-size: 1px;
  background: var(--fl-line);
}

.fl-continuity[data-fl-continuity="A"] span:nth-child(1),
.fl-continuity[data-fl-continuity="B"] span:nth-child(2),
.fl-continuity[data-fl-continuity="C"] span:nth-child(3) {
  block-size: 3px;
  background: var(--fl-accent);
}

/* ---- closing scene ------------------------------------------------------- */

.fl-finale {
  min-block-size: clamp(26rem, 62svh, 40rem);
  align-items: center;
  background: var(--fl-ink);
  color: var(--fl-ground);
}

.fl-finale .fl-finale-copy {
  grid-column: 1 / span 8;
  display: grid;
  gap: 1.15rem;
}

.fl-finale .fl-heading {
  max-inline-size: 12ch;
  color: var(--fl-ground);
  font-size: clamp(2.9rem, 4.8vw, 4.75rem);
  line-height: .99;
}

.fl-finale .fl-body,
.fl-finale .fl-kicker {
  color: color-mix(in srgb, var(--fl-ground) 88%, transparent);
}

.fl-finale .fl-kicker::before {
  background: currentColor;
}

.fl-finale .fl-cta {
  grid-column: 10 / -1;
  align-self: center;
  justify-self: end;
  border-color: var(--fl-ground);
  background: var(--fl-ground);
  color: var(--fl-ink);
}

.fl-finale .fl-continuity {
  border-block-start-color: color-mix(in srgb, var(--fl-ground) 26%, transparent);
}

.fl-finale .fl-continuity span {
  background: color-mix(in srgb, var(--fl-ground) 34%, transparent);
}

.fl-footer {
  padding: 1.25rem var(--fl-gutter);
  background: var(--fl-ink);
  color: color-mix(in srgb, var(--fl-ground) 84%, transparent);
  font-family: var(--fl-meta);
  font-size: .66rem;
  letter-spacing: .07em;
  line-height: 1.55;
  text-transform: uppercase;
}

/* ---- motion: finite, transform and opacity only -------------------------- */

[data-fl-reveal] {
  opacity: 1;
  transform: none;
}

html[data-fl-motion-state="active"] [data-fl-reveal-state="pending"] {
  opacity: 0;
  transform: translate3d(0, 14px, 0);
}

html[data-fl-motion-state="active"] [data-fl-reveal-state="seen"] {
  transition: opacity 380ms cubic-bezier(.22, 1, .36, 1), transform 380ms cubic-bezier(.22, 1, .36, 1);
}

/*
 * The opening scene is on screen before the observer can answer, so it never
 * takes the pending entrance state; without this it renders invisible for the
 * first frames after activation.
 */
html[data-fl-motion-state="active"] .fl-hero[data-fl-reveal-state="pending"] {
  opacity: 1;
  transform: none;
}

@media (max-width: 767px) {
  .fl-disclosure {
    grid-template-columns: minmax(0, 1fr);
    gap: .25rem;
    padding-block: .6rem .65rem;
    font-size: .74rem;
    line-height: 1.45;
  }

  .fl-disclosure strong {
    font-size: .62rem;
    white-space: normal;
  }

  .fl-hud {
    min-block-size: 3.75rem;
    padding-inline: 1rem;
  }

  .fl-brand {
    max-inline-size: 15ch;
    font-size: .98rem;
  }

  .fl-hud .fl-cta {
    max-inline-size: 12rem;
    padding-inline: .85rem;
    font-size: .74rem;
    text-align: center;
  }

  .fl-scene {
    min-block-size: auto;
    padding: clamp(3rem, 12vw, 4.5rem) 1.25rem;
  }

  .fl-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 1.5rem;
  }

  .fl-hero {
    min-block-size: calc(100svh - 6rem);
    padding-block-start: clamp(2.25rem, 8vw, 3rem);
  }

  .fl-hero-copy,
  .fl-material-stage,
  .fl-proof-copy,
  .fl-proof,
  .fl-chapter-copy,
  .fl-chapter-support,
  .fl-scene[data-fl-pattern="split"] .fl-chapter-copy,
  .fl-scene[data-fl-pattern="split"] .fl-chapter-support,
  .fl-scene[data-fl-pattern="panorama"] .fl-chapter-copy,
  .fl-scene[data-fl-pattern="panorama"] .fl-chapter-support,
  .fl-finale .fl-finale-copy,
  .fl-finale .fl-cta {
    grid-column: 1;
    grid-row: auto;
  }

  .fl-hero .fl-heading {
    max-inline-size: 15ch;
    font-size: clamp(2.5rem, 9.6vw, 3.4rem);
  }

  .fl-heading,
  .fl-proof-copy .fl-heading {
    max-inline-size: 18ch;
    font-size: clamp(2.1rem, 8.4vw, 2.9rem);
  }

  .fl-hero .fl-body,
  .fl-body {
    font-size: 1rem;
  }

  .fl-material-stage {
    min-block-size: 15rem;
  }

  .fl-material-ledger {
    inset: 20% 10% auto 10%;
    gap: 1.6rem;
  }

  .fl-stage-note {
    inset-inline: .9rem;
    font-size: .6rem;
  }

  .fl-proof-list,
  .fl-facts {
    grid-template-columns: minmax(0, 1fr);
  }

  .fl-proof-item:nth-child(even),
  .fl-fact:nth-child(even) {
    border-inline-start: 0;
  }

  .fl-continuity {
    grid-template-columns: 1.25rem 1.25rem 1.25rem minmax(0, 1fr);
    margin-block-start: 1.5rem;
  }

  .fl-finale {
    min-block-size: auto;
  }

  .fl-finale .fl-heading {
    max-inline-size: 14ch;
    color: var(--fl-ground);
    font-size: clamp(2.5rem, 10vw, 3.5rem);
  }

  .fl-finale .fl-cta {
    inline-size: 100%;
    justify-self: stretch;
  }
}

@media (min-width: 768px) and (max-width: 1023px) {
  .fl-hero-copy,
  .fl-chapter-copy,
  .fl-proof-copy {
    grid-column: 1 / span 7;
  }

  .fl-material-stage,
  .fl-chapter-support {
    grid-column: 8 / -1;
  }

  .fl-proof {
    grid-column: 8 / -1;
  }

  .fl-material-stage {
    min-block-size: 20rem;
  }

  .fl-proof-list,
  .fl-facts {
    grid-template-columns: minmax(0, 1fr);
  }

  .fl-proof-item:nth-child(even),
  .fl-fact:nth-child(even) {
    border-inline-start: 0;
  }

  .fl-finale .fl-finale-copy {
    grid-column: 1 / -1;
  }

  .fl-finale .fl-cta {
    grid-column: 1 / span 5;
    justify-self: start;
  }
}

@media (prefers-reduced-motion: reduce) {
  :root {
    scroll-behavior: auto;
  }

  *,
  *::before,
  *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
    scroll-behavior: auto !important;
  }

  [data-fl-reveal] {
    opacity: 1 !important;
    transform: none !important;
  }

  .fl-hud {
    backdrop-filter: none;
  }
}
`;
}
