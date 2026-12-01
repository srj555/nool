const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Exercise the real app state and lifecycle with a small browser/React harness.
// Layout, real focus, and animation remain covered by the browser UAT pass.
const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));
function boot(options = {}) {
  let url = new URL(options.url || 'https://nool.example/#/');
  const listeners = new Map(), storage = options.storage || new Map(), timers = new Map(), syncs = [];
  const env = { batching: false, pending: [], cursor: 0, records: [{ url: url.href, state: options.historyState || null, restoration: 'auto' }] };
  const fire = name => (listeners.get(name) || []).forEach(fn => fn({ type: name }));
  const nativeRestore = () => {
    if (!options.nativeScrollRestoration || history.scrollRestoration !== 'auto') return;
    const el = app.els[app.top().k];
    if (el) {
      el.scrollTop = 0;
      app.renderVals().tabs.flatMap(tab => tab.entries).find(entry => entry.active).onScr({ currentTarget: el });
    }
  };
  const history = {
    get state() { return env.records[env.cursor].state; },
    get scrollRestoration() { return env.records[env.cursor].restoration || 'auto'; },
    set scrollRestoration(value) { env.records[env.cursor].restoration = value; },
    replaceState(state, title, href) { const restoration = history.scrollRestoration; url = new URL(href, url); env.records[env.cursor] = { url: url.href, state: plain(state), restoration }; },
    pushState(state, title, href) { const restoration = history.scrollRestoration; url = new URL(href, url); env.records.splice(env.cursor + 1); env.records.push({ url: url.href, state: plain(state), restoration }); env.cursor += 1; },
    back() { if (!env.cursor) return; env.cursor -= 1; url = new URL(env.records[env.cursor].url); fire('popstate'); nativeRestore(); fire('hashchange'); },
    forward() { if (env.cursor >= env.records.length - 1) return; env.cursor += 1; url = new URL(env.records[env.cursor].url); fire('popstate'); nativeRestore(); fire('hashchange'); }
  };
  function apply(component, updates) {
    const previous = component.state, callbacks = [];
    let changed = false;
    for (const [update, callback] of updates) {
      const patch = typeof update === 'function' ? update(component.state, component.props) : update;
      if (patch) { component.state = { ...component.state, ...patch }; changed = true; }
      if (callback) callbacks.push(callback);
    }
    if (changed && component.mounted) component.componentDidUpdate(component.props, previous);
    callbacks.forEach(callback => callback.call(component));
  }
  class FakeComponent {
    constructor(props) { this.props = props; }
    setState(update, callback) {
      if (env.batching) env.pending.push([this, update, callback]);
      else apply(this, [[update, callback]]);
    }
  }
  const window = {
    get location() { return url; }, history,
    matchMedia: () => ({ matches: !!options.reduced }),
    addEventListener(name, fn) { listeners.set(name, [...(listeners.get(name) || []), fn]); },
    removeEventListener(name, fn) { listeners.set(name, (listeners.get(name) || []).filter(item => item !== fn)); },
    NoolExperience: { sync: value => syncs.push(plain(value)), dispose() {} }
  };
  const context = vm.createContext({
    window, history, URL, URLSearchParams, console,
    document: { getElementById: id => id === 'tpl' ? { content: { childNodes: [] } } : {} },
    navigator: { vibrate() {} },
    React: { Component: FakeComponent, createElement() {}, Fragment: 'fragment' },
    ReactDOM: { createRoot: () => ({ render() {} }) },
    localStorage: {
      getItem(key) { if (options.storageThrows) throw new Error('Storage denied'); return storage.get(key) ?? null; },
      setItem(key, value) { if (options.storageThrows) throw new Error('Storage denied'); storage.set(key, value); }
    },
    setTimeout(fn, ms) { const id = timers.size + 1; timers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timers.delete(id); }
  });
  vm.runInContext(source + '\n;globalThis.testAPI = { Component, cleanShopping, cleanFilters, shoppingPayload, parseRouteHash, routeHash, navigationFromHash, checkoutErrors, SHOP_KEY, NAV_KEY };', context);
  const api = context.testAPI, app = new api.Component({});
  if (options.mountScreens) Object.values(app.state.stacks).flat().forEach(screen => app.screenRef(screen.k)({ scrollTop: 0 }));
  app.mounted = true; app.componentDidMount();
  return {
    app, api, storage, history, syncs, env, timers, fire,
    get url() { return url; },
    batch(fn) { env.batching = true; fn(); env.batching = false; const pending = env.pending.splice(0); if (pending.length) apply(app, pending.map(([, update, callback]) => [update, callback])); },
    active() { return app.renderVals().tabs.flatMap(tab => tab.entries).find(entry => entry.active); },
    hash(hash) { url.hash = hash; env.records.splice(env.cursor + 1); env.records.push({ url: url.href, state: null }); env.cursor += 1; fire('hashchange'); }
  };
}

