import { deepFreeze, sha256Bytes } from './canonical.mjs';

export const FLAGSHIP_PUBLIC_MOTION_ID = 'kannon-flagship-public-motion-v1';
export const FLAGSHIP_PUBLIC_MOTION_GLOBAL = '__KANNON_FLAGSHIP_PUBLIC_MOTION_V1__';
export const FLAGSHIP_PUBLIC_MOTION_MAX_BYTES = 16_384;

export const FLAGSHIP_PUBLIC_MOTION_CONTRACT = deepFreeze({
  schemaVersion: 1,
  runtimeId: FLAGSHIP_PUBLIC_MOTION_ID,
  globalName: FLAGSHIP_PUBLIC_MOTION_GLOBAL,
  enhancement: 'progressive-fail-open',
  selectors: {
    reveal: '[data-fl-reveal]',
  },
  states: {
    root: ['active', 'settled', 'reduced', 'fallback', 'destroyed'],
    reveal: ['pending', 'seen'],
  },
  motion: {
    allowedProperties: ['transform', 'opacity'],
    finite: true,
    ambientLoop: false,
    contentMutation: false,
  },
  reducedMotionFinal: {
    root: 'reduced',
    reveal: 'seen',
  },
});

const MOTION_SOURCE = `(function () {
  "use strict";
  var ID = "${FLAGSHIP_PUBLIC_MOTION_ID}";
  var GLOBAL = "${FLAGSHIP_PUBLIC_MOTION_GLOBAL}";
  var prior = globalThis[GLOBAL];
  if (prior && prior.runtimeId === ID && typeof prior.start === "function") {
    prior.start();
    return;
  }
  var doc = globalThis.document;
  var root = doc && doc.documentElement;
  var observer = null;
  var motionQuery = null;
  var preferenceListening = false;
  var started = false;

  function nodes() {
    return doc && typeof doc.querySelectorAll === "function"
      ? Array.from(doc.querySelectorAll("[data-fl-reveal]"))
      : [];
  }

  function state(target, value) {
    if (target && typeof target.setAttribute === "function") {
      target.setAttribute("data-fl-reveal-state", value);
    }
  }

  function disconnect() {
    if (observer && typeof observer.disconnect === "function") {
      try { observer.disconnect(); } catch (error) { /* readable state remains authoritative */ }
    }
    observer = null;
  }

  function settle(mode) {
    disconnect();
    nodes().forEach(function (target) { state(target, "seen"); });
    if (root && typeof root.setAttribute === "function") {
      root.setAttribute("data-fl-motion-state", mode);
    }
  }

  function snapshot() {
    var counts = { pending: 0, seen: 0 };
    nodes().forEach(function (target) {
      var value = typeof target.getAttribute === "function"
        ? target.getAttribute("data-fl-reveal-state") || "seen"
        : "seen";
      if (Object.prototype.hasOwnProperty.call(counts, value)) counts[value] += 1;
    });
    return Object.freeze({
      runtimeId: ID,
      started: started,
      reduced: Boolean(motionQuery && motionQuery.matches),
      rootState: root && typeof root.getAttribute === "function"
        ? root.getAttribute("data-fl-motion-state") || "settled"
        : "destroyed",
      revealCounts: Object.freeze(counts),
      observerCount: observer ? 1 : 0,
      ambientLoop: false
    });
  }

  function activate() {
    disconnect();
    if (motionQuery && motionQuery.matches) {
      settle("reduced");
      return;
    }
    if (typeof globalThis.IntersectionObserver !== "function") {
      settle("fallback");
      return;
    }
    var targets = nodes().filter(function(node){return node.id!=="machine-proof";});
    if (targets.length === 0) {
      settle("settled");
      return;
    }
    try {
      observer = new globalThis.IntersectionObserver(function (entries) {
        try {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            state(entry.target, "seen");
            observer.unobserve(entry.target);
          });
          var pending = nodes().some(function (target) {
            return target.getAttribute("data-fl-reveal-state") === "pending";
          });
          if (!pending) {
            disconnect();
            root.setAttribute("data-fl-motion-state", "settled");
          }
        } catch (error) {
          settle("fallback");
        }
      }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
      targets.forEach(function (target) { state(target, "pending"); });
      root.setAttribute("data-fl-motion-state", "active");
      targets.forEach(function (target) { observer.observe(target); });
    } catch (error) {
      settle("fallback");
    }
  }

  function onPreferenceChange() {
    if (started) activate();
  }

  var interactions;
  function instruments() {
    if (!doc.querySelector || !globalThis.AbortController) return;
    interactions = new AbortController();
    var options={signal:interactions.signal};
    function find(selector){return doc.querySelector(selector);}
    function on(el,type,fn){el.addEventListener(type,fn,options);}
    function transform(el,value,duration) {
      if (!el.animate) return;
      var prior=el.getAnimations().filter(function(a){return a.id==="plate-control";});
      var start=globalThis.getComputedStyle(el).transform;
      prior.forEach(function(animation){animation.cancel();});
      el.animate([{transform:start},{transform:value}],{
        id:"plate-control",duration:motionQuery && motionQuery.matches?0:duration,
        easing:"cubic-bezier(.19,.7,.2,1)",fill:"forwards"
      });
    }
    var slider=find("#offset");
    if(slider){
      slider.disabled=false;
      find("#align").disabled=false;
      var red=find(".red-ink");
      var sheet=find(".proof-sheet");
      function moveInk(value,duration){
        slider.value=String(Math.round(value));
        var delta=Number(slider.value);
        transform(red,"translateX("+(delta/4)+"%)",duration);
        find("#status").setAttribute("data-fit",String(delta===0));
        slider.setAttribute("aria-valuetext",delta===0?"In register":Math.abs(delta)+(delta<0?" units left":" units right"));
      }
      on(slider,"input",function(){moveInk(slider.value,0);});
      on(find("#align"),"click",function(){moveInk(0,340);});
      var origin;
      on(sheet,"pointerdown",function(e){
        origin={x:e.clientX,offset:Number(slider.value)};
        sheet.setPointerCapture(e.pointerId);
      });
      on(sheet,"pointermove",function(e){
        if(!sheet.hasPointerCapture(e.pointerId) || !origin)return;
        moveInk(origin.offset+(e.clientX-origin.x)*400/sheet.clientWidth,0);
      });
      on(sheet,"pointerup",function(){if(Math.abs(Number(slider.value))<=3)moveInk(0,140);});
      moveInk(slider.value,0);
    }
    var stack=find(".stack");
    if(stack){
      var hero=find(".fl-hero");
      on(hero,"pointermove",function(e){
        if(e.pointerType!=="mouse"||motionQuery && motionQuery.matches)return;
        var rect=hero.getBoundingClientRect();
        var x=e.clientX/rect.width-.5;
        var y=(e.clientY-rect.top)/rect.height-.5;
        transform(stack,"rotateX("+(-y*22)+"deg) rotateY("+(x*24)+"deg) rotate("+(-9+6*x)+"deg)",320);
      });
      on(hero,"pointerleave",function(){transform(stack,"rotate(-9deg)",500);});
    }
    var detail=find(".magnify");
    if(detail){
      var zoom=detail.querySelector("input"),print=detail.querySelector("img");
      var windowBox=print.parentElement;
      function inspect(x,y){
        transform(print,zoom.checked?"translate("+((.34-x)*100)+"%,"+((.36-y)*100)+"%) scale(2)":"scale(1)",180);
      }
      on(zoom,"change",function(){inspect(.34,.36);});
      on(windowBox,"click",function(){zoom.checked=!zoom.checked;inspect(.34,.36);});
      on(windowBox,"pointermove",function(e){
        if(!zoom.checked||e.pointerType!=="mouse"||motionQuery && motionQuery.matches)return;
        var box=windowBox.getBoundingClientRect();
        inspect((e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height);
      });
    }
  }

  function start() {
    if (started) return snapshot();
    if (!doc || !root || root.getAttribute("data-fl-renderer") !== "kannon-flagship-public-runtime-v1") {
      return snapshot();
    }
    started = true;
    motionQuery = typeof globalThis.matchMedia === "function"
      ? globalThis.matchMedia("(prefers-reduced-motion: reduce)")
      : null;
    if (motionQuery && typeof motionQuery.addEventListener === "function" && !preferenceListening) {
      motionQuery.addEventListener("change", onPreferenceChange);
      preferenceListening = true;
    }
    activate();
    instruments();
    return snapshot();
  }

  function teardown() {
    if(interactions)interactions.abort();
    disconnect();
    if (motionQuery && typeof motionQuery.removeEventListener === "function" && preferenceListening) {
      motionQuery.removeEventListener("change", onPreferenceChange);
    }
    preferenceListening = false;
    started = false;
    settle("destroyed");
    return snapshot();
  }

  var api = Object.freeze({
    runtimeId: ID,
    start: start,
    teardown: teardown,
    snapshot: snapshot
  });
  globalThis[GLOBAL] = api;
  start();
}());`
  .split('\n')
  .map((line) => line.trim())
  .filter(Boolean)
  .join('\n');

export function buildFlagshipMotionRuntime({ runtimeBytesMax = FLAGSHIP_PUBLIC_MOTION_MAX_BYTES } = {}) {
  if (!Number.isInteger(runtimeBytesMax)
    || runtimeBytesMax < 1
    || runtimeBytesMax > FLAGSHIP_PUBLIC_MOTION_MAX_BYTES) {
    throw new TypeError(
      `runtimeBytesMax must be an integer from 1 to ${FLAGSHIP_PUBLIC_MOTION_MAX_BYTES}`,
    );
  }
  const byteSize = Buffer.byteLength(MOTION_SOURCE, 'utf8');
  if (byteSize > runtimeBytesMax) {
    throw new RangeError(`public motion runtime exceeds its ${runtimeBytesMax}-byte contract (${byteSize})`);
  }
  return deepFreeze({
    runtimeId: FLAGSHIP_PUBLIC_MOTION_ID,
    content: MOTION_SOURCE,
    byteSize,
    sha256: sha256Bytes(MOTION_SOURCE),
    contract: FLAGSHIP_PUBLIC_MOTION_CONTRACT,
  });
}
