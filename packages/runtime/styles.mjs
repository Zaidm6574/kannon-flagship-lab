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
:root{--pad:5vw;--fl-body:"Helvetica Neue",Arial,sans-serif}
body{font-family:var(--fl-body)}
a,button,label,input,summary{cursor:pointer}
button{font:inherit;color:inherit;background:none;border:0}
fieldset,figure,ol,p,dl,dd,h1,h2,fieldset{margin:0;padding:0;border:0;min-width:0}
:focus-visible{outline:3px solid currentColor;outline-offset:5px}
main,section[id],#main-content{scroll-margin-top:0}
.fl-continuity,.fl-proof-scene:not(:target){display:none}
.fl-hud,.fl-disclosure,.scene-selector,.press-meta{position:absolute;left:var(--pad);right:var(--pad);z-index:3}
.fl-hud,.fl-brand,nav,.scene-selector,.press-meta,.fl-footer,.fl-cta{display:flex;align-items:center;justify-content:space-between;gap:2.4vw}
.fl-hud{top:0;height:clamp(76px,7vw,128px);border-bottom:1px solid color-mix(in srgb,currentColor 28%,transparent);font-size:15px}
.fl-hud a,.fl-cta,.down{text-decoration:none;min-block-size: ${interactiveTargetCssPx}px;display:flex;align-items:center}
.fl-brand{font:500 clamp(24px,2.25vw,48px) var(--fl-display);letter-spacing:-.055em;gap:.28em;margin-right:auto}
.fl-brand svg{width:1.3em}
.fl-cta{display:inline-flex;justify-content:center;font-weight:550;font-size:15px;line-height:1.1;gap:2em;padding:1.15em 1.65em;background:var(--fl-ink);color:var(--fl-ground);border-radius:60px;transition:transform .25s}
.fl-cta:after{content:'↗';font-size:1.25em}
.fl-cta:hover{transform:translateY(-3px)}
.fl-cta:focus-visible{outline-color:var(--fl-accent)}
.fl-index{order:1}
.fl-hud .fl-cta{order:2;padding:.9em 1.4em}
.fl-hero label:has(:focus-visible),.readings label:has(:focus-visible),.spot:has(:focus-visible),.magnify label:has(:focus-visible){outline:3px solid currentColor;outline-offset:4px}
.fl-index:hover,nav a:hover,.down:hover{text-decoration:underline;text-underline-offset:6px}
.fl-disclosure{top:calc(clamp(76px,7vw,128px) + 13px);left:auto;font-size:11px;letter-spacing:.01em}
.fl-grid{display:grid;grid-template-columns:42% 51%;gap:7%;align-items:center;padding:8vw var(--pad)}
.fl-grid>*{min-width:0}
.fl-heading{font:400 clamp(46px,5.5vw,135px)/.98 var(--fl-display);letter-spacing:-.059em;text-wrap:balance}
.fl-body{font:400 clamp(17px,1.32vw,27px)/1.52 var(--fl-body);margin-top:1.3em;max-width:40ch}
.fl-kicker,.press-meta,.scene-selector,.register,.fl-asset figcaption,.readings legend{font:500 clamp(12px,.9vw,18px)/1.4 var(--fl-meta);letter-spacing:.07em;text-transform:uppercase}
.fl-kicker{margin-bottom:1.8em}
.fl-hero{position:relative;isolation:isolate;overflow:hidden}
.fl-hero .fl-grid{display:flex;align-items:center;min-height:max(740px,100svh);padding-block:10vw 8vw}
.fl-hero-actions{margin-top:2vw}
.fl-hero .fl-heading{font-size:clamp(76px,7.4vw,192px);line-height:.95;max-width:11.15ch;text-wrap:initial}
.fl-hero .fl-body{margin-top:1.5em}
.fl-material-stage{position:absolute;inset:0;z-index:-1}
.fl-material-stage img,.room-study img,.edge img,.magnify img,.brayer{display:block;width:100%;height:100%;object-fit:cover}
.scene-selector,.press-meta{bottom:3.6vh;left:var(--pad);right:var(--pad)}
.scene-selector fieldset{display:flex;gap:22px}
.scene-selector label,.readings label,.magnify label{position:relative;display:inline-flex;align-items:center;min-height:48px;gap:10px}
.scene-selector label{color:white;border-bottom:1px solid #fff6}
.scene-selector label:has(:checked){border-bottom:3px solid white}
.scene-selector input,.spot input,.readings input,.magnify input{appearance:none;position:absolute;inset:0;width:100%;height:100%;margin:0}
.fl-proof-scene{background:var(--fl-paper)}
.fl-proof-scene .fl-grid{align-items:start}
.fl-proof-scene .fl-heading{font-size:clamp(32px,3vw,64px);margin-top:30px}
.fl-proof-scene .fl-body{font-size:16px}
.fl-proof summary{font-weight:600;padding:14px 0}
.fl-proof-list{list-style:none}
.fl-proof-item,.fl-fact{border-top:1px solid color-mix(in srgb,currentColor 25%,transparent);padding:16px 0}
.fl-proof-item span{float:right}
.fl-proof-item small{display:block;color:var(--fl-muted);margin-top:6px;line-height:1.48}
.fl-fact{display:grid;grid-template-columns:1fr 2fr;gap:16px;line-height:1.45}
.fl-fact dt{font-weight:600}
.fl-facts{margin-top:24px}
.fl-footer{padding:32px var(--pad);font-size:13px}
.fl-footer a{white-space:nowrap}
[data-plate="landscape"] :is(.fl-hud,.fl-disclosure,.fl-hero){color:var(--fl-paper)}
[data-plate="landscape"] .fl-hero{background:var(--fl-ink)}
[data-plate="landscape"] .fl-hero .fl-kicker{display:flex;align-items:center;gap:16px}
[data-plate="landscape"] .fl-hero .fl-kicker:before{content:'';background:currentColor;width:42px;height:1px}
[data-plate="landscape"] .fl-cta{background:var(--fl-paper);color:var(--fl-ink)}
[data-plate="landscape"] .fl-hud .fl-cta{background:rgb(0 0 0 / 25%);color:var(--fl-paper);border:1px solid #fffb}
[data-plate="landscape"] .fl-hero .fl-cta:hover{background:var(--fl-ground)}
.exterior,.interior{position:absolute;inset:0;transition:opacity .9s,transform 1.3s cubic-bezier(.2,.68,.2,1)}
.interior{opacity:0;transform:scale(1.08)}

.fl-hero:has(.scene-selector label:last-child :checked) .interior{opacity:.76;transform:scale(1)}
.fl-hero:has(.scene-selector label:last-child :checked) .exterior{transform:scale(1.15);opacity:0}
[data-plate="landscape"] .fl-material-stage:after{content:'';position:absolute;inset:0;background:#0002;box-shadow:inset 0 0 100px #0007}
[data-plate="landscape"] .fl-hud,[data-plate="landscape"] .fl-disclosure,[data-plate="landscape"] .fl-hero-copy{text-shadow:0 1px 26px #0009}
.fl-hero-copy a{text-shadow:none}
[data-plate="landscape"] .fl-hero .fl-cta:focus-visible,[data-plate="landscape"] .fl-hud .fl-cta:focus-visible{outline-color:white}
[data-plate="maritime"] .fl-cta:focus-visible{outline-color:var(--fl-ink)}
[data-plate="maritime"] .inspect-print:focus-visible{outline-color:var(--fl-ink)}
[data-plate="landscape"] .fl-finale:has(.fl-checklist input:checked) .fl-checklist label:has(:checked){color:var(--fl-ground)}

[data-plate="landscape"] [data-fl-pattern="folio"] .fl-grid{display:block}
[data-plate="landscape"] [data-fl-pattern="folio"] .fl-chapter-copy{display:grid;grid-template-columns:55% 40%;gap:0 5%;align-items:end;margin-bottom:3vw}
[data-plate="landscape"] [data-fl-pattern="folio"] .fl-kicker{grid-column:1/-1;margin:0}
[data-plate="landscape"] [data-fl-pattern="folio"] .fl-heading{font-size:8vw}
[data-plate="landscape"] [data-fl-pattern="folio"] .fl-facts{display:grid;grid-template-columns:1fr 1fr;gap:6vw}
.room-study{position:relative;background:var(--fl-ink);color:var(--fl-paper)}
.room-study img{height:47vw;object-position:center}
.room-study legend{position:absolute;clip-path:inset(100%)}
.spot{position:absolute;display:grid;place-items:center;width:48px;height:48px;transform:translate(-50%,-50%);color:white;border-radius:50%;font:14px var(--fl-meta);background:#0008;border:1px solid #fffb;box-shadow:0 0 0 7px #ffffff26;transition:transform .3s}
.spot:nth-of-type(1){left:24%;top:42%}
.spot:nth-of-type(2){left:59%;top:12%}
.spot:nth-of-type(3){left:46%;top:66%}
.spot:hover,.spot:has(:checked){background:var(--fl-paper);color:var(--fl-ink);transform:translate(-50%,-50%) scale(1.13)}
.finding{display:none}
.spot:has(:checked)+.finding{position:absolute;right:2vw;bottom:2vw;background:rgb(16 21 22 / 86%);backdrop-filter:blur(18px);display:block;padding:24px;max-width:min(330px,34%);border:1px solid #fff3}
.finding strong{font:50px var(--fl-display);letter-spacing:-.04em;display:block}
.finding b{display:block;margin:10px 0}
.finding p{line-height:1.45;font-size:15px}
[data-plate="landscape"] [data-fl-pattern="split"]{background:var(--fl-paper)}
[data-plate="landscape"] [data-fl-pattern="split"] .fl-chapter-copy{order:1}
.fl-asset img{display:block;width:100%;height:34vw;object-fit:contain}
.fl-asset figcaption{margin-top:14px;text-align:center}
[data-plate="landscape"] [data-fl-pattern="index"]{background:rgb(17 30 34);color:var(--fl-ground)}
.readings{text-align:center;background:rgb(23 40 44);padding:1vw 2vw 3vw}
.readings legend{padding:12px}
.readings label{margin-inline:10px;font-size:16px}
.readings label:has(:checked){border-bottom:2px solid currentColor}
.temperature{display:none}
.readings label:has(:checked)+.temperature{display:grid;justify-items:center}
.readings{display:flex;align-items:center;flex-wrap:wrap;justify-content:center}
.temperature{order:1;width:100%}
.temperature span{font:400 14vw/1.2 var(--fl-display);letter-spacing:-.07em}
.temperature small{font:14px var(--fl-meta)}
.fl-finale{background:var(--fl-ink);color:var(--fl-paper)}
.fl-checklist legend{font:500 26px var(--fl-display);margin-bottom:16px}
.fl-checklist label{display:flex;align-items:center;gap:12px;padding:16px 0;border-top:1px solid #fff4;cursor:pointer}
.fl-checklist input{accent-color:var(--fl-accent);height:20px;width:20px}
.fl-checklist label:has(:checked){text-decoration:line-through}
[data-plate="maritime"]{--fl-display:"Helvetica Neue",Arial,sans-serif}
[data-plate="maritime"] .fl-hud{border-bottom:2px solid;top:0}
[data-plate="maritime"] .fl-brand{font-weight:800;letter-spacing:-.065em;font-size:clamp(27px,2.6vw,62px)}
[data-plate="maritime"] .fl-hero{background:var(--fl-accent);color:var(--fl-accent-ink)}
[data-plate="maritime"] .fl-heading{text-transform:uppercase;font-weight:900;line-height:.89;letter-spacing:-.065em}
[data-plate="maritime"] .fl-hero-copy{width:42%;position:relative}
[data-plate="maritime"] h1.fl-heading{font-size:17vw;line-height:.82;font-weight:900;letter-spacing:-.058em;transform:scaleX(.82);transform-origin:left;margin-left:-.05em;width:120%;max-width:3ch}
[data-plate="maritime"] .fl-hero .fl-kicker{font-weight:700;margin-bottom:2.5vw}
[data-plate="maritime"] .fl-hero .fl-body{max-width:29ch;font-weight:500;margin-top:2vw}
[data-plate="maritime"] .fl-hero .fl-grid{padding:11vw var(--pad) 8vw}
[data-plate="maritime"] .fl-cta{border-radius:0;text-transform:uppercase;font:700 14px var(--fl-meta)}
[data-plate="maritime"] .fl-material-stage{inset:15% -4% 7% 44%;display:grid;place-items:center;filter:drop-shadow(1.5vw 3vw 1.4vw rgb(80 7 0 / 55%));perspective:1200px}
[data-plate="maritime"] .stack{height:auto;object-fit:contain;clip-path:polygon(2.7% 17%,83% 0,96% 68%,91% 77%,9.6% 98%,2.7% 23%);transform:rotate(-9deg);transition:transform .7s cubic-bezier(.17,.76,.22,1)}
[data-plate="maritime"] .fl-hero:has(.fl-cta:hover) .stack{transform:rotate(-3deg) translateY(-2%)}
.press-meta{border-top:2px solid;padding-top:1vw;font-weight:bold}
[data-plate="maritime"] [data-fl-pattern="folio"] .fl-grid{grid-template-columns:32% 61%;align-items:start}
[data-plate="maritime"] [data-fl-pattern="folio"] .fl-chapter-copy{position:sticky;top:12vh}
[data-plate="maritime"] [data-fl-pattern="folio"] .fl-heading{font-size:6.6vw}
.print-table{display:flex;flex-direction:column}
.proof-sheet{cursor:ew-resize;touch-action:pan-y;user-select:none;position:relative;aspect-ratio:1.5;overflow:hidden;background:var(--fl-paper);isolation:isolate;border:1px solid}
.separation{position:absolute;inset:0;width:100%;height:100%;mix-blend-mode:multiply}
.artwork{position:absolute;inset:0;clip-path:polygon(8.5% 18%,80% 4.2%,92.5% 67%,13% 80.5%);transform:rotate(8deg) scale(1.08) translateY(7%);isolation:isolate}
.red-ink{transform:translateX(-9.5%);clip-path:ellipse(24% 26% at 56% 29%)}
.proof-sheet:after{content:"+";position:absolute;top:1%;right:2%;font:24px var(--fl-meta)}
.proof-sheet:before{content:"+";position:absolute;bottom:1%;left:2%;font:24px var(--fl-meta)}
.enter-room,.inspect-print{position:absolute;z-index:2;text-decoration:none;display:flex;align-items:center;gap:12px}
.enter-room{left:72%;top:65%}
.enter-room span{display:grid;place-items:center;width:48px;height:48px;background:rgb(12 17 15 / 52%);backdrop-filter:blur(10px);border:1px solid #fffc;box-shadow:0 0 0 8px #fff2;border-radius:50%;font:300 24px var(--fl-body);transition:transform .45s}
.enter-room b{opacity:0;transform:translateX(-15px);transition:opacity .3s,transform .3s;font:13px var(--fl-meta);padding:9px;background:#000b}
.enter-room:is(:hover,:focus-visible) b{opacity:1;transform:none}
.enter-room:is(:hover,:focus-visible) span{transform:rotate(90deg) scale(1.12)}
.inspect-print{border-radius:50%;width:clamp(90px,8vw,132px);aspect-ratio:1;background:var(--fl-ink);color:var(--fl-paper);font:600 clamp(12px,.96vw,18px) var(--fl-meta);letter-spacing:.08em;text-transform:uppercase;flex-direction:column;justify-content:center;gap:2px;right:7%;bottom:17%;transform:rotate(12deg);transition:transform .38s}
.inspect-print span{font:2.2em/1 var(--fl-body)}
.inspect-print:hover,.inspect-print:focus-visible{transform:rotate(0) scale(1.12)}
[data-plate="landscape"] [data-fl-pattern="folio"] .fl-grid{padding-top:5vw}
[data-plate="landscape"] .room-study img{height:clamp(440px, min(48vw,64svh),1050px)}
[data-plate="landscape"] .spot:nth-of-type(2){top:9%}
.fl-checklist input{width:24px;height:24px}

.register{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:center;margin-top:24px}
.register input{accent-color:var(--fl-accent)}
#offset{width:100%;height:44px}
.ink-buttons{display:flex;align-items:center;gap:14px}
.ink-buttons label{display:flex;align-items:center;white-space:nowrap;gap:6px}
#align{background:var(--fl-ink);color:var(--fl-paper);min-height:48px;padding:12px}
#status{text-align:right}
#status b,#status[data-fit="true"] span,.print-table:has(#black:not(:checked)) .carbon{display:none}
#status[data-fit="true"] b{display:inline}
[data-plate="maritime"] [data-fl-pattern="split"]{background:var(--fl-ink);color:var(--fl-paper)}
[data-plate="maritime"] [data-fl-pattern="split"] .fl-grid{grid-template-columns:56% 35%;padding:0 var(--pad) 0 0}
[data-plate="maritime"] [data-fl-pattern="split"] .fl-chapter-copy{order:2}
.brayer{height:48vw}
[data-plate="maritime"] [data-fl-pattern="split"] .fl-facts{margin:0;padding:2vw 4vw}
[data-plate="maritime"] [data-fl-pattern="index"]{border-bottom:2px solid}
.pigments{display:flex}
.pigments i{width:54%;aspect-ratio:1;border-radius:100%;background:var(--fl-accent)}
.pigments i+i{margin-left:-8%;background:var(--fl-ink);mix-blend-mode:multiply}
[data-plate="maritime"] [data-fl-pattern="panorama"] .fl-grid{display:block;padding-block:5vw}
[data-plate="maritime"] [data-fl-pattern="panorama"] .fl-chapter-copy{display:flex;align-items:end;justify-content:space-between;gap:4vw;margin-bottom:3vw}
[data-plate="maritime"] [data-fl-pattern="panorama"] .fl-kicker{display:none}
.edge,.magnify>div{overflow:hidden}
.edge img{height:28vw;object-position:center 95%;transform:scale(1.45);transform-origin:65% 82%}
.magnify label{font:600 14px var(--fl-meta);border-bottom:1px solid;margin-bottom:15px}
.magnify label:has(:checked){color:var(--fl-paper);background:var(--fl-ink);padding-inline:20px}
.magnify img{cursor:zoom-in;transform-origin:34% 36%}
.magnify:has(:checked) img{cursor:zoom-out;transform:scale(2)}
[data-plate="maritime"] .fl-finale{background:var(--fl-accent);color:var(--fl-accent-ink)}
[data-plate="maritime"] .fl-finale .fl-cta{justify-self:end}
@media (min-width: 768px) and (max-width: 1023px) {
 .fl-hud{font-size:13px}
 .fl-hud .fl-cta{font-size:12px;padding:.9em}
 .fl-hero .fl-heading{font-size:8vw}
 .fl-hud{gap:1.6vw}
 nav{gap:1.5vw}
 [data-plate="maritime"] .fl-brand{font-size:24px}
 .fl-hero .fl-body{font-size:16px;max-width:32ch}
 .register{grid-template-columns:1fr}
 .finding strong{font-size:32px}
 .spot:has(:checked)+.finding{padding:14px}
 .fl-grid{gap:4%;grid-template-columns:43% 53%}
}
@media (max-width: 767px) {
 .fl-hud{gap:14px;height:72px}
 .fl-index{font-size:12px}
 .fl-brand,[data-plate="maritime"] .fl-brand{font-size:clamp(20px,5.4vw,31px)}
 .fl-disclosure{font-size:10px;top:84px;left:var(--pad)}
 .fl-hud nav,.fl-hud .fl-cta{display:none}
 .fl-grid,[data-plate="maritime"] [data-fl-pattern="split"] .fl-grid{display:block;padding:60px var(--pad)}
 .fl-hero .fl-grid{min-height:max(700px,100svh);padding-block:148px 116px;align-items:start}
 .fl-hero .fl-heading{font-size:min(13vw,83px);max-width:12ch}
 .fl-kicker{margin-bottom:18px;font-size:11px}
 .fl-hero .fl-body{font-size:16px;max-width:25ch;margin-top:18px}
 .fl-hero-actions{margin-top:20px}
 .fl-body{font-size:16px}
 .fl-cta{font-size:14px}
 [data-plate="landscape"] .fl-material-stage img{object-position:68% 50%}
 [data-plate="landscape"] .fl-material-stage:after{background:#0005;box-shadow:inset 0 140px 140px #0008,inset 0 -90px 65px #0006}
 .scene-selector,.press-meta{font-size:10px;bottom:15px;gap:10px}
 .scene-selector fieldset{gap:12px}
 .scene-selector label{white-space:nowrap}
 .scene-selector .down{max-width:90px}
 .fl-proof,.fl-chapter-support,.fl-checklist{margin-top:30px}
 .fl-proof-item span{display:block;float:none}
 [data-plate="landscape"] [data-fl-pattern="folio"] .fl-chapter-copy,[data-plate="landscape"] [data-fl-pattern="folio"] .fl-facts{display:block}
 [data-plate="landscape"] [data-fl-pattern="folio"] .fl-heading{font-size:13vw;margin-top:14px}
 [data-plate="landscape"] .room-study img{height:76vw}
 .enter-room{top:70%;left:63%;width:48px}
 .enter-room b{display:none}
 .inspect-print{width:74px;bottom:24vw;right:10vw;font-size:10px}
 .spot{min-width:44px;min-height:44px}
 .press-meta{padding-top:10px}

 .spot{width:38px;height:38px}
 .spot:nth-of-type(1){left:14%}
 .spot:nth-of-type(3){top:44%}
 .spot:nth-of-type(2){top:8%;left:63%}
 .spot:has(:checked)+.finding{position:static;max-width:none;padding:20px;min-height:182px}
 .finding strong{font-size:34px}
 .fl-asset img{height:auto}
 .fl-fact{font-size:15px}
 .readings label{margin-inline:6px;font-size:14px}
 .temperature span{font-size:32vw}
 [data-plate="maritime"] .fl-hero .fl-grid{padding:146px var(--pad) 91vw;min-height:0}
 [data-plate="maritime"] .fl-hero-copy{width:100%}
 [data-plate="maritime"] h1.fl-heading{font-size:20vw;max-width:none;word-spacing:.05em;width:119%;white-space:nowrap}
 [data-plate="maritime"] .fl-hero .fl-body{margin-top:16px}
 [data-plate="maritime"] .fl-material-stage{inset:auto -2vw 17vw 5vw;display:block}
 .press-meta{font-size:9px}
 [data-plate="maritime"] [data-fl-pattern="folio"] .fl-chapter-copy{position:static}
 [data-plate="maritime"] [data-fl-pattern="folio"] .fl-heading{font-size:13vw}
 .register{display:flex;flex-direction:column;gap:8px}
 .brayer{height:90vw}
 [data-plate="maritime"] [data-fl-pattern="panorama"] .fl-chapter-copy{display:block}
 .edge img{height:52vw}
 .fl-finale .fl-cta{margin-top:24px}
}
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
/* Each chapter owns its scroll timeline. Its static layout is the final pose. */
[data-take],.fl-finale{position:relative;isolation:isolate;view-timeline:--pass block}
[data-take] .fl-grid{position:relative;isolation:isolate}
.fl-chapter-copy{position:relative;z-index:1}
.annotation{font-size:15px;margin-top:20px;line-height:1.45}
.annotation summary{display:inline-flex;gap:12px;align-items:center;min-height:44px;list-style:none;border-bottom:1px solid currentColor}
.annotation summary::-webkit-details-marker{display:none}
.annotation summary:before{content:'+';font-size:22px}
.annotation[open] summary:before{content:'−'}
.annotation[open]{background:var(--fl-paper);color:var(--fl-ink);padding:14px 22px;text-shadow:none}
.annotation .fl-facts{margin:10px 0 0}
.fl-asset img{margin-top:12px;max-height:380px}
.fl-asset figcaption{font-size:11px}
[data-plate="landscape"] [data-take="1"]{background:rgb(12 21 24);color:var(--fl-paper)}
[data-plate="landscape"] [data-take="1"] .fl-grid{padding:5vw 0 0}
[data-plate="landscape"] [data-take="1"] .fl-chapter-copy{padding-inline:var(--pad)}
[data-take="1"] .annotation{grid-column:1/-1;margin-top:12px}
[data-plate="landscape"] [data-take="1"] .room-study img{height:clamp(450px,57vw,90svh)}
.room-study{overflow:hidden}
[data-plate="landscape"] [data-take="2"],[data-plate="landscape"] [data-take="4"]{background:rgb(9 20 25);color:var(--fl-paper)}
[data-plate="landscape"] :is([data-take="2"],[data-take="4"]) .fl-grid,
[data-plate="maritime"] :is([data-take="2"],[data-take="4"]) .fl-grid{display:flex;min-height:100svh;padding:7vw var(--pad);align-items:center;overflow:clip}
.flow-window,.daybreak,.edge,.brayer{position:absolute;inset:0;width:100%;height:100%;z-index:-1;overflow:hidden;margin:0}
.flow-window img,.daybreak img,.flow-window svg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.flow-window img{opacity:.35}
.flow-window svg{color:rgb(172 228 251);opacity:.85}
.flow-window svg g{transform-origin:58% 10%}
[data-plate="landscape"] :is([data-take="2"],[data-take="4"]) .fl-chapter-copy{width:44%;text-shadow:0 3px 26px #000a}
[data-plate="landscape"] [data-take="2"] .fl-grid{align-items:flex-start}
[data-plate="landscape"] [data-take="2"] .fl-body{max-width:32ch}
[data-plate="landscape"] [data-take="2"] .fl-heading{font-size:6.3vw}
.daybreak img{object-position:70% center}
.daybreak:after,.flow-window:after{content:'';position:absolute;inset:0;box-shadow:inset 34vw 0 18vw -9vw rgb(0 8 12 / 80%)}
[data-plate="landscape"] [data-take="3"] .fl-grid{min-height:90svh;padding-block:5vw;overflow:clip}
[data-plate="landscape"] [data-take="3"] .fl-heading{font-size:6vw}
.readings{position:relative;background:transparent;padding:0;max-width:600px;margin:auto}
.readings legend{position:absolute;bottom:-44px;width:100%;text-align:center;font-size:11px}
.scale{display:block;width:100%;opacity:.88;color:rgb(167 202 206)}
.scale .pointer{transform-origin:center;transform:rotate(14deg);transition:transform .6s cubic-bezier(.22,1,.36,1);color:rgb(255 205 128)}
.readings:has(label:nth-of-type(2) :checked) .pointer{transform:rotate(112deg);color:rgb(255 134 87)}
.readings:has(label:nth-of-type(3) :checked) .pointer{transform:rotate(60deg)}
.temperature{position:absolute;top:45%;transform:translateY(-50%);pointer-events:none}
.temperature span{font-size:min(11vw,145px)}
.readings label{margin-top:-13%;font-size:clamp(14px,1.2vw,20px)}
[data-plate="landscape"] .fl-finale{background:var(--fl-ground);color:var(--fl-ink)}
[data-plate="landscape"] .fl-finale .fl-grid{min-height:79svh}
[data-plate="landscape"] .fl-checklist label{border-color:var(--fl-line)}
[data-plate="landscape"] .fl-finale:has(.fl-checklist input:checked) .fl-checklist label:has(:checked){color:var(--fl-accent)}
.fl-checklist{counter-reset:tasks}
.fl-checklist:after{display:block;content:counter(tasks) ' of 4 complete';margin-top:22px;font:13px var(--fl-meta)}
.fl-checklist label:has(:checked){counter-increment:tasks}
[data-plate="maritime"] [data-take="1"] .fl-grid{min-height:100svh;align-items:center;overflow:clip;padding-block:6vw}
[data-plate="maritime"] [data-take="1"] .fl-chapter-copy{position:relative;top:0}
[data-plate="maritime"] [data-take="1"] .proof-sheet{box-shadow:0 1vw 3vw #21110a20}
[data-plate="maritime"] [data-take="2"] .fl-grid{align-items:flex-end}
.brayer{height:100%;opacity:.76}
[data-plate="maritime"] [data-take="2"] .fl-chapter-copy{width:100%;text-shadow:0 4px 40px #000a}
[data-plate="maritime"] [data-take="2"] .fl-heading{font-size:clamp(80px,12vw,250px);line-height:.83;max-width:8ch}
[data-plate="maritime"] [data-take="2"] .fl-body{font-weight:500;text-shadow:0 1px 8px black}
[data-plate="maritime"] [data-take="3"]{border:none}
[data-plate="maritime"] [data-take="3"] .fl-grid{display:flex;align-items:center;gap:4%;min-height:100svh;overflow:clip;padding-block:6vw}
[data-plate="maritime"] [data-take="3"] .fl-chapter-copy{width:34%}
[data-plate="maritime"] [data-take="3"] .fl-chapter-support{width:62%}
.pulls{position:relative;isolation:isolate;width:100%;aspect-ratio:1.5;transform:rotate(-5deg);background:var(--fl-paper);box-shadow:1vw 2vw 3vw #21150f30}
.transfer{position:absolute;inset:0;transform:rotate(8deg) scale(1.06) translateY(7%)}
.impression{position:absolute;inset:0;width:100%;height:100%;mix-blend-mode:multiply;clip-path:polygon(9% 19%,79% 5%,91% 66%,13% 80%)}
.sun-pass{clip-path:ellipse(23% 24% at 56% 29%)}
[data-plate="maritime"] [data-take="4"] .fl-chapter-copy{display:block;width:43%;background:var(--fl-paper);color:var(--fl-ink);padding:3vw;margin:0;transform:rotate(-3deg);box-shadow:1vw 1.5vw 4vw #27190050}
[data-plate="maritime"] [data-take="4"] .fl-grid{justify-content:end}
[data-plate="maritime"] [data-take="4"] .fl-kicker{display:block}
.edge img{height:100%;object-position:center;transform:none}
[data-plate="maritime"] [data-take="5"] .fl-grid{display:block;overflow:clip;padding-block:6vw}
[data-plate="maritime"] [data-take="5"] .fl-chapter-copy{position:static;display:grid;grid-template-columns:58% 38%;gap:0 4%;align-items:end}
[data-plate="maritime"] [data-take="5"] .fl-kicker,[data-plate="maritime"] [data-take="5"] .annotation{grid-column:1/-1}
[data-plate="maritime"] [data-take="5"] .fl-heading{font-size:8vw}
.magnify{position:relative;margin-top:18px}
.magnify label{position:absolute;z-index:1;top:14px;right:14px;padding:10px 16px;background:var(--fl-paper)}
.magnify img{height:64svh;min-height:330px;object-position:50% 35%}
[data-plate="maritime"] .fl-finale .fl-grid{min-height:80svh;overflow:clip;position:relative}
.end-print{position:absolute;z-index:-1;font-size:74vw;line-height:1;right:-.23em;top:50%;transform:translateY(-50%);color:var(--fl-paper)}
[data-plate="maritime"] .fl-finale .fl-heading{font-size:9vw}
[data-plate="maritime"] .fl-finale .fl-cta{justify-self:center}
@media(max-width:767px){
 [data-plate="landscape"] [data-take="1"] .fl-grid{padding-top:48px}
 [data-plate="landscape"] [data-take="1"] .room-study img{height:78vw}
 [data-plate="landscape"] :is([data-take="2"],[data-take="4"]) .fl-chapter-copy,
 [data-plate="maritime"] :is([data-take="3"],[data-take="4"]) .fl-chapter-copy{width:100%}
 [data-plate="landscape"] :is([data-take="2"],[data-take="4"]) .fl-grid,
 [data-plate="maritime"] :is([data-take="2"],[data-take="4"]) .fl-grid{padding-block:65px;min-height:92svh}
 [data-plate="landscape"] [data-take="2"] .fl-heading,[data-plate="landscape"] [data-take="3"] .fl-heading{font-size:12vw}
 .flow-window svg{top:32%;height:60%;width:154%;left:-24%}
 .flow-window img{opacity:.26}
 .daybreak:after{background:#0006}
 [data-plate="landscape"] [data-take="3"] .fl-grid{padding:55px var(--pad) 86px}
 .readings{max-width:400px}
 .temperature span{font-size:min(24vw,110px)}
 .temperature small{font-size:12px}
 .readings label{margin-inline:5px;font-size:14px}
 [data-plate="maritime"] [data-take="1"] .fl-grid{padding-block:52px}
 [data-plate="maritime"] [data-take="2"] .fl-heading{font-size:18vw}
 [data-plate="maritime"] [data-take="3"] .fl-grid{display:block;padding-block:60px;min-height:0}
 [data-plate="maritime"] [data-take="3"] .fl-chapter-support{width:100%;margin-top:54px}
 [data-plate="maritime"] [data-take="4"] .fl-chapter-copy{padding:28px 24px}
 [data-plate="maritime"] [data-take="5"] .fl-chapter-copy{display:block}
 [data-plate="maritime"] [data-take="5"] .fl-heading{font-size:12vw}
 [data-plate="maritime"] [data-take="5"] .fl-grid{padding-block:48px}
 .magnify img{height:55svh}
 [data-plate="maritime"] .fl-finale .fl-heading{font-size:16vw}
 .end-print{top:100%;font-size:92vw}
}
@media (prefers-reduced-motion:no-preference){
 @supports (animation-timeline:view()){
  @keyframes room-arrival{from{transform:scale(1.22);opacity:.48}to{transform:none;opacity:1}}
  @keyframes airflow{from{transform:translateY(-7%) scale(.32);opacity:0}to{transform:none;opacity:.95}}
  @keyframes light{from{opacity:0}to{opacity:1}}
  @keyframes dial-in{from{transform:rotate(-110deg) scale(.67);opacity:0}to{transform:none;opacity:.88}}
  @keyframes deposit{from{transform:translate(-12vw,6vw) rotate(-19deg);opacity:.28}to{transform:none;opacity:1}}
  @keyframes print-in{from{transform:translateY(16vh) rotate(13deg);opacity:.2}to{transform:none;opacity:1}}
  @keyframes roll{from{transform:scale(1.45) translateX(-10%)}to{transform:scale(1.05) translateX(2%)}}
  @keyframes title-run{from{transform:translateX(-30%)}to{transform:none}}
  @keyframes paper-pan{from{transform:scale(1.55) translateX(15%)}to{transform:scale(1.1) translateX(-3%)}}
  @keyframes turn{from{transform:translateY(-50%) rotate(-100deg)}to{transform:translateY(-50%) rotate(35deg)}}
  .room-study img{animation:room-arrival linear both;animation-timeline:view();animation-range:entry 0% cover 54%}
  .flow-window svg g{animation:airflow linear both;animation-timeline:--pass;animation-range:entry 18% contain 74%}
  .readings .scale{animation:dial-in linear both;animation-timeline:--pass;animation-range:entry 5% cover 52%}
  .daybreak img:last-child{animation:light linear both;animation-timeline:--pass;animation-range:entry 50% contain 90%}
  .print-table{animation:print-in linear both;animation-timeline:--pass;animation-range:entry 0% entry 85%}
  .brayer{animation:roll linear both;animation-timeline:--pass;animation-range:entry 0% exit 55%}
  [data-plate="maritime"] [data-take="2"] .fl-heading{animation:title-run linear both;animation-timeline:--pass;animation-range:entry 16% entry 96%}
  .wave-pass{animation:deposit linear both;animation-timeline:--pass;animation-range:entry 62% contain 75%}
  .edge img{animation:paper-pan linear both;animation-timeline:--pass;animation-range:entry 0% exit 82%}
  .end-print{animation:turn linear both;animation-timeline:--pass;animation-range:entry 0% exit 90%}
  @media (min-height:520px){
    [data-plate="landscape"] :is([data-take="2"],[data-take="4"]),
    [data-plate="maritime"] :is([data-take="2"],[data-take="3"],[data-take="4"]){min-height:160svh}
    [data-plate="landscape"] :is([data-take="2"],[data-take="4"]) .fl-grid,
    [data-plate="maritime"] :is([data-take="2"],[data-take="3"],[data-take="4"]) .fl-grid{position:sticky;top:0;min-height:100svh}
  }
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