test('shopping storage is validated, versioned, deduplicated, and quantity-limited', () => {
  const { api } = boot();
  const cleaned = api.cleanShopping({ version: 1, bag: [
    { pid: 'e1', size: 'M', qty: 8 }, { pid: 'e1', size: 'M', qty: 5 },
    { pid: 'missing', size: 'M', qty: 1 }, { pid: 'e2', size: 'XXL', qty: 2 },
    { pid: 'e2', size: 'S', qty: -2 }, { pid: 'e2', size: 'S', qty: 1.5 }, null
  ], saved: ['e1', 'e1', 'missing'], follow: ['maya', 'maya', 'missing'], mySize: 'M' });
  assert.deepEqual(plain(cleaned), { bag: [{ pid: 'e1', size: 'M', qty: 9 }], saved: ['e1'], follow: ['maya'], mySize: 'M' });
  assert.equal(api.cleanShopping({ version: 999, bag: [{ pid: 'e1', size: 'M', qty: 1 }] }).bag.length, 0);
  assert.equal(api.cleanFilters(null).sort, 'rec');
});

test('corrupt or unavailable storage leaves a usable, nonblocking app', () => {
  const storage = new Map([['nool:shopping:v1', '{invalid']]);
  const a = boot({ storage });
  assert.equal(a.app.state.splash, false);
  a.app.perform('add', 'e1', 'S');
  assert.equal(a.app.renderVals().bagCount, 1);
  const b = boot({ storageThrows: true });
  b.app.perform('add', 'e1', 'S');
  assert.equal(b.app.state.bag.length, 1);
  assert.equal(b.app.state.storageAvailable, false);
});

test('only shopping preferences persist; sample and entered checkout details do not', () => {
  const b = boot();
  b.app.fillDemo(); b.app.toggleSave('e2'); b.app.toggleFollow('maya');
  b.app.setState({ mySize: 'L' }); b.app.perform('add', 'e1', 'L');
  const value = JSON.parse(b.storage.get(b.api.SHOP_KEY));
  assert.deepEqual(Object.keys(value).sort(), ['bag', 'follow', 'mySize', 'saved', 'version']);
  assert.equal(JSON.stringify(value).includes('Alex'), false);
  assert.equal(JSON.stringify(b.history.state).includes('123 4567'), false);
  const reload = boot({ storage: b.storage, url: b.url.href, historyState: b.history.state });
  assert.equal(reload.app.state.bag[0].size, 'L');
  assert.equal(reload.app.state.saved[0], 'e2');
  assert.equal(reload.app.state.name, '');
});

test('batched adds and quantity edits are immediate, bounded, and stable after row removal', () => {
  const b = boot();
  b.batch(() => { b.app.perform('add', 'e1', 'M'); b.app.perform('add', 'e1', 'M'); });
  assert.equal(b.app.renderVals().bagCount, 2);
  for (let i = 0; i < 12; i += 1) b.app.changeQuantity('e1', 'M', 1);
  assert.equal(b.app.state.bag[0].qty, 9);
  assert.equal(b.active().lines[0].incDisabled, true);
  b.app.perform('add', 'e2', 'S');
  const originalLines = b.active().lines;
  originalLines[0].remove(); originalLines[1].inc();
  assert.equal(b.app.state.bag[0].pid, 'e2');
  assert.equal(b.app.state.bag[0].qty, 2);
  b.batch(() => { b.app.changeQuantity('e2', 'S', -1); b.app.changeQuantity('e2', 'S', -1); });
  assert.equal(b.app.state.bag.length, 0);
  b.app.undoRemove();
  assert.equal(b.app.state.bag[0].qty, 1);
});

