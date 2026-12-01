const h = React.createElement;
class DCLogic extends React.Component {
  render() { const v = this.renderVals(); return renderNodes(window.__root.childNodes, v, 'r'); }
}
const EVT = {onclick:'onClick',onscroll:'onScroll',oninput:'onInput',onchange:'onChange',onsubmit:'onSubmit',ontouchstart:'onTouchStart',ontouchend:'onTouchEnd',onanimationend:'onAnimationEnd',ondoubleclick:'onDoubleClick'};
const ATTR = {autofocus:'autoFocus',class:'className',for:'htmlFor',tabindex:'tabIndex',autocomplete:'autoComplete',inputmode:'inputMode',enterkeyhint:'enterKeyHint',readonly:'readOnly',maxlength:'maxLength'};
function look(scope, path) { path = path.trim(); if (path === 'true') return true; if (path === 'false') return false; if (/^-?\d+(\.\d+)?$/.test(path)) return +path;
  let cur = scope; for (const k of path.split('.')) { if (cur == null) return undefined; cur = cur[k]; } return cur; }
const WHOLE = /^\s*\{\{([^}]+)\}\}\s*$/;
function interp(str, scope) { return str.replace(/\{\{([^}]+)\}\}/g, (_, p) => { const v = look(scope, p); return v == null ? '' : String(v); }); }
function styleObj(str) { const o = {}; str.split(';').forEach((d) => { const i = d.indexOf(':'); if (i < 0) return; const k = d.slice(0, i).trim(); const v = d.slice(i + 1).trim(); if (!k) return;
  o[k.startsWith('--') ? k : k.replace(/-([a-z])/g, (_, c) => c.toUpperCase()).replace(/^Webkit/, 'Webkit')] = v; }); return o; }
function propsOf(el, scope) { const p = {};
  for (const at of el.attributes) { let n = at.name, raw = at.value; if (n.startsWith('hint-')) continue;
    let val; const m = raw.match(WHOLE); val = m ? look(scope, m[1]) : interp(raw, scope);
    if (EVT[n]) { p[EVT[n]] = val; continue; }
    if (n === 'ref') { p.ref = val; continue; }
    if (n === 'style') { p.style = styleObj(typeof val === 'string' ? val : ''); continue; }
    if (ATTR[n]) n = ATTR[n]; else if (!n.startsWith('aria-') && !n.startsWith('data-') && n.includes('-')) n = n.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (n === 'value' && el.tagName === 'INPUT') { p.value = val ?? ''; if (!p.onChange) p.onChange = () => {}; continue; }
    if (n === 'checked') { p.checked = !!val; continue; }
    p[n] = val; }
  return p; }
function renderNodes(nodes, scope, key) { const out = []; let i = 0; for (const n of nodes) { const r = renderNode(n, scope, key + '.' + (i++)); if (r != null) out.push(r); } return out; }
function renderNode(n, scope, key) {
  if (n.nodeType === 3) { const t = n.nodeValue; if (!t.includes('{{')) return t; return interp(t, scope); }
  if (n.nodeType !== 1) return null;
  const tag = n.tagName.toLowerCase();
  if (tag === 'helmet') return null;
  if (tag === 'sc-if') { const m = n.getAttribute('value').match(WHOLE); return look(scope, m[1]) ? h(React.Fragment, { key }, renderNodes(n.childNodes, scope, key)) : null; }
  if (tag === 'sc-for') { const m = n.getAttribute('list').match(WHOLE); const list = look(scope, m[1]) || []; const as = n.getAttribute('as');
    return h(React.Fragment, { key }, list.map((it, idx) => { const stable = it && typeof it === 'object' ? (it.id ?? it.k ?? idx) : idx; return h(React.Fragment, { key: stable }, renderNodes(n.childNodes, Object.assign(Object.create(scope), { [as]: it, $index: idx }), key + '/' + stable)); })); }
  const props = propsOf(n, scope); props.key = key;
  const kids = (n.namespaceURI === 'http://www.w3.org/2000/svg' ? n : n).childNodes;
  const name = n.namespaceURI === 'http://www.w3.org/2000/svg' ? n.localName : tag;
  return h(name, props, kids.length ? renderNodes(kids, scope, key) : undefined);
}

window.__root = document.getElementById('tpl').content;

const B = (id) => 'img/' + id + '.jpg';
const F = { kasavu: B('b654b3357db63c4ed9b692a6b31738fa'), mural: B('075011630d9dde3a0e666a153443333c'), indigo: B('93629b945b2c5ea361e7a314531bcd0a'), kasavu_kurta: B('c19d87b7d8d293f0d147c8d1ba8bc4e1'), mural_stole: B('33429040724eeff8c584b13448627c12'), indigo_dress: B('7b946611d86561f6b1a7cdc7e1d98d0d'),
  everyday: B('81e93ea2cba798e010a959bd1379e135'), sunday: B('7bb601c9c66122d29b476457d18f58e9'), quiet: B('a2b90019e611469b277cb595415d15d8'), earth: B('af955b0fec8be81b510829c4ecbe58b8'), soft: B('4661252f02500ab2c96d0b4479970bb3'), little: B('d267647e14766b5e3d0a9b2672871a20'), hero: B('a5268ca159d32a3ab7565da4b6e86247'), hands: B('fbe92a12653d59fe4a5a5894c0ff09cf'), folded: B('74c6a7b2dba8599c21ad86981f31c407') };
