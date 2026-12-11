import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';

function setupBrowserEnv(initialConsent = null) {
  const storageMap = new Map();
  if (initialConsent !== null) {
    storageMap.set('pstudio_analytics_consent', initialConsent);
  }
  const fetchCalls = [];
  const windowListeners = new Map();

  const localStorageMock = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k),
  };
  const sessionStorageMock = {
    getItem: (k) => (storageMap.has(`s:${k}`) ? storageMap.get(`s:${k}`) : null),
    setItem: (k, v) => storageMap.set(`s:${k}`, String(v)),
    removeItem: (k) => storageMap.delete(`s:${k}`),
  };

  globalThis.window = {
    location: { search: '', pathname: '/', origin: 'https://photoshop.webtoolocean.com' },
    localStorage: localStorageMock,
    sessionStorage: sessionStorageMock,
    addEventListener: (type, fn) => {
      if (!windowListeners.has(type)) windowListeners.set(type, new Set());
      windowListeners.get(type).add(fn);
    },
    removeEventListener: (type, fn) => {
      windowListeners.get(type)?.delete(fn);
    },
    dispatchEvent: (evt) => {
      windowListeners.get(evt.type)?.forEach((fn) => fn(evt));
    },
  };
  globalThis.localStorage = localStorageMock;
  globalThis.sessionStorage = sessionStorageMock;
  globalThis.document = {
    title: 'Photoshop Studio',
    referrer: '',
    visibilityState: 'visible',
  };
  globalThis.fetch = async (url, opts) => {
    fetchCalls.push({ url, opts, body: JSON.parse(opts.body) });
    return { ok: true, json: async () => ({ ok: true }) };
  };

  return { storageMap, fetchCalls };
}

function createReactMockHarness() {
  let states = [];
  let refs = [];
  let effects = [];
  let stateIdx = 0;
  let refIdx = 0;
  let effectIdx = 0;
  let currentComponent = null;

  const flushEffects = () => {
    for (const eff of effects) {
      if (eff.shouldRun) {
        if (typeof eff.cleanup === 'function') eff.cleanup();
        eff.cleanup = eff.fn();
        eff.shouldRun = false;
      }
    }
  };

  const render = (Component) => {
    currentComponent = Component;
    stateIdx = 0;
    refIdx = 0;
    effectIdx = 0;
    Component();
    flushEffects();
  };

  const rerender = () => {
    if (currentComponent) render(currentComponent);
  };

  const unmount = () => {
    for (const eff of effects) {
      if (typeof eff.cleanup === 'function') eff.cleanup();
    }
    states = [];
    refs = [];
    effects = [];
  };

  const reactApi = {
    useState: (init) => {
      const idx = stateIdx++;
      if (!(idx in states)) {
        states[idx] = typeof init === 'function' ? init() : init;
      }
      const setState = (next) => {
        const nextVal = typeof next === 'function' ? next(states[idx]) : next;
        if (!Object.is(nextVal, states[idx])) {
          states[idx] = nextVal;
          rerender();
        }
      };
      return [states[idx], setState];
    },
    useRef: (init) => {
      const idx = refIdx++;
      if (!(idx in refs)) {
        refs[idx] = { current: init };
      }
      return refs[idx];
    },
    useEffect: (fn, deps) => {
      const idx = effectIdx++;
      const prev = effects[idx];
      const changed =
        !prev ||
        !deps ||
        !prev.deps ||
        deps.length !== prev.deps.length ||
        deps.some((d, i) => !Object.is(d, prev.deps[i]));
      effects[idx] = {
        fn,
        deps,
        cleanup: prev?.cleanup,
        shouldRun: changed,
      };
    },
  };

  return { reactApi, render, rerender, unmount };
}