test('Undo on checkout recalculates the same items and total used by demo completion', () => {
  const b = boot();
  b.app.perform('add', 'e1', 'M'); b.app.perform('add', 'e2', 'S');
  b.app.removeLine('e1', 'M'); b.app.checkoutNow();
  assert.equal(b.active().co.totStr, 'AED 204');
  b.app.undoRemove();
  assert.equal(b.active().co.lines.length, 2);
  assert.equal(b.active().co.totStr, 'AED 348');
  b.app.fillDemo(); b.app.place();
  assert.equal(b.app.top().r, 'done');
  assert.equal(b.app.state.order.total, 'AED 348');
  assert.equal(b.app.state.order.items.length, 2);
  assert.equal(b.app.state.bag.length, 2);
  assert.match(b.app.state.announcement, /No order was placed/);
});

test('checkout validates every completion path and sample-fill never submits', () => {
  const b = boot();
  b.app.perform('add', 'e1', 'S'); b.app.checkoutNow();
  b.app.place('apple');
  assert.equal(b.app.top().r, 'checkout');
  assert.equal(b.app.state.order, null);
  assert.equal(b.active().co.phoneBad, true);
  b.active().co.applePay();
  assert.equal(b.app.top().r, 'checkout');
  assert.equal(b.app.state.order, null);
  b.app.setState({ phone: 'abc' }); b.app.place();
  assert.equal(b.active().co.phoneBad, true);
  b.active().co.fillDemo(); b.active().co.place();
  assert.equal(b.app.top().r, 'done');
  assert.equal(b.app.state.bag.length, 1);
});

test('empty checkout links normalize to Bag; product and artist links survive reload', () => {
  const empty = boot({ url: 'https://nool.example/#/checkout' });
  assert.equal(empty.app.top().r, 'bag');
  assert.equal(empty.url.hash, '#/bag');
  assert.match(empty.app.state.announcement, /bag is empty/);
  for (const [hash, route, field, id] of [['#/product/e5', 'product', 'pid', 'e5'], ['#/artist/maya', 'artist', 'aid', 'maya']]) {
    const b = boot({ url: 'https://nool.example/' + hash });
    assert.equal(b.app.top().r, route);
    assert.equal(b.app.top()[field], id);
    const reload = boot({ url: b.url.href, historyState: b.history.state });
    assert.equal(reload.app.top()[field], id);
  }
  const invalid = boot({ url: 'https://nool.example/#/product/missing' });
  assert.equal(invalid.app.top().r, 'home');
  assert.equal(invalid.url.hash, '#/');
});

test('individual checkout items belong to their route, including restored tab stacks', () => {
  const b = boot({ url: 'https://nool.example/#/explore' });
  b.app.openProduct('e1'); b.app.perform('buy', 'e1', 'S');
  b.app.rootTo('home'); b.app.openProduct('e2'); b.app.perform('buy', 'e2', 'M');
  b.app.tabTo('shop');
  assert.equal(b.active().co.lines[0].name, 'Everyday Edit');
  assert.match(b.url.hash, /item=e1/);
  const reload = boot({ url: b.url.href, historyState: b.history.state });
  assert.equal(reload.active().co.lines[0].size, 'S');
  assert.equal(reload.app.state.name, '');
  reload.app.fillDemo(); reload.app.place();
  assert.equal(reload.app.state.order.items[0].pid, 'e1');
  assert.equal(reload.app.state.bag.length, 0);
});

test('browser Back/Forward restores route keys, tab stacks, search, and filters', () => {
  const b = boot();
  b.app.openProduct('e1'); const key = b.app.top().k;
  b.history.back(); assert.equal(b.app.top().r, 'home');
  b.history.forward(); assert.equal(b.app.top().k, key);
  b.app.tabTo('shop'); b.app.setState({ q: 'linen' }); b.app.setF({ types: ['Tops'], sort: 'lo' });
  const browseHash = b.url.hash;
  b.app.openProduct('e5'); const productKey = b.app.top().k;
  b.app.tabTo('studios');
  b.history.back();
  assert.equal(b.app.top().k, productKey);
  assert.equal(b.app.state.q, 'linen');
  b.history.back();
  assert.equal(b.url.hash, browseHash);
  assert.equal(b.app.top().r, 'browse');
  assert.deepEqual(plain(b.app.state.f.types), ['Tops']);
  b.history.forward(); assert.equal(b.app.top().pid, 'e5');
  b.history.forward(); assert.equal(b.app.state.tab, 'studios');
  assert.equal(b.api.routeHash(b.app.state), b.url.hash);
});