const D = { kasavu: B('b58798c47acd6515b57a6b1ef00b291b'), mural: B('46e54985ddba0ff5ef93bf7582f9e415'), indigo: B('2a7500ea27fa9858487f2fdcf2bc5239'), ikat: B('ef9fc7dca210c8669cbff3c831239643'), check: B('18f1696bc6ddbeaf162b6148a6c789a5'), blazer: B('c71f5afbde3ca832e5062aed35e26f44'), khadi: B('437519eaab88c444e353f398e05bb63d'), stole: B('07891e55d900c035ecc0f4283a1e1970') };
const ARTISTS = [
  { id: 'maya', name: 'Maya Studio', first: 'Maya Studio', town: 'Kochi', craft: 'Handloom', craftLabel: 'Handloom linen', tag: 'Everyday, considered.', cover: F.hands, avatar: F.hands, followers: 2410, bio: 'Easy linen separates, cut and finished by hand in a small Kochi workshop.', story: 'Maya Studio started at a kitchen table in Kochi with one bolt of handloom linen. Every pattern is still drafted by hand, and every piece is cut to waste as little cloth as possible.', steps: ['Patterns are drafted on paper and chalked onto the cloth', 'Handloom linen is cut and sewn in small batches', 'Seams are finished by hand and every piece is pressed and checked'] },
  { id: 'ila', name: 'Ila Collective', first: 'Ila Collective', town: 'Thrissur', craft: 'Handloom', craftLabel: 'Soft handloom', tag: 'A softer point of view.', cover: F.folded, avatar: F.folded, followers: 3180, bio: 'A collective of weavers and tailors making soft, unhurried clothes.', story: 'Ila is a collective of weavers and tailors around Thrissur. They work with soft handloom cotton and linen in quiet colours, and make each design in small runs.', steps: ['Cloth is woven on local handlooms in short runs', 'Colours come from small, careful dye batches', 'Each garment is stitched and finished by one tailor'] },
  { id: 'oru', name: 'Oru Design', first: 'Oru Design', town: 'Kozhikode', craft: 'Natural dye', craftLabel: 'Natural dye', tag: 'Less, but better.', cover: D.khadi, avatar: F.little, followers: 1290, bio: 'Simple shapes in naturally dyed cotton and linen.', story: '“Oru” means one. Oru Design makes a few simple shapes, dyes them with plant-based colours in Kozhikode, and lets the cloth do the talking.', steps: ['Cloth is scoured and mordanted by hand', 'Colours are built up in plant-based dye baths', 'Pieces are sun-dried and finished in the studio'] },
  { id: 'meera', name: 'Meera Pillai', first: 'Meera', town: 'Balaramapuram', craft: 'Handloom', craftLabel: 'Kasavu handloom', tag: 'Gold borders, slow looms.', cover: D.kasavu, avatar: D.kasavu, followers: 2140, bio: 'Four pit looms, one courtyard. Kasavu woven the slow way.', story: 'Meera grew up to the rhythm of her grandmother’s pit loom. Her studio still weaves kasavu the slow way — cotton yarn, counted zari borders, days for a single piece.', steps: ['Cotton yarn is starched with rice paste and dried in the sun', 'Zari borders are counted thread by thread on a pit loom', 'Each piece is finished, folded and signed by hand'] },
  { id: 'rahul', name: 'Rahul Krishnan', first: 'Rahul', town: 'Thrissur', craft: 'Hand-painted', craftLabel: 'Mural painting', tag: 'Walls you can wear.', cover: D.mural, avatar: D.mural, followers: 3860, bio: 'Temple mural tradition, painted onto silk you can wear.', story: 'Trained in the temple mural tradition, Rahul paints the five-colour pancha varna palette onto silk and cotton, so a wall’s worth of story can be worn.', steps: ['The scene is sketched freehand in yellow ochre', 'Colour is laid in layers, from light to dark', 'Fine black outlines are added last, then heat-set'] },
  { id: 'fathima', name: 'Fathima Nasreen', first: 'Fathima', town: 'Kozhikode', craft: 'Block print', craftLabel: 'Block print', tag: 'Blue, pressed by hand.', cover: D.indigo, avatar: D.indigo, followers: 1720, bio: 'Hand-carved teak blocks and an indigo vat in the courtyard.', story: 'Fathima carves her own teak blocks and keeps an indigo vat going in her courtyard. Each print is pressed by hand, so no two repeats are quite the same.', steps: ['Motifs are carved into seasoned teak blocks', 'Mud resist is printed onto the cloth by hand', 'The cloth is dipped in indigo until the colour settles'] }
];
const S5 = ['XS', 'S', 'M', 'L', 'XL'], SM = ['S', 'M', 'L', 'XL', 'XXL'], ONE = ['One size'];
const PRODUCTS = [
  { id: 'e1', name: 'Everyday Edit', artist: 'maya', img: 'everyday', alt: [F.hands], price: 159, type: 'Co-ords', sizes: S5, isNew: true, heritage: false, material: 'Handloom linen', fit: 'Relaxed fit', desc: 'A loose linen shirt and wide trousers that work together or apart. Breathable for a Dubai afternoon, easy enough for every day.' },
  { id: 'e2', name: 'Sunday in Linen', artist: 'ila', img: 'sunday', alt: [F.folded], price: 189, type: 'Dresses', sizes: ['XS', 'S', 'M', 'L'], isNew: true, material: 'Handloom linen', fit: 'True to size', desc: 'A square-neck midi in undyed handloom linen with a softly gathered skirt and elbow sleeves.' },
  { id: 'e3', name: 'Soft Layers', artist: 'ila', img: 'soft', alt: [F.folded], price: 149, type: 'Co-ords', sizes: S5, few: true, material: 'Handloom linen', fit: 'Relaxed fit', desc: 'An olive linen shirt and wide trousers, washed for softness and cut for layering.' },
  { id: 'e4', name: 'A Little Less', artist: 'oru', img: 'little', alt: [D.khadi], price: 119, type: 'Tops', sizes: S5, material: 'Cotton-linen', fit: 'Boxy fit', desc: 'A boat-neck tee in natural cotton-linen with side slits. Nothing extra.' },
  { id: 'e5', name: 'Quiet Form', artist: 'maya', img: 'quiet', alt: [F.hands], price: 129, type: 'Tops', sizes: SM, material: 'Handloom linen', fit: 'Oversized', desc: 'An oversized sage linen shirt with a curved hem — wear it open over a tee or buttoned on its own.' },
  { id: 'e6', name: 'Earth & Ease', artist: 'oru', img: 'earth', alt: [D.khadi], price: 219, type: 'Dresses', sizes: ['XS', 'S', 'M', 'L'], isNew: true, material: 'Naturally dyed linen', fit: 'True to size', desc: 'A rust midi dyed with plant-based colour, with a notched neckline and deep pockets.' },
  { id: 'p2', name: 'Krishna Vana Kurta', artist: 'rahul', img: 'mural', alt: [D.mural], price: 289, type: 'Kurtas', sizes: S5, isNew: true, heritage: true, material: 'Mulberry silk', fit: 'Relaxed fit', desc: 'Hand-painted in the Kerala mural tradition: a forest scene in ochre, green and vermilion from shoulder to hem.' },
  { id: 'p1', name: 'Onam Gold Set Mundu', artist: 'meera', img: 'kasavu', alt: [D.kasavu], price: 189, type: 'Mundu', sizes: ONE, few: true, heritage: true, material: 'Handwoven cotton with zari border', fit: 'One size, draped', desc: 'A two-piece set mundu with a broad gold kasavu border, woven on a pit loom.' },
  { id: 'p13', name: 'Kasavu Trim Kurta', artist: 'meera', img: 'kasavu_kurta', alt: [D.kasavu], price: 199, type: 'Kurtas', sizes: SM, heritage: true, material: 'Handwoven cotton, zari trim', fit: 'True to size', desc: 'Undyed handloom cotton finished with a slim kasavu band at the hem and cuffs.' },
  { id: 'p3', name: 'Monsoon Indigo Shirt', artist: 'fathima', img: 'indigo', alt: [D.indigo], price: 139, type: 'Tops', sizes: SM, heritage: true, material: 'Organic cotton', fit: 'True to size', desc: 'Resist-printed with hand-carved teak blocks and dipped in indigo until the colour settles deep.' },
  { id: 'p15', name: 'Indigo Wrap Dress', artist: 'fathima', img: 'indigo_dress', alt: [D.indigo], price: 229, type: 'Dresses', sizes: ['XS', 'S', 'M', 'L'], heritage: true, material: 'Organic cotton', fit: 'Adjustable wrap', desc: 'The bloom block on a sleeveless wrap dress, dipped five times for a deep blue.' },
  { id: 'p14', name: 'Painted Silk Stole', artist: 'rahul', img: 'mural_stole', alt: [D.mural], price: 169, type: 'Stoles', sizes: ONE, heritage: true, material: 'Silk', fit: '200 × 70 cm', desc: 'A silk stole painted with the full pancha varna palette, fringed by hand.' }
];
const TYPES = ['Co-ords', 'Dresses', 'Tops', 'Kurtas', 'Mundu', 'Stoles'];
const CRAFTS = [['Handloom'], ['Natural dye'], ['Hand-painted'], ['Block print']];
const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'One size'];
const PRICES = [['u150', 'Under AED 150', (p) => p < 150], ['150-200', 'AED 150–200', (p) => p >= 150 && p <= 200], ['200p', 'AED 200+', (p) => p > 200]];
const SORTS = [['rec', 'Recommended'], ['new', 'Newest'], ['lo', 'Price: low to high'], ['hi', 'Price: high to low']];
const FREE = 300, STD = 15, EXP = 30;
const EMIRATES = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah'];
const TABS = ['home', 'shop', 'studios', 'saved', 'bag'];
const ROOT = { home: 'home', shop: 'browse', studios: 'studios', saved: 'saved', bag: 'bag' };
const HIDE = ['product', 'checkout', 'done'];
const INK = '#1F211D', GROUND = '#F6F4EE', RED = '#A4472F';
const EMPTYF = { types: [], crafts: [], sizes: [], studios: [], price: null, sort: 'rec' };
const aed = (n) => 'AED ' + n.toLocaleString('en-US');
const buzz = (p) => { try { if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && navigator.vibrate) navigator.vibrate(p || 8); } catch (e) {} };
const art = (id) => ARTISTS.find((a) => a.id === id);
const prod = (id) => PRODUCTS.find((p) => p.id === id);
const wa = (t) => 'https://wa.me/?text=' + encodeURIComponent(t);
const kfmt = (n) => n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n);
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const eta = () => { const d = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return x; }; const a = d(5), b = d(8), wd = (x) => x.toLocaleDateString('en-GB', { weekday: 'short' }), mo = (x) => x.toLocaleDateString('en-GB', { month: 'short' }); return a.getMonth() === b.getMonth() ? wd(a) + ' ' + a.getDate() + ' – ' + wd(b) + ' ' + b.getDate() + ' ' + mo(b) : wd(a) + ' ' + a.getDate() + ' ' + mo(a) + ' – ' + wd(b) + ' ' + b.getDate() + ' ' + mo(b); };
const tog = (arr, v) => arr.includes(v) ? arr.filter((x) => x !== v) : arr.concat(v);
const chip = (on) => ({ bg: on ? INK : 'transparent', fg: on ? GROUND : INK, bd: on ? INK : 'rgba(31,33,29,0.22)' });

