import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

import {
  buildFlagshipMotionRuntime,
  FLAGSHIP_PUBLIC_MOTION_GLOBAL,
  FLAGSHIP_PUBLIC_MOTION_MAX_BYTES,
} from '../packages/runtime/motion.mjs';

class Target {
  constructor(attributes = {}) {
    this.attributes = new Map(Object.entries(attributes));
  }

  getAttribute(name) { return this.attributes.get(name) ?? null; }

  setAttribute(name, value) { this.attributes.set(name, String(value)); }
}

function execute({ reduced = false, observerMode = 'missing', eligible = true } = {}) {
  const root = new Target({
    'data-fl-renderer': eligible ? 'kannon-flagship-public-runtime-v1' : 'another-renderer',
  });
  const targets = [new Target(), new Target(), new Target()];
  const media = {
    matches: reduced,
    change: null,
    addEventListener(type, handler) { if (type === 'change') this.change = handler; },
    removeEventListener(type, handler) { if (type === 'change' && this.change === handler) this.change = null; },
  };
  const instances = [];
  const context = {
    document: {
      documentElement: root,
      querySelectorAll(selector) { return selector === '[data-fl-reveal]' ? targets : []; },
    },
    matchMedia() { return media; },
  };
  if (observerMode !== 'missing') {
    context.IntersectionObserver = class {
      constructor(callback) {
        if (observerMode === 'throw') throw new Error('observer unavailable');
        this.callback = callback;
        this.observed = [];
        this.disconnected = false;
        instances.push(this);
      }

      observe(target) { this.observed.push(target); }

      unobserve(target) { this.observed = this.observed.filter((item) => item !== target); }

      disconnect() { this.disconnected = true; this.observed = []; }
    };
  }
  runInNewContext(buildFlagshipMotionRuntime().content, context);
  return { context, root, targets, media, instances, api: context[FLAGSHIP_PUBLIC_MOTION_GLOBAL] };
}

test('motion bundle is deterministic, deeply frozen, finite, and below its byte cap', () => {
  const first = buildFlagshipMotionRuntime();
  const second = buildFlagshipMotionRuntime();
  assert.deepEqual(first, second);
  assert.equal(Object.isFrozen(first), true);
  assert.equal(Object.isFrozen(first.contract.motion), true);
  assert.ok(first.byteSize <= FLAGSHIP_PUBLIC_MOTION_MAX_BYTES);
  assert.equal(first.contract.motion.ambientLoop, false);
  assert.equal(first.contract.motion.contentMutation, false);
  assert.deepEqual(first.contract.motion.allowedProperties, ['transform', 'opacity']);
});

test('no observer fails open to complete readable content', () => {
  const { root, targets, api } = execute();
  assert.equal(root.getAttribute('data-fl-motion-state'), 'fallback');
  assert.ok(targets.every((target) => target.getAttribute('data-fl-reveal-state') === 'seen'));
  assert.equal(api.snapshot().observerCount, 0);
});

test('reduced motion settles immediately without constructing an observer', () => {
  const { root, targets, instances, api } = execute({ reduced: true, observerMode: 'normal' });
  assert.equal(root.getAttribute('data-fl-motion-state'), 'reduced');
  assert.equal(instances.length, 0);
  assert.equal(api.snapshot().reduced, true);
  assert.ok(targets.every((target) => target.getAttribute('data-fl-reveal-state') === 'seen'));
});

test('normal observation is one-shot and reaches a settled state', () => {
  const { root, targets, instances, api } = execute({ observerMode: 'normal' });
  assert.equal(root.getAttribute('data-fl-motion-state'), 'active');
  assert.ok(targets.every((target) => target.getAttribute('data-fl-reveal-state') === 'pending'));
  assert.equal(instances.length, 1);
  instances[0].callback(targets.map((target) => ({ isIntersecting: true, target })));
  assert.equal(root.getAttribute('data-fl-motion-state'), 'settled');
  assert.ok(targets.every((target) => target.getAttribute('data-fl-reveal-state') === 'seen'));
  assert.equal(api.snapshot().observerCount, 0);
});

test('throwing observer and a live reduced-motion preference change both fail open', () => {
  const throwing = execute({ observerMode: 'throw' });
  assert.equal(throwing.root.getAttribute('data-fl-motion-state'), 'fallback');

  const live = execute({ observerMode: 'normal' });
  live.media.matches = true;
  live.media.change();
  assert.equal(live.root.getAttribute('data-fl-motion-state'), 'reduced');
  assert.ok(live.targets.every((target) => target.getAttribute('data-fl-reveal-state') === 'seen'));
});

test('controller start and teardown are idempotent and ineligible documents no-op', () => {
  const active = execute({ observerMode: 'normal' });
  const first = active.api.start();
  const second = active.api.start();
  assert.equal(first.started, true);
  assert.equal(second.started, true);
  assert.equal(active.instances.length, 1);
  assert.equal(active.api.teardown().rootState, 'destroyed');
  assert.equal(active.api.teardown().rootState, 'destroyed');
  assert.equal(active.media.change, null);

  const ineligible = execute({ eligible: false, observerMode: 'normal' });
  assert.equal(ineligible.api.snapshot().started, false);
  assert.equal(ineligible.instances.length, 0);
});

test('runtime source has no network, persistence, dynamic code, content mutation, broad style write, clock, random, or ambient loop authority', () => {
  const source = buildFlagshipMotionRuntime().content;
  for (const pattern of [
    /\bfetch\b/, /XMLHttpRequest/, /WebSocket/, /sendBeacon/,
    /localStorage|sessionStorage|indexedDB|document\.cookie/,
    /\beval\s*\(|\bFunction\s*\(|\bimport\s*\(/,
    /innerHTML|outerHTML|insertAdjacentHTML|document\.write/,
    /\.style\b/, /Math\.random|Date\.now|performance\.now/,
    /setInterval|setTimeout|requestAnimationFrame/,
  ]) assert.doesNotMatch(source, pattern);
});