test('navigation controls have predictable roots and normal tabs retain scroll', () => {
  const b = boot({ url: 'https://nool.example/#/explore' });
  b.app.els[2] = { scrollTop: 180 };
  b.app.tabTo('studios'); b.app.tabTo('shop');
  assert.equal(b.app.els[2].scrollTop, 180);
  b.app.tabTo('shop'); assert.equal(b.app.els[2].scrollTop, 0);
  b.app.rootTo('home'); b.app.openProduct('e1'); b.app.tabTo('studios');
  b.app.renderVals().goHome(); assert.equal(b.app.top().r, 'home');
  b.app.perform('add', 'e1', 'S'); b.app.checkoutNow(); b.app.renderVals().goBag();
  assert.equal(b.app.top().r, 'bag');
  assert.equal(b.app.state.tab, 'bag');
});

test('typing and shopping rerenders keep the route identity stable for focus continuity', () => {
  const b = boot({ url: 'https://nool.example/#/explore' });
  const key = b.app.top().k, seq = b.app.state.seq, historyCount = b.env.records.length;
  b.active().onQ({ target: { value: 'linen' } });
  b.app.toggleSave('e1');
  assert.equal(b.app.top().k, key);
  assert.equal(b.app.state.seq, seq);
  assert.equal(b.env.records.length, historyCount);
  assert.equal(b.syncs.at(-1).routeKey, key);
  assert.equal(b.app.renderVals().tabs.flatMap(tab => tab.entries).filter(entry => entry.active).length, 1);
});

test('live scroll survives older Back/Forward snapshots and checkpoints before reload', () => {
  const b = boot();
  b.app.els[1] = { scrollTop: 0 };
  b.app.tabTo('shop');
  b.app.els[2] = { scrollTop: 700 };
  b.active().onScr({ currentTarget: b.app.els[2] });
  // No timer or outgoing write yet: both history entries still contain y=0.
  assert.equal(b.history.state[b.api.NAV_KEY].scroll[2], 0);
  b.history.back();
  assert.equal(b.app.scrollPositions[2], 700);
  b.history.forward();
  assert.equal(b.app.els[2].scrollTop, 700);
  b.app.els[2].scrollTop = 920;
  b.active().onScr({ currentTarget: b.app.els[2] });
  b.fire('pagehide');
  assert.equal(b.history.state[b.api.NAV_KEY].scroll[2], 920);
  const reload = boot({ url: b.url.href, historyState: b.history.state });
  assert.equal(reload.app.scrollPositions[2], 920);
});

test('inactive tab scroll is restored on mount before reload checkpoints can overwrite it', () => {
  const b = boot({ mountScreens: true });
  b.app.els[1].scrollTop = 500;
  b.active().onScr({ currentTarget: b.app.els[1] });
  b.app.tabTo('shop');
  b.app.els[2].scrollTop = 700;
  b.active().onScr({ currentTarget: b.app.els[2] });
  b.fire('pagehide');
  const reload = boot({ url: b.url.href, historyState: b.history.state, mountScreens: true });
  assert.equal(reload.app.els[1].scrollTop, 500);
  assert.equal(reload.app.els[2].scrollTop, 700);
  reload.app.checkpointScroll();
  reload.app.tabTo('home');
  assert.equal(reload.app.els[1].scrollTop, 500);
  assert.equal(reload.app.scrollPositions[1], 500);
});

test('manual history ownership prevents a second native restoration after popstate', () => {
  const b = boot({ mountScreens: true, nativeScrollRestoration: true });
  assert.equal(b.history.scrollRestoration, 'manual');
  b.app.tabTo('shop');
  b.app.els[2].scrollTop = 619;
  b.active().onScr({ currentTarget: b.app.els[2] });
  b.app.checkpointScroll();
  // Model old session-history entries created while the browser still owned
  // restoration. Traversal must reclaim the entry before its native restore.
  b.env.records.forEach(record => { record.restoration = 'auto'; });
  b.history.back();
  assert.equal(b.history.scrollRestoration, 'manual');
  b.history.forward();
  assert.equal(b.history.scrollRestoration, 'manual');
  assert.equal(b.app.els[2].scrollTop, 619);
  b.app.componentWillUnmount();
  assert.equal(b.history.scrollRestoration, 'auto');
});