const SHOP_KEY = 'nool:shopping:v1';
const NAV_KEY = 'noolNavigationV1';
const MAX_QTY = 9;
const uniqueKnown = (value, allowed) => Array.isArray(value) ? [...new Set(value.filter(v => allowed.includes(v)))] : [];
function cleanShopping(value) {
  const source = value && value.version === 1 ? value : {};
  const bag = [];
  if (Array.isArray(source.bag)) source.bag.slice(0, 100).forEach(line => {
    const product = prod(line?.pid);
    if (!product || !product.sizes.includes(line.size) || !Number.isInteger(line.qty) || line.qty < 1) return;
    const existing = bag.find(item => item.pid === line.pid && item.size === line.size);
    if (existing) existing.qty = Math.min(MAX_QTY, existing.qty + line.qty);
    else bag.push({ pid: line.pid, size: line.size, qty: Math.min(MAX_QTY, line.qty) });
  });
  return { bag, saved: uniqueKnown(source.saved, PRODUCTS.map(p => p.id)), follow: uniqueKnown(source.follow, ARTISTS.map(a => a.id)), mySize: SIZES.includes(source.mySize) ? source.mySize : null };
}
function loadShopping() {
  try {
    const raw = localStorage.getItem(SHOP_KEY);
    try { return { ...cleanShopping(raw ? JSON.parse(raw) : null), storageAvailable: true }; }
    catch { return { ...cleanShopping(null), storageAvailable: true }; }
  } catch { return { ...cleanShopping(null), storageAvailable: false }; }
}
function shoppingPayload(state) {
  return { version: 1, ...cleanShopping({ version: 1, bag: state.bag, saved: state.saved, follow: state.follow, mySize: state.mySize }) };
}
function cleanFilters(value = {}) {
  if (!value || typeof value !== 'object') value = {};
  return { types: uniqueKnown(value.types, TYPES), crafts: uniqueKnown(value.crafts, CRAFTS.map(c => c[0])), sizes: uniqueKnown(value.sizes, SIZES), studios: uniqueKnown(value.studios, ARTISTS.map(a => a.id)), price: PRICES.some(p => p[0] === value.price) ? value.price : null, sort: SORTS.some(s => s[0] === value.sort) ? value.sort : 'rec' };
}
function baseStacks() { return Object.fromEntries(TABS.map((tab, index) => [tab, [{ r: ROOT[tab], k: index + 1 }]])); }
function validRoute(route, allowDone = true) {
  if (!route || typeof route !== 'object') return false;
  if (route.r === 'product') return !!prod(route.pid);
  if (route.r === 'artist') return !!art(route.aid);
  return Object.values(ROOT).includes(route.r) || route.r === 'checkout' || (allowDone && route.r === 'done');
}
const checkoutLine = route => route?.r === 'checkout' && prod(route.item)?.sizes.includes(route.fit) ? { pid: route.item, size: route.fit, qty: 1 } : null;
const routeIdentity = route => [route.r, route.pid || '', route.aid || '', route.item || '', route.fit || ''].join(':');
function parseRouteHash(hash, allowDone = false) {
  const [path, query = ''] = String(hash || '#/').replace(/^#/, '').split('?');
  const parts = path.split('/').filter(Boolean), params = new URLSearchParams(query);
  let tab = 'home', route = { r: 'home' }, missing = false;
  if (['explore', 'shop'].includes(parts[0])) { tab = 'shop'; route = { r: 'browse' }; }
  else if (['artists', 'studios'].includes(parts[0])) { tab = 'studios'; route = { r: 'studios' }; }
  else if (['saved', 'bag'].includes(parts[0])) { tab = parts[0]; route = { r: tab }; }
  else if (['piece', 'product'].includes(parts[0]) && prod(parts[1])) { tab = 'shop'; route = { r: 'product', pid: parts[1] }; }
  else if (parts[0] === 'artist' && art(parts[1])) { tab = 'studios'; route = { r: 'artist', aid: parts[1] }; }
  else if (parts[0] === 'checkout') { tab = 'bag'; route = { r: 'checkout' }; }
  else if (parts[0] === 'demo-complete') { tab = 'bag'; route = { r: allowDone ? 'done' : 'bag' }; }
  else if (parts.length) missing = true;
  if (['product', 'artist', 'checkout', 'done'].includes(route.r) && TABS.includes(params.get('tab'))) tab = params.get('tab');
  const f = cleanFilters({ types: (params.get('category') || '').split(','), crafts: (params.get('craft') || '').split(','), sizes: (params.get('size') || '').split(','), studios: (params.get('artist') || '').split(','), price: params.get('price'), sort: params.get('sort') });
  const buy = prod(params.get('item')), size = params.get('fit');
  const buyNow = route.r === 'checkout' && buy?.sizes.includes(size) ? { pid: buy.id, size, qty: 1 } : null;
  if (buyNow) route = { ...route, item: buyNow.pid, fit: buyNow.size };
  return { tab, route, q: (params.get('q') || '').slice(0, 100), f, buyNow, missing };
}
function routeHash(state) {
  const top = state.stacks[state.tab].slice(-1)[0], params = new URLSearchParams();
  const paths = { home: '/', browse: '/explore', studios: '/artists', saved: '/saved', bag: '/bag', checkout: '/checkout', done: '/demo-complete' };
  const path = top.r === 'product' ? '/product/' + top.pid : top.r === 'artist' ? '/artist/' + top.aid : paths[top.r] || '/';
  const defaultTab = top.r === 'product' ? 'shop' : top.r === 'artist' ? 'studios' : 'bag';
  if (['product', 'artist', 'checkout', 'done'].includes(top.r) && state.tab !== defaultTab) params.set('tab', state.tab);
  if (top.r === 'browse') {
    if (state.q) params.set('q', state.q);
    for (const [field, key] of [['types','category'],['crafts','craft'],['sizes','size'],['studios','artist']]) if (state.f[field].length) params.set(key, state.f[field].join(','));
    if (state.f.price) params.set('price', state.f.price);
    if (state.f.sort !== 'rec') params.set('sort', state.f.sort);
  }
  const item = checkoutLine(top);
  if (item) { params.set('item', item.pid); params.set('fit', item.size); }
  return '#' + path + (params.size ? '?' + params.toString() : '');
}
function navigationFromHash(hash, stored, nextKey, allowDone = false) {
  const parsed = parseRouteHash(hash, allowDone), stacks = baseStacks();
  let q = parsed.q, f = parsed.f;
  if (stored?.version === 1 && stored.hash === (hash || '#/') && stored.tab === parsed.tab) {
    TABS.forEach(tab => {
      const rows = stored.stacks?.[tab];
      if (!Array.isArray(rows)) return;
      const safe = rows.slice(1, 25).filter(route => validRoute(route, allowDone) && !Object.values(ROOT).includes(route.r)).map(route => ({ r: route.r, ...(route.r === 'product' ? { pid: route.pid } : {}), ...(route.r === 'artist' ? { aid: route.aid } : {}), ...(checkoutLine(route) ? { item: route.item, fit: route.fit } : {}), k: Number.isSafeInteger(route.k) && route.k > 5 ? route.k : nextKey() }));
      stacks[tab] = stacks[tab].concat(safe);
    });
    if (parsed.route.r !== 'browse') { q = typeof stored.q === 'string' ? stored.q.slice(0, 100) : ''; f = cleanFilters(stored.f); }
  }
  if (routeIdentity(stacks[parsed.tab].slice(-1)[0]) !== routeIdentity(parsed.route)) {
    stacks[parsed.tab] = [stacks[parsed.tab][0]];
    if (parsed.route.r !== ROOT[parsed.tab]) stacks[parsed.tab].push({ ...parsed.route, k: nextKey() });
  }
  return { tab: parsed.tab, stacks, q, f, buyNow: parsed.buyNow, announcement: parsed.missing ? 'That page is unavailable. Showing NOOL Home.' : '' };
}
function checkoutErrors(state) {
  const item = checkoutLine(state.stacks[state.tab].slice(-1)[0]), items = item ? [item] : state.bag;
  const digits = state.phone.replace(/\D/g, '');
  return { empty: !items.length, name: state.name.trim().length < 2, phone: digits.length < 7 || digits.length > 15, addr: state.addr.trim().length < 5, emirate: !EMIRATES.includes(state.emirate) };
}
function guardEmptyCheckout(navigation, bag) {
  const top = navigation.stacks[navigation.tab].slice(-1)[0];
  if (top.r !== 'checkout' || checkoutLine(top) || bag.length) return navigation;
  return { ...navigation, tab: 'bag', stacks: { ...navigation.stacks, bag: [navigation.stacks.bag[0]] }, buyNow: null, announcement: 'Your bag is empty. Add a piece before trying checkout.' };
}
function publicLink(hash) { const url = new URL(window.location.href); url.hash = hash.replace(/^#/, ''); return url.href; }

class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.kc = 10; this.els = {}; this.screenRefs = {}; this.tabRefs = {}; this.scrollPositions = {};
    this.setTopBag = el => { this.topBag = el; };
    this.setSearch = el => { this.searchEl = el; };
    this.historyEntries = new Map(); this.historyReady = false; this.unmounted = false;
    this.handleLocation = this.handleLocation.bind(this);
    this.checkpointScroll = this.checkpointScroll.bind(this);
    const restored = history.state?.[NAV_KEY];
    const shopping = loadShopping();
    const navigation = guardEmptyCheckout(navigationFromHash(window.location.hash || '#/', restored, () => ++this.kc), shopping.bag);
    TABS.forEach(tab => navigation.stacks[tab].forEach(route => { this.kc = Math.max(this.kc, route.k); }));
    if (restored?.version === 1 && restored.scroll && typeof restored.scroll === 'object') Object.entries(restored.scroll).forEach(([key, y]) => { if (/^\d+$/.test(key) && Number.isFinite(y) && y >= 0) this.scrollPositions[key] = Math.min(y, 100000); });
    this.historyIndex = Number.isSafeInteger(restored?.index) ? restored.index : 0;
    this.historyId = typeof restored?.id === 'string' ? restored.id : this.newHistoryId();
    this.state = { leaving: null, closing: null, scrolled: {}, savedPop: 0, lastSaved: null, splash: false, dir: 'none', seq: 0, fsheet: null, scat: 'All', sheet: null, savedMode: 'p', ptab: {}, psort: {}, gal: {}, hero: 0, name: '', phone: '', emirate: 'Dubai', area: '', addr: '', speed: 'std', pay: 'card', coErr: false, order: null, fly: null, pop: 0, toast: null, ...shopping, ...navigation };
  }
  newHistoryId() { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9); }
  top(state = this.state) { return state.stacks[state.tab].slice(-1)[0]; }
  stack(t) { return this.state.stacks[t || this.state.tab]; }
  screenRef(key) {
    if (!this.screenRefs[key]) this.screenRefs[key] = el => {
      if (el) { this.els[key] = el; if (key in this.scrollPositions) el.scrollTop = this.scrollPositions[key]; }
      else if (this.els[key]) { this.scrollPositions[key] = this.els[key].scrollTop; delete this.els[key]; }
    };
    return this.screenRefs[key];
  }
  syncExperience() {
    const s = this.state, top = this.top();
    window.NoolExperience?.sync({ routeKey: top.k, route: top.r, tab: s.tab, seq: s.seq, hasModal: !!(s.sheet || s.fsheet), navHidden: HIDE.includes(top.r) });
  }
  claimScrollRestoration() {
    // The app owns its nested .scr positions. Native traversal runs after
    // popstate and must not apply a second, conflicting scroll restoration.
    try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch {}
  }
  componentDidMount() {
    this.historyReady = true;
    try { if ('scrollRestoration' in history) this.previousScrollRestoration = history.scrollRestoration; } catch {}
    this.claimScrollRestoration();
    window.addEventListener('popstate', this.handleLocation);
    window.addEventListener('hashchange', this.handleLocation);
    window.addEventListener('pagehide', this.checkpointScroll);
    const el = this.els[this.top().k];
    if (el) el.scrollTop = this.scrollPositions[this.top().k] || 0;
    this.writeHistory('replace');
    this.syncExperience();
  }
  componentDidUpdate(previousProps, previous) {
    if (previous.bag !== this.state.bag || previous.saved !== this.state.saved || previous.follow !== this.state.follow || previous.mySize !== this.state.mySize) {
      try {
        localStorage.setItem(SHOP_KEY, JSON.stringify(shoppingPayload(this.state)));
        if (!this.state.storageAvailable) this.setState({ storageAvailable: true });
      } catch {
        if (this.state.storageAvailable) this.setState({ storageAvailable: false, announcement: 'Your choices are available for this visit. Browser storage is unavailable.' });
      }
    }
    const oldTop = this.top(previous), top = this.top();
    const routeChanged = previous.tab !== this.state.tab || oldTop.k !== top.k;
    const filtersChanged = previous.q !== this.state.q || previous.f !== this.state.f;
    if (routeChanged) {
      const oldEl = this.els[oldTop.k];
      if (oldEl) this.scrollPositions[oldTop.k] = oldEl.scrollTop;
      const el = this.els[top.k];
      if (el) el.scrollTop = this.scrollPositions[top.k] || 0;
      const restored = this.restoreTarget && this.restoreTarget.hash === routeHash(this.state) && this.restoreTarget.key === top.k;
      if (!restored && this.historyReady) {
        const replace = this.replaceTarget === top.k;
        if (!replace) this.saveOutgoingHistory(previous);
        this.writeHistory(replace ? 'replace' : 'push');
      } else if (restored) this.writeHistory('replace');
      this.restoreTarget = null; this.replaceTarget = null;
    } else if (filtersChanged && this.historyReady) {
      this.writeHistory('replace');
      this.restoreTarget = null;
    }
    this.syncExperience();
  }
  componentWillUnmount() {
    this.unmounted = true;
    [this.st, this.tt, this.ft, this.lt, this.ct, this.dt, this.flyStart, this.scrollTimer].forEach(clearTimeout);
    window.removeEventListener('popstate', this.handleLocation);
    window.removeEventListener('hashchange', this.handleLocation);
    window.removeEventListener('pagehide', this.checkpointScroll);
    try { if (this.previousScrollRestoration && history.scrollRestoration === 'manual') history.scrollRestoration = this.previousScrollRestoration; } catch {}
    window.NoolExperience?.dispose();
  }
  navigationSnapshot(state = this.state) {
    const scroll = {};
    TABS.forEach(tab => state.stacks[tab].forEach(route => { const el = this.els[route.k]; scroll[route.k] = el ? el.scrollTop : this.scrollPositions[route.k] || 0; }));
    return { version: 1, id: this.historyId, index: this.historyIndex, hash: routeHash(state), tab: state.tab, stacks: Object.fromEntries(TABS.map(tab => [tab, state.stacks[tab].map(route => ({ ...route }))])), q: state.q, f: cleanFilters(state.f), scroll };
  }
  checkpointScroll() {
    clearTimeout(this.scrollTimer);
    if (!this.historyReady || this.unmounted || routeHash(this.state) !== (window.location.hash || '#/')) return;
    Object.entries(this.els).forEach(([key, el]) => { this.scrollPositions[key] = el.scrollTop; });
    this.writeHistory('replace');
  }
  saveOutgoingHistory(state) {
    const current = history.state?.[NAV_KEY];
    if (current?.id !== this.historyId || current.hash !== (window.location.hash || '#/')) return;
    const snapshot = this.navigationSnapshot(state);
    if (snapshot.hash !== current.hash) return;
    try { history.replaceState({ ...(history.state || {}), [NAV_KEY]: snapshot }, '', snapshot.hash); } catch {}
    this.historyEntries.set(this.historyIndex, snapshot);
  }
  writeHistory(mode) {
    if (mode === 'push') {
      this.historyIndex += 1; this.historyId = this.newHistoryId();
      for (const index of this.historyEntries.keys()) if (index > this.historyIndex) this.historyEntries.delete(index);
    }
    const snapshot = this.navigationSnapshot();
    try { history[mode === 'push' ? 'pushState' : 'replaceState']({ ...(history.state || {}), [NAV_KEY]: snapshot }, '', snapshot.hash); }
    catch { /* State and controls remain usable if a host forbids URL changes. */ }
    this.claimScrollRestoration();
    this.historyEntries.set(this.historyIndex, snapshot);
    this.locationSignature = snapshot.hash + '|' + snapshot.id;
  }
  handleLocation() {
    // Restoration mode belongs to a history entry; an older entry may still
    // carry "auto", including entries created before this app version loaded.
    this.claimScrollRestoration();
    const hash = window.location.hash || '#/', stored = history.state?.[NAV_KEY];
    const signature = hash + '|' + (stored?.id || '');
    if (signature === this.locationSignature || signature === this.pendingLocation) return;
    this.pendingLocation = signature;
    const oldTop = this.top(), oldEl = this.els[oldTop.k];
    if (oldEl) this.scrollPositions[oldTop.k] = oldEl.scrollTop;
    const navigation = guardEmptyCheckout(navigationFromHash(hash, stored, () => ++this.kc, !!this.state.order), this.state.bag);
    TABS.forEach(tab => navigation.stacks[tab].forEach(route => { this.kc = Math.max(this.kc, route.k); }));
    const oldIndex = this.historyIndex;
    this.historyIndex = Number.isSafeInteger(stored?.index) && stored.hash === hash ? stored.index : oldIndex + 1;
    this.historyId = typeof stored?.id === 'string' && stored.hash === hash ? stored.id : this.newHistoryId();
    if (stored?.hash === hash && stored.scroll) Object.entries(stored.scroll).forEach(([key, y]) => { if (!(key in this.scrollPositions) && /^\d+$/.test(key) && Number.isFinite(y) && y >= 0) this.scrollPositions[key] = Math.min(y, 100000); });
    const top = navigation.stacks[navigation.tab].slice(-1)[0];
    const candidate = { ...this.state, ...navigation };
    this.restoreTarget = { hash: routeHash(candidate), key: top.k };
    clearTimeout(this.ct); clearTimeout(this.lt);
    this.setState(previous => ({ ...navigation, sheet: null, fsheet: null, closing: null, leaving: null, coErr: false, dir: this.historyIndex < oldIndex ? 'pop' : 'push', seq: previous.seq + 1 }), () => {
      this.pendingLocation = null;
      this.writeHistory('replace');
    });
  }
  push(route, patch = {}) {
    if (!validRoute(route)) return;
    const entry = { ...route, k: ++this.kc };
    clearTimeout(this.ct); clearTimeout(this.lt); buzz(5);
    this.setState(previous => ({ ...patch, stacks: { ...previous.stacks, [previous.tab]: previous.stacks[previous.tab].concat(entry) }, dir: 'push', seq: previous.seq + 1, sheet: null, fsheet: null, closing: null, leaving: null }));
  }
  pop() {
    const stack = this.stack();
    if (stack.length < 2) return;
    const target = stack[stack.length - 2], previousEntry = this.historyEntries.get(this.historyIndex - 1);
    buzz(4);
    if (previousEntry?.tab === this.state.tab && previousEntry.stacks[this.state.tab].slice(-1)[0].k === target.k) { history.back(); return; }
    this.replaceTarget = target.k;
    clearTimeout(this.ct); clearTimeout(this.lt);
    this.setState(previous => ({ stacks: { ...previous.stacks, [previous.tab]: previous.stacks[previous.tab].slice(0, -1) }, dir: 'pop', seq: previous.seq + 1, sheet: null, fsheet: null, closing: null, leaving: null }));
  }
  replaceTop(route, patch = {}) {
    if (!validRoute(route)) return;
    const entry = { ...route, k: ++this.kc }; this.replaceTarget = entry.k;
    this.setState(previous => ({ ...patch, stacks: { ...previous.stacks, [previous.tab]: previous.stacks[previous.tab].slice(0, -1).concat(entry) }, dir: 'push', seq: previous.seq + 1, sheet: null, fsheet: null, leaving: null }));
  }
  tabTo(tab) {
    if (!TABS.includes(tab)) return;
    buzz(5); clearTimeout(this.ct); clearTimeout(this.lt);
    let repeated = false;
    this.setState(previous => {
      const stack = previous.stacks[tab], same = tab === previous.tab;
      repeated = same;
      return { tab, stacks: same && stack.length > 1 ? { ...previous.stacks, [tab]: [stack[0]] } : previous.stacks, dir: same ? 'none' : 'tab', seq: previous.seq + 1, sheet: null, fsheet: null, closing: null, leaving: null };
    }, () => {
      const top = this.top();
      if (repeated && this.state.tab === tab && top.r === ROOT[tab]) { this.scrollPositions[top.k] = 0; if (this.els[top.k]) this.els[top.k].scrollTop = 0; }
    });
  }
  rootTo(tab, announcement) {
    if (!TABS.includes(tab)) return;
    buzz(5); clearTimeout(this.ct); clearTimeout(this.lt);
    this.setState(previous => ({ tab, stacks: { ...previous.stacks, [tab]: [previous.stacks[tab][0]] }, dir: previous.tab === tab ? 'none' : 'tab', seq: previous.seq + 1, sheet: null, fsheet: null, closing: null, leaving: null, ...(announcement ? { announcement } : {}) }), () => {
      const top = this.top();
      if (this.state.tab === tab && top.r === ROOT[tab]) { this.scrollPositions[top.k] = 0; if (this.els[top.k]) this.els[top.k].scrollTop = 0; }
    });
  }
  browse(patch = {}, focus = false) {
    buzz(5); clearTimeout(this.ct);
    this.scrollPositions[2] = 0;
    this.setState(previous => ({ ...patch, ...(patch.f ? { f: cleanFilters(patch.f) } : {}), stacks: { ...previous.stacks, shop: [previous.stacks.shop[0]] }, tab: 'shop', dir: 'tab', seq: previous.seq + 1, sheet: null, fsheet: null, closing: null, leaving: null }), () => {
      if (this.state.tab !== 'shop' || this.top().r !== 'browse') return;
      const el = this.els[this.top().k]; if (el) el.scrollTop = 0;
      if (focus && this.searchEl?.isConnected) this.searchEl.focus({ preventScroll: true });
    });
  }
  openProduct(pid) { if (prod(pid)) this.push({ r: 'product', pid }); }
  openArtist(aid) { if (art(aid)) this.push({ r: 'artist', aid }); }
  toggleSave(pid) {
    if (!prod(pid)) return;
    buzz(6);
    this.setState(previous => { const on = previous.saved.includes(pid); return { saved: tog(previous.saved, pid), lastSaved: on ? null : pid, savedPop: previous.savedPop + 1, announcement: prod(pid).name + (on ? ' removed from Saved.' : ' saved.') }; });
  }
  toggleFollow(aid) {
    if (!art(aid)) return;
    buzz(6);
    this.setState(previous => ({ follow: tog(previous.follow, aid), announcement: (previous.follow.includes(aid) ? 'Unfollowed ' : 'Following ') + art(aid).name + '.' }));
  }
  sizeFor(p) { if (p.sizes.length === 1) return p.sizes[0]; return this.state.mySize && p.sizes.includes(this.state.mySize) ? this.state.mySize : null; }
  act(mode, pid, event) { const p = prod(pid); if (!p) return; const size = this.sizeFor(p); if (!size) { buzz(6); this.setState({ sheet: { pid, mode } }); return; } this.perform(mode, pid, size, event); }
  perform(mode, pid, size, event) {
    const p = prod(pid); if (!p || !p.sizes.includes(size)) return;
    if (mode !== 'add') { this.push({ r: 'checkout', item: pid, fit: size }, { buyNow: { pid, size, qty: 1 }, coErr: false }); return; }
    const sourceRect = event?.currentTarget?.getBoundingClientRect();
    let added = false;
    this.setState(previous => {
      const index = previous.bag.findIndex(line => line.pid === pid && line.size === size);
      if (index >= 0 && previous.bag[index].qty >= MAX_QTY) { added = false; return null; }
      added = true;
      const bag = previous.bag.slice();
      if (index >= 0) bag[index] = { ...bag[index], qty: bag[index].qty + 1 }; else bag.push({ pid, size, qty: 1 });
      return { bag, pop: previous.pop + 1, sheet: null, closing: null, announcement: p.name + ', size ' + size + ', added to your bag.' };
    }, () => {
      if (!added) { this.flash({ img: F[p.img], title: 'Quantity limit reached', sub: 'Up to 9 of each piece and size in this demo.', actLabel: 'View bag', act: () => this.rootTo('bag') }); return; }
      buzz(10); this.flyFrom({ sourceRect });
      this.flash({ img: F[p.img], title: 'Added to your bag', sub: p.name + ' · ' + size, actLabel: 'View bag', act: () => this.rootTo('bag') });
    });
  }
  changeQuantity(pid, size, change) {
    let removed;
    buzz(4);
    this.setState(previous => {
      const index = previous.bag.findIndex(item => item.pid === pid && item.size === size);
      if (index < 0) return null;
      const line = previous.bag[index], qty = Math.min(MAX_QTY, line.qty + change);
      if (qty === line.qty) return null;
      if (qty < 1) { removed = { line: { ...line }, index }; return { bag: previous.bag.filter((item, i) => i !== index), announcement: prod(pid).name + ' removed from your bag.' }; }
      return { bag: previous.bag.map((item, i) => i === index ? { ...item, qty } : item) };
    }, () => { if (removed) this.showRemoved(removed); });
  }
  removeLine(pid, size) {
    let removed;
    this.setState(previous => {
      const index = previous.bag.findIndex(item => item.pid === pid && item.size === size);
      if (index < 0) return null;
      removed = { line: { ...previous.bag[index] }, index };
      return { bag: previous.bag.filter((item, i) => i !== index), announcement: prod(pid).name + ' removed from your bag.' };
    }, () => {
      if (!removed) return;
      this.showRemoved(removed);
    });
  }
  showRemoved(removed) {
    this.undoRemoval = removed; buzz(5);
    const p = prod(removed.line.pid);
    this.flash({ img: F[p.img], title: 'Removed from your bag', sub: p.name + ' · ' + removed.line.size, actLabel: 'Undo', act: () => this.undoRemove() });
  }
  undoRemove() {
    const removed = this.undoRemoval; if (!removed) return;
    this.undoRemoval = null;
    this.setState(previous => {
      const bag = previous.bag.slice(), index = bag.findIndex(item => item.pid === removed.line.pid && item.size === removed.line.size);
      if (index >= 0) bag[index] = { ...bag[index], qty: Math.min(MAX_QTY, bag[index].qty + removed.line.qty) };
      else bag.splice(Math.min(removed.index, bag.length), 0, removed.line);
      return { bag, toast: null, announcement: prod(removed.line.pid).name + ' restored to your bag.' };
    });
    clearTimeout(this.tt); buzz(5);
  }
  checkoutNow() {
    if (!this.state.bag.length) { this.rootTo('bag', 'Your bag is empty. Add a piece before trying checkout.'); return; }
    const entry = { r: 'checkout', k: ++this.kc }; buzz(6);
    this.setState(previous => ({ stacks: { ...previous.stacks, bag: [previous.stacks.bag[0], entry] }, tab: 'bag', dir: 'push', seq: previous.seq + 1, buyNow: null, coErr: false, sheet: null, fsheet: null, leaving: null }));
  }
  closeSheetAnim(which = 'sheet') {
    if (!this.state[which]) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { this.setState({ [which]: null, closing: null }); return; }
    const current = this.state[which];
    this.setState({ closing: which }); clearTimeout(this.ct);
    this.ct = setTimeout(() => { if (!this.unmounted && this.state[which] === current) this.setState({ [which]: null, closing: null }); }, 190);
  }
  flash(toast) {
    clearTimeout(this.tt);
    this.setState({ toast, announcement: [toast.title, toast.sub].filter(Boolean).join('. ') });
    this.tt = setTimeout(() => { if (!this.unmounted) this.setState({ toast: null }); }, toast.act ? 7000 : 3500);
  }
  flyFrom(event) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    try {
      const src = event?.sourceRect || event?.currentTarget?.getBoundingClientRect(), dstEl = this.topBag || this.tabRefs.bag;
      if (!src || !dstEl) return false;
      const dst = dstEl.getBoundingClientRect(), n = value => value.toFixed(1);
      const sx = src.left + src.width / 2, sy = src.top + src.height / 2, ex = dst.left + dst.width / 2, ey = dst.top + dst.height / 2;
      const lx = sx + (ex - sx) * .45, ly = Math.max(90, Math.min(sy, ey) - 80), radius = 18;
      const d = 'M' + n(sx) + ' ' + n(sy) + ' C' + n(sx) + ' ' + n(sy - 50) + ' ' + n(lx - 60) + ' ' + n(ly + radius + 20) + ' ' + n(lx) + ' ' + n(ly + radius) + ' A' + radius + ' ' + radius + ' 0 1 1 ' + n(lx + .1) + ' ' + n(ly + radius) + ' C' + n(lx + 50) + ' ' + n(ly + radius + 10) + ' ' + n(ex) + ' ' + n(ey - 80) + ' ' + n(ex) + ' ' + n(ey);
      clearTimeout(this.ft); clearTimeout(this.flyStart); this.setState({ fly: null });
      this.flyStart = setTimeout(() => { if (!this.unmounted) this.setState({ fly: d }); }, 16);
      this.ft = setTimeout(() => { if (!this.unmounted) this.setState({ fly: null }); }, 960);
      return true;
    } catch { return false; }
  }
  totals(items) { const sub = items.reduce((total, line) => total + (prod(line.pid)?.price || 0) * line.qty, 0); const del = !sub ? 0 : this.state.speed === 'exp' ? EXP : sub >= FREE ? 0 : STD; return { sub, del, tot: sub + del }; }
  fillDemo() {
    this.setState({ name: 'Alex Example', phone: '+971 50 123 4567', emirate: 'Dubai', area: 'Sample area', addr: 'Demo building, Unit 101', coErr: false, announcement: 'Sample details filled. Nothing has been submitted.' });
  }
  place() {
    const errors = checkoutErrors(this.state), routeKey = this.top().k;
    if (Object.values(errors).some(Boolean)) {
      buzz(6); this.setState({ coErr: true, announcement: errors.empty ? 'Add a piece before trying checkout.' : 'Use sample details or check the highlighted fields.' }, () => {
        if (this.top().k !== routeKey) return;
        const bad = this.els[routeKey]?.querySelector('input[aria-invalid="true"]');
        if (bad) { bad.scrollIntoView({ behavior: 'instant', block: 'center' }); bad.focus({ preventScroll: true }); }
      });
      return;
    }
    const s = this.state, item = checkoutLine(this.top()), items = (item ? [item] : s.bag).map(line => ({ ...line })), total = this.totals(items);
    const makers = [...new Set(items.map(line => art(prod(line.pid).artist).name))].join(', ');
    const order = { no: 'DEMO-' + (1000 + Math.floor(Math.random() * 9000)), makers, emirate: s.emirate, eta: 'No delivery booked', total: aed(total.tot), items, wa: wa('My NOOL sample edit — ' + items.map(line => prod(line.pid).name).join(', ') + '. Design preview only: ' + publicLink('#/explore')) };
    buzz(10);
    this.replaceTop({ r: 'done' }, { order, buyNow: null, coErr: false, announcement: 'Demo complete. No order was placed or payment taken. Your bag is unchanged.' });
  }
  finish() {
    this.setState(previous => ({ stacks: { ...previous.stacks, [previous.tab]: [previous.stacks[previous.tab][0]], home: [previous.stacks.home[0]] }, tab: 'home', dir: 'tab', seq: previous.seq + 1 }));
  }
  card(p) {
    const a = art(p.artist), sv = this.state.saved.includes(p.id);
    return { id: p.id, name: p.name, img: F[p.img], type: p.type, priceStr: aed(p.price), artistName: a.name, town: a.town, saved: sv, heartFill: sv ? RED : 'none', heartStroke: sv ? RED : INK, saveLabel: sv ? 'Remove ' + p.name + ' from saved' : 'Save ' + p.name,
      heartCls: this.state.lastSaved === p.id ? (this.state.savedPop % 2 ? 'popa' : 'popb') : '', hasBadge: !!(p.isNew || p.few), badge: p.few ? 'Few left' : 'New', badgeBg: p.few ? '#FDFCF8' : 'rgba(253,252,248,0.94)', badgeFg: p.few ? RED : INK,
      open: () => this.openProduct(p.id), toggle: () => this.toggleSave(p.id), quick: (ev) => this.act('add', p.id, ev) };
  }
  match(p, f, q) {
    const a = art(p.artist);
    if (q) { const hay = (p.name + ' ' + a.name + ' ' + a.town + ' ' + a.craft + ' ' + a.craftLabel + ' ' + p.type + ' ' + p.material + ' ' + p.desc + ' ' + p.img).toLowerCase(); if (!q.split(/\s+/).every((w) => hay.includes(w.replace(/s$/, '')))) return false; }
    if (f.types.length && !f.types.includes(p.type)) return false;
    if (f.crafts.length && !f.crafts.includes(a.craft)) return false;
    if (f.studios.length && !f.studios.includes(a.id)) return false;
    if (f.sizes.length && !p.sizes.some((z) => f.sizes.includes(z))) return false;
    if (f.price) { const pr = PRICES.find((x) => x[0] === f.price); if (pr && !pr[2](p.price)) return false; }
    return true;
  }
  sorted(list, sort) { const l = list.slice(); if (sort === 'lo') l.sort((a, b) => a.price - b.price); else if (sort === 'hi') l.sort((a, b) => b.price - a.price); else if (sort === 'new') l.sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0)); return l; }
  setF(patch) { buzz(4); this.setState(previous => ({ f: cleanFilters({ ...previous.f, ...patch }) })); }
  renderVals() {
    const s = this.state, card = (p) => this.card(p), fl = (aid) => s.follow.includes(aid), f = s.f, q = s.q.trim().toLowerCase();
    const results = this.sorted(PRODUCTS.filter((p) => this.match(p, f, q)), f.sort);
    const countWith = (patch) => PRODUCTS.filter((p) => this.match(p, Object.assign({}, f, patch), q)).length;
    const nActive = f.types.length + f.crafts.length + f.sizes.length + f.studios.length + (f.price ? 1 : 0);
    const studioOf = (a) => { const items = PRODUCTS.filter((p) => p.artist === a.id), fo = fl(a.id); return { id: a.id, name: a.name, craft: a.craftLabel, craftLabel: a.craftLabel, town: a.town, tag: a.tag, avatar: a.avatar, cover: a.cover, pieces: plural(items.length, 'piece'), from: aed(Math.min(...items.map((p) => p.price))), following: fo, fLabel: fo ? 'Following' : 'Follow', fBg: fo ? 'transparent' : INK, fFg: fo ? INK : GROUND, fBd: fo ? 'rgba(31,33,29,0.25)' : INK, toggleFollow: () => this.toggleFollow(a.id), open: () => this.openArtist(a.id), thumbs: items.slice(0, 3).map(card) }; };
    const bagCount = s.bag.reduce((n, l) => n + l.qty, 0), bt = this.totals(s.bag);
    const lineOf = l => { const p = prod(l.pid); return { id: l.pid + ':' + l.size, name: p.name, size: l.size, qty: l.qty, img: F[p.img], artistName: art(p.artist).name, lineStr: aed(p.price * l.qty), incDisabled: l.qty >= MAX_QTY, open: () => this.openProduct(p.id), inc: () => this.changeQuantity(l.pid, l.size, 1), dec: () => this.changeQuantity(l.pid, l.size, -1), remove: () => this.removeLine(l.pid, l.size) }; };
    const currentItem = checkoutLine(this.top()), coItems = currentItem ? [currentItem] : s.bag, ct = this.totals(coItems), errors = checkoutErrors(s);
    const opt = (on, pick) => ({ on, bg: on ? '#FDFCF8' : 'transparent', bd: on ? INK : 'rgba(31,33,29,0.18)', pick: () => { buzz(4); pick(); } });
    const fchip = (id, label, n) => Object.assign({ label: n ? label + ' · ' + n : label, open: () => { buzz(4); this.setState({ fsheet: id }); } }, chip(!!n));
    const sortLabel = SORTS.find((x) => x[0] === f.sort)[1];
    const pills = [];
    f.types.forEach((v) => pills.push({ label: v, remove: () => this.setF({ types: tog(f.types, v) }) }));
    f.crafts.forEach((v) => pills.push({ label: v, remove: () => this.setF({ crafts: tog(f.crafts, v) }) }));
    f.sizes.forEach((v) => pills.push({ label: 'Size ' + v, remove: () => this.setF({ sizes: tog(f.sizes, v) }) }));
    f.studios.forEach((v) => pills.push({ label: art(v).name, remove: () => this.setF({ studios: tog(f.studios, v) }) }));
    if (f.price) pills.push({ label: PRICES.find((x) => x[0] === f.price)[1], remove: () => this.setF({ price: null }) });
    const studioHits = q ? ARTISTS.filter((a) => (a.name + ' ' + a.town + ' ' + a.craft).toLowerCase().includes(q)).map(studioOf) : [];
    const scatList = ['All'].concat(CRAFTS.map((c) => c[0]));
    const shared = {
      back: () => this.pop(), goBagTab: () => this.rootTo('bag'), goShop: () => this.browse({}), goStudios: () => this.tabTo('studios'), finish: () => this.finish(),
      setTopBag: this.setTopBag, setSearch: this.setSearch,
      focusSearch: () => this.browse({}, true),
      logoTop: () => this.rootTo('home'), goExplore: () => this.browse({ q: '', f: Object.assign({}, EMPTYF) }), goArtists: () => this.tabTo('studios'),
      heroImg: F.everyday, heroP: Object.assign(card(PRODUCTS[0]), { town: 'Kochi' }),
      homeChips: ['All pieces'].concat(TYPES).map((t) => ({ label: t, pick: () => this.browse({ q: '', f: Object.assign({}, EMPTYF, { types: t === 'All pieces' ? [] : [t] }) }) })),
      archRail: ARTISTS.map(studioOf),
      edit: PRODUCTS.filter((p) => !p.heritage).map(card),
      heritage: PRODUCTS.filter((p) => p.heritage).map(card), seeHeritage: () => this.browse({ q: '', f: Object.assign({}, EMPTYF, { crafts: ['Hand-painted', 'Block print'] }) }),
      studios: ARTISTS.map(studioOf),
      q: s.q, qFull: !!q, onQ: (ev) => this.setState({ q: ev.target.value.slice(0, 100) }), clearQ: () => { this.setState({ q: '' }); try { this.searchEl && this.searchEl.focus(); } catch (e) {} },
      showTrending: !q && nActive === 0,
      trending: [['Linen', { q: 'linen' }], ['Co-ords', { f: Object.assign({}, EMPTYF, { types: ['Co-ords'] }) }], ['Kasavu', { q: 'kasavu' }], ['Hand-painted', { f: Object.assign({}, EMPTYF, { crafts: ['Hand-painted'] }) }], ['Under AED 150', { f: Object.assign({}, EMPTYF, { price: 'u150' }) }], ['Dresses', { f: Object.assign({}, EMPTYF, { types: ['Dresses'] }) }]].map(([label, patch]) => ({ label, pick: () => { buzz(4); this.setState(patch); } })),
      filtersLabel: nActive ? 'Filters · ' + nActive : 'Filters', openAllFilters: () => { buzz(4); this.setState({ fsheet: 'all' }); }, openSort: () => { buzz(4); this.setState({ fsheet: 'sort' }); },
      fchips: [fchip('type', 'Category', f.types.length), fchip('craft', 'Craft', f.crafts.length), fchip('size', 'Size', f.sizes.length), fchip('price', 'Price', f.price ? 1 : 0), fchip('studio', 'Artist', f.studios.length)],
      hasActive: pills.length > 0, activePills: pills, clearAll: () => { buzz(6); this.setState({ f: Object.assign({}, EMPTYF, { sort: f.sort }), q: '' }); },
      hasStudioHits: studioHits.length > 0, studioHits,
      results: results.map(card), resultLabel: plural(results.length, 'piece'), noResults: results.length === 0, sortLabel,
      scats: scatList.map((c) => Object.assign({ label: c, on: c === s.scat, pick: () => { buzz(4); this.setState({ scat: c }); } }, chip(c === s.scat))),
      studioCards: ARTISTS.filter((a) => s.scat === 'All' || a.craft === s.scat).map(studioOf), studioCount: plural(ARTISTS.length, 'artist'),
      svP: s.savedMode === 'p', svS: s.savedMode === 's', svPBg: s.savedMode === 'p' ? '#FDFCF8' : 'transparent', svSBg: s.savedMode === 's' ? '#FDFCF8' : 'transparent', toSvP: () => this.setState({ savedMode: 'p' }), toSvS: () => this.setState({ savedMode: 's' }),
      savedItems: PRODUCTS.filter((p) => s.saved.includes(p.id)).map(card), savedEmpty: s.saved.length === 0, savedCount: s.saved.length,
      followed: ARTISTS.filter((a) => fl(a.id)).map(studioOf), followEmpty: s.follow.length === 0, followCount: s.follow.length,
      lines: s.bag.map(lineOf), bagEmpty: s.bag.length === 0, bagFull: s.bag.length > 0, bagCount, hasBag: bagCount > 0, bagCountStr: bagCount ? plural(bagCount, 'piece') : '', badgeCls: s.pop % 2 ? 'popa' : 'popb', tugCls: s.pop ? (s.pop % 2 ? 'tuga' : 'tugb') : '',
      subStr: aed(bt.sub), delStr: bt.del ? aed(bt.del) : 'Free', totStr: aed(bt.tot), freePct: Math.min(100, Math.round(bt.sub / FREE * 100)) + '%', freeNote: bt.sub >= FREE ? 'Sample: free standard delivery at this subtotal.' : 'Sample standard delivery: ' + aed(FREE - bt.sub) + ' from the free threshold',
      waBag: wa('My NOOL sample edit:\n' + s.bag.map(l => '• ' + prod(l.pid).name + ' (' + l.size + ') × ' + l.qty).join('\n') + '\nDesign preview only: ' + publicLink('#/explore')),
      bagApple: () => this.checkoutNow(), goCheckout: () => this.checkoutNow(),
      co: {
        lines: coItems.map(lineOf), subStr: aed(ct.sub), delStr: ct.del ? aed(ct.del) : 'Free', totStr: aed(ct.tot), err: s.coErr,
        nameBad: s.coErr && errors.name, phoneBad: s.coErr && errors.phone, addrBad: s.coErr && errors.addr,
        nameBd: s.coErr && errors.name ? RED : '#D3CFC4', phoneBd: s.coErr && errors.phone ? RED : '#D3CFC4', addrBd: s.coErr && errors.addr ? RED : '#D3CFC4',
        name: s.name, phone: s.phone, emirate: s.emirate, area: s.area, addr: s.addr, emirates: EMIRATES,
        onName: (ev) => this.setState({ name: ev.target.value.slice(0, 80) }), onPhone: (ev) => this.setState({ phone: ev.target.value.slice(0, 24) }), onArea: (ev) => this.setState({ area: ev.target.value.slice(0, 80) }), onAddr: (ev) => this.setState({ addr: ev.target.value.slice(0, 160) }), onEmirate: (ev) => { if (EMIRATES.includes(ev.target.value)) this.setState({ emirate: ev.target.value }); },
        speeds: [Object.assign({ label: 'Standard', note: 'Sample: ' + (ct.sub >= FREE ? 'Free' : aed(STD)) + ' · 5–8 days' }, opt(s.speed === 'std', () => this.setState({ speed: 'std' }))), Object.assign({ label: 'Express', note: 'Sample: ' + aed(EXP) + ' · 3–4 days' }, opt(s.speed === 'exp', () => this.setState({ speed: 'exp' })))],
        pays: [Object.assign({ label: 'Card', note: 'Demo selection only' }, opt(s.pay === 'card', () => this.setState({ pay: 'card' }))), Object.assign({ label: 'Cash on delivery', note: 'Demo selection only' }, opt(s.pay === 'cod', () => this.setState({ pay: 'cod' })))],
        fillDemo: () => this.fillDemo(), applePay: () => this.fillDemo(), place: () => this.place(), placeLabel: 'Complete demo · ' + aed(ct.tot)
      },
      order: s.order || { no: '', makers: '', emirate: '', eta: '', total: '', wa: wa('Explore this NOOL design preview: ' + publicLink('#/explore')) }
    };
    const entryOf = (e, idx, list, t) => {
      const top = idx === list.length - 1, active = t === s.tab;
      const cls = top && active && s.dir !== 'none' ? ({ push: 'pin', pop: 'pbk', tab: 'tf' })[s.dir] + (s.seq % 2) : '';
      const under = idx === list.length - 2 && active && s.dir === 'push';
      const v = Object.assign({}, shared, { k: e.k, route: e.r, tabId: t, active: top && active && !e.leaving, cls: e.leaving ? 'pexit' : under ? 'pout' + (s.seq % 2) : cls, vis: top || under || e.leaving ? 'inherit' : 'hidden', z: String(idx + 1), setEl: this.screenRef(e.k),
        barOp: s.scrolled[e.k] ? '1' : '0',
        onScr: ev => {
          this.scrollPositions[e.k] = ev.currentTarget.scrollTop;
          if (this.top().k === e.k) { clearTimeout(this.scrollTimer); this.scrollTimer = setTimeout(this.checkpointScroll, 180); }
          if (e.r !== 'product' && e.r !== 'artist') return;
          const on = ev.currentTarget.scrollTop > (e.r === 'product' ? 380 : 150);
          if (on !== !!this.state.scrolled[e.k]) this.setState(previous => ({ scrolled: { ...previous.scrolled, [e.k]: on } }));
        } });
      ['home', 'browse', 'studios', 'saved', 'bag', 'artist', 'product', 'checkout', 'done'].forEach((r) => { v['is' + r.charAt(0).toUpperCase() + r.slice(1)] = e.r === r; });
      if (e.r === 'product') {
        const p = prod(e.pid), a = art(p.artist), size = this.sizeFor(p), gi = s.gal[e.k] || 0;
        v.pr = Object.assign(card(p), {
          desc: p.desc, material: p.material, fit: p.fit, craft: a.craftLabel, town: a.town, story: a.story, eta: 'Sample estimate: ' + eta(), shipNote: 'Sample delivery: free from ' + aed(FREE),
          openArtist: () => this.openArtist(a.id),
          slides: [{ img: F[p.img], zoom: '1', alt: p.name }].concat(p.alt.map((u) => ({ img: u, zoom: '1', alt: p.name + ', ' + a.name + ' studio' }))).concat([{ img: F[p.img], zoom: '2', alt: p.name + ', close-up' }]),
          dots: [0].concat(p.alt.map((x, i) => i + 1)).concat([p.alt.length + 1]).map((i) => ({ w: i === gi ? '18px' : '6px', bg: i === gi ? INK : 'rgba(31,33,29,0.25)' })),
          onGal: (ev) => { const el = ev.currentTarget, i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth)); if (i !== (this.state.gal[e.k] || 0)) { buzz(3); this.setState({ gal: Object.assign({}, this.state.gal, { [e.k]: i }) }); } },
          sizes: p.sizes.map((z) => { const on = z === size; return Object.assign({ label: z, on, pick: () => { buzz(5); if (z !== 'One size') this.setState({ mySize: z }); } }, on ? { bg: INK, fg: GROUND, bd: INK } : { bg: '#FDFCF8', fg: INK, bd: 'rgba(31,33,29,0.2)' }); }),
          add: (ev) => this.act('add', p.id, ev), buy: (ev) => this.act('buy', p.id, ev),
          wa: wa('A piece from my NOOL sample edit: ' + p.name + ' by ' + a.name + '. Design preview: ' + publicLink('#/product/' + p.id)),
          more: PRODUCTS.filter((x) => x.id !== p.id && (x.artist === p.artist || x.type === p.type)).slice(0, 6).map(card)
        });
      }
      if (e.r === 'artist') {
        const a = art(e.aid), fo = fl(a.id), pt = s.ptab[e.k] || 'shop', ps = s.psort[e.k] || 'rec', items = PRODUCTS.filter((p) => p.artist === a.id);
        v.ar = { name: a.name, cover: a.cover, avatar: a.avatar, craft: a.craftLabel, place: a.town, bio: a.bio, story: a.story, steps: a.steps.map((t2, i) => ({ n: String(i + 1), t: t2 })),
          meta: plural(items.length, 'piece') + ' · ' + kfmt(a.followers + (fo ? 1 : 0)) + ' followers · from ' + aed(Math.min(...items.map((p) => p.price))),
          following: fo, toggleFollow: () => this.toggleFollow(a.id), fLabel: fo ? 'Following' : 'Follow', fBg: fo ? 'transparent' : RED, fFg: fo ? INK : '#FFFFFF', fBd: fo ? 'rgba(31,33,29,0.25)' : RED,
          wa: wa('Explore ' + a.name + ' in the NOOL design preview: ' + publicLink('#/artist/' + a.id)), share: wa('Explore ' + a.name + ' in the NOOL design preview: ' + publicLink('#/artist/' + a.id)),
          tabs: [['shop', 'Shop · ' + items.length], ['about', 'About']].map(([id, label]) => ({ label, on: pt === id, fg: pt === id ? INK : '#77766E', bd: pt === id ? INK : 'transparent', pick: () => { buzz(4); this.setState({ ptab: Object.assign({}, this.state.ptab, { [e.k]: id }) }); } })),
          sorts: [['rec', 'Featured'], ['new', 'Newest'], ['lo', 'Price ↑'], ['hi', 'Price ↓']].map(([id, label]) => Object.assign({ label, on: ps === id, pick: () => { buzz(4); this.setState({ psort: Object.assign({}, this.state.psort, { [e.k]: id }) }); } }, chip(ps === id))),
          tShop: pt === 'shop', tAbout: pt === 'about', items: this.sorted(items, ps).map(card) };
      }
      return v;
    };
    const tabs = TABS.map((t) => { let list = s.stacks[t]; if (s.leaving && s.leaving.tab === t) { const ent = entryOf(Object.assign({}, s.leaving.e, { leaving: true }), list.length, list.concat([s.leaving.e]), t); return { id: t, vis: t === s.tab ? 'visible' : 'hidden', entries: list.map((e, i) => entryOf(e, i, list, t)).concat([ent]) }; } return { id: t, vis: t === s.tab ? 'visible' : 'hidden', entries: list.map((e, i) => entryOf(e, i, list, t)) }; });
    const hideBar = HIDE.includes(s.stacks[s.tab].slice(-1)[0].r);
    const LABELS = { home: 'Home', shop: 'Explore', studios: 'Artists', saved: 'Saved', bag: 'Bag' };
    const tabItems = TABS.map((t) => { const on = t === s.tab; return { id: t, label: LABELS[t], aria: t === 'bag' ? 'Bag, ' + bagCount + ' items' : LABELS[t], cur: on ? 'page' : 'false', fg: on ? RED : '#4A4A44', fw: on ? '700' : '600', pill: on ? 'rgba(164,71,47,0.13)' : 'transparent', pillShadow: on ? 'inset 0 1px 0 rgba(255,255,255,0.7)' : 'none', sw: on ? '2' : '1.7', fill: on && t === 'saved' ? RED : 'none', iHome: t === 'home', iShop: t === 'shop', iStudios: t === 'studios', iSaved: t === 'saved', iBag: t === 'bag', badge: t === 'bag' && bagCount > 0, setRef: (el) => { if (el) this.tabRefs[t] = el; }, go: () => this.tabTo(t) }; });
    let sheet = null;
    if (s.sheet) { const p = prod(s.sheet.pid), a = art(p.artist), mode = s.sheet.mode; sheet = { img: F[p.img], name: p.name, artistName: a.name, priceStr: aed(p.price), fit: p.fit + '.', title: mode === 'buy' ? 'Pick a size to preview' : 'Pick a size to add', sizes: p.sizes.map((z) => ({ label: z, pick: (ev) => { this.setState({ mySize: z }); this.perform(mode, p.id, z, ev); } })) }; }
    let fs = null;
    if (s.fsheet) {
      const sec = s.fsheet, mk = (on, label, pick, count) => Object.assign({ label, on, pick, hasCount: count !== undefined, count: count !== undefined ? String(count) : '' }, chip(on));
      const all = [
        { id: 'sort', title: 'Sort by', opts: SORTS.map(([id, label]) => mk(f.sort === id, label, () => this.setF({ sort: id }))) },
        { id: 'type', title: 'Category', opts: TYPES.map((t) => mk(f.types.includes(t), t, () => this.setF({ types: tog(f.types, t) }), countWith({ types: [t] }))) },
        { id: 'craft', title: 'Craft', opts: CRAFTS.map(([c]) => mk(f.crafts.includes(c), c, () => this.setF({ crafts: tog(f.crafts, c) }), countWith({ crafts: [c] }))) },
        { id: 'size', title: 'Size', opts: SIZES.map((z) => mk(f.sizes.includes(z), z, () => this.setF({ sizes: tog(f.sizes, z) }))) },
        { id: 'price', title: 'Price', opts: PRICES.map(([id, label]) => mk(f.price === id, label, () => this.setF({ price: f.price === id ? null : id }), countWith({ price: id }))) },
        { id: 'studio', title: 'Artist', opts: ARTISTS.map((a) => mk(f.studios.includes(a.id), a.name, () => this.setF({ studios: tog(f.studios, a.id) }), countWith({ studios: [a.id] }))) }
      ];
      const sections = (sec === 'all' ? all : all.filter((g) => g.id === sec)).map((g) => Object.assign({}, g, { showTitle: sec === 'all' }));
      const titleOf = sec === 'all' ? 'Filter & sort' : all.find((g) => g.id === sec).title;
      fs = { title: titleOf, sections, showLabel: 'Show ' + plural(results.length, 'piece'), resetLabel: sec === 'sort' ? 'Reset' : 'Clear',
        reset: () => { buzz(5); const patch = { all: Object.assign({}, EMPTYF), sort: { sort: 'rec' }, type: { types: [] }, craft: { crafts: [] }, size: { sizes: [] }, price: { price: null }, studio: { studios: [] } }[sec]; this.setState({ f: Object.assign({}, f, patch) }); } };
    }
    const toast = s.toast || { img: '', title: '', sub: '', actLabel: '', act: () => {} };
    return { tabs, tabItems, goHome: () => this.rootTo('home'), goBag: () => this.rootTo('bag'), setTopBag: this.setTopBag, hasBag: bagCount > 0, currentRoute: this.top().r, currentTab: s.tab, navHidden: hideBar, announcement: s.announcement || '', storageAvailable: s.storageAvailable, tabbarT: hideBar ? 'translateY(140%)' : 'none', bagCount, badgeCls: s.pop % 2 ? 'popa' : 'popb',
      hasToast: !!s.toast, toast, toastBottom: hideBar ? 'calc(92px + env(safe-area-inset-bottom))' : 'calc(86px + env(safe-area-inset-bottom))',
      hasSheet: !!sheet, sheet: sheet || { img: '', name: '', artistName: '', priceStr: '', fit: '', title: '', sizes: [] }, closeSheet: () => this.closeSheetAnim('sheet'), sheetCls: s.closing === 'sheet' ? 'sheet-out' : 'sheet', sheetDim: s.closing === 'sheet' ? 'dim-out' : 'dim', fCls: s.closing === 'fsheet' ? 'sheet-out' : 'sheet', fDim: s.closing === 'fsheet' ? 'dim-out' : 'dim',
      hasFilter: !!fs, fs: fs || { title: '', sections: [], showLabel: '', resetLabel: '', reset: () => {} }, closeFilter: () => { buzz(5); this.closeSheetAnim('fsheet'); },
      hasFly: !!s.fly, flyD: s.fly || 'M0 0', splash: s.splash, skipSplash: () => this.setState({ splash: false }) };
  }
}

ReactDOM.createRoot(document.getElementById('mount')).render(React.createElement(Component, {}));