let routerState = { pathname: '/' };
let authState = { user: null, isAuthLoading: true };
let activeHarness = null;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'react') return { url: 'mock://react', shortCircuit: true };
    if (specifier === 'react-router-dom') return { url: 'mock://router', shortCircuit: true };
    if (specifier === '@/auth/AuthContext') return { url: 'mock://auth-ctx', shortCircuit: true };
    if (specifier === '@/config/firebase') return { url: 'mock://firebase', shortCircuit: true };
    if (specifier.startsWith('@/')) {
      const resolved = new URL(`../src/${specifier.slice(2)}.js`, import.meta.url).href;
      return { url: resolved, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.jsx')) {
      return {
        format: 'module',
        source: fs.readFileSync(new URL(url), 'utf8'),
        shortCircuit: true,
      };
    }
    if (url === 'mock://react') {
      return {
        format: 'module',
        source: `
          export const useState = (...a) => globalThis.__reactMock.useState(...a);
          export const useRef = (...a) => globalThis.__reactMock.useRef(...a);
          export const useEffect = (...a) => globalThis.__reactMock.useEffect(...a);
        `,
        shortCircuit: true,
      };
    }
    if (url === 'mock://router') {
      return {
        format: 'module',
        source: `export const useLocation = () => globalThis.__routerState;`,
        shortCircuit: true,
      };
    }
    if (url === 'mock://auth-ctx') {
      return {
        format: 'module',
        source: `export const useAuth = () => globalThis.__authState;`,
        shortCircuit: true,
      };
    }
    if (url === 'mock://firebase') {
      return {
        format: 'module',
        source: `export const auth = { currentUser: null };`,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const originalFetch = globalThis.fetch;

test('Previously granted consent starts tracking on page load even while isAuthLoading is true', async () => {
  const { fetchCalls, storageMap } = setupBrowserEnv('granted');
  const harness = createReactMockHarness();
  activeHarness = harness;
  globalThis.__reactMock = harness.reactApi;
  globalThis.__routerState = { pathname: '/' };
  globalThis.__authState = { user: null, isAuthLoading: true };

  try {
    const { AnalyticsTracker, resetAnalyticsTrackerDedup } = await import(
      '../src/components/analytics/AnalyticsTracker.jsx'
    );
    resetAnalyticsTrackerDedup();
    harness.render(AnalyticsTracker);

    // Give microtasks a tick for async postAnalytics fetch
    await new Promise((r) => setTimeout(r, 10));

    assert.equal(storageMap.has('pstudio_visitor_id'), true);
    assert.equal(storageMap.has('s:pstudio_session_id'), true);
    assert.ok(fetchCalls.some((c) => c.url === '/api/analytics/session'));
    assert.ok(fetchCalls.some((c) => c.url === '/api/analytics/track' && c.body.kind === 'pageview'));
  } finally {
    harness.unmount();
    globalThis.fetch = originalFetch;
  }
});

test('No consent means no tracking on page load', async () => {
  const { fetchCalls, storageMap } = setupBrowserEnv(null);
  const harness = createReactMockHarness();
  globalThis.__reactMock = harness.reactApi;
  globalThis.__routerState = { pathname: '/' };
  globalThis.__authState = { user: null, isAuthLoading: false };

  try {
    const { AnalyticsTracker, resetAnalyticsTrackerDedup } = await import(
      '../src/components/analytics/AnalyticsTracker.jsx'
    );
    resetAnalyticsTrackerDedup();
    harness.render(AnalyticsTracker);
    await new Promise((r) => setTimeout(r, 10));

    assert.equal(fetchCalls.length, 0);
    assert.equal(storageMap.has('pstudio_visitor_id'), false);
    assert.equal(storageMap.has('s:pstudio_session_id'), false);
  } finally {
    harness.unmount();
    globalThis.fetch = originalFetch;
  }
});

test('Granting consent starts tracking immediately and withdrawing consent stops tracking and cleans up', async () => {
  const { fetchCalls, storageMap } = setupBrowserEnv(null);
  const harness = createReactMockHarness();
  globalThis.__reactMock = harness.reactApi;
  globalThis.__routerState = { pathname: '/' };
  globalThis.__authState = { user: null, isAuthLoading: false };

  try {
    const { AnalyticsTracker, resetAnalyticsTrackerDedup } = await import(
      '../src/components/analytics/AnalyticsTracker.jsx'
    );
    const { setAnalyticsConsent } = await import('../src/utils/firstPartyAnalytics.js');
    resetAnalyticsTrackerDedup();
    harness.render(AnalyticsTracker);
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(fetchCalls.length, 0);

    // Grant consent -> starts immediately
    setAnalyticsConsent('granted');
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(storageMap.has('pstudio_visitor_id'), true);
    assert.equal(storageMap.has('s:pstudio_session_id'), true);
    assert.ok(fetchCalls.some((c) => c.url === '/api/analytics/session'));
    assert.ok(fetchCalls.some((c) => c.url === '/api/analytics/track' && c.body.kind === 'pageview'));

    const countBeforeWithdraw = fetchCalls.length;
    // Withdraw consent -> cleans up IDs and stops tracking
    setAnalyticsConsent('denied');
    assert.equal(storageMap.has('pstudio_visitor_id'), false);
    assert.equal(storageMap.has('s:pstudio_session_id'), false);

    // Re-granting consent on the same route starts tracking again cleanly
    setAnalyticsConsent('granted');
    await new Promise((r) => setTimeout(r, 10));
    assert.ok(fetchCalls.length > countBeforeWithdraw);
    assert.equal(storageMap.has('pstudio_visitor_id'), true);
  } finally {
    harness.unmount();
    globalThis.fetch = originalFetch;
  }
});

test('Reloading with granted consent does not require Cookie Settings interaction and StrictMode remount does not duplicate pageviews', async () => {
  const { fetchCalls } = setupBrowserEnv('granted');
  const harness1 = createReactMockHarness();
  globalThis.__reactMock = harness1.reactApi;
  globalThis.__routerState = { pathname: '/' };
  globalThis.__authState = { user: null, isAuthLoading: false };

  try {
    const { AnalyticsTracker, resetAnalyticsTrackerDedup } = await import(
      '../src/components/analytics/AnalyticsTracker.jsx'
    );
    resetAnalyticsTrackerDedup();

    // First mount (simulating StrictMode mount)
    harness1.render(AnalyticsTracker);
    await new Promise((r) => setTimeout(r, 10));
    const pageviewsAfterFirst = fetchCalls.filter(
      (c) => c.url === '/api/analytics/track' && c.body.kind === 'pageview'
    ).length;
    assert.equal(pageviewsAfterFirst, 1);

    // Immediate remount on same session + path (simulating StrictMode remount)
    harness1.unmount();
    const harness2 = createReactMockHarness();
    globalThis.__reactMock = harness2.reactApi;
    harness2.render(AnalyticsTracker);
    await new Promise((r) => setTimeout(r, 10));
    const pageviewsAfterRemount = fetchCalls.filter(
      (c) => c.url === '/api/analytics/track' && c.body.kind === 'pageview'
    ).length;
    assert.equal(pageviewsAfterRemount, 1);
    harness2.unmount();

    // Simulate full page reload (dedup state reset on fresh page load)
    resetAnalyticsTrackerDedup();
    const harness3 = createReactMockHarness();
    globalThis.__reactMock = harness3.reactApi;
    harness3.render(AnalyticsTracker);
    await new Promise((r) => setTimeout(r, 10));
    const pageviewsAfterReload = fetchCalls.filter(
      (c) => c.url === '/api/analytics/track' && c.body.kind === 'pageview'
    ).length;
    assert.equal(pageviewsAfterReload, 2);
    harness3.unmount();
  } finally {
    globalThis.fetch = originalFetch;
  }
});
