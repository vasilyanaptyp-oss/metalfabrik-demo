/* Metalfabrik demo · demo-overlay.js (owner: admin demo, 20.12)
 * The "backend" of the admin demo is this browser: small data in localStorage (key mfdemo.v1), photos and files as blobs
 * in IndexedDB (db mfdemo). This plain script is loaded first on every site page and in /admin/. It wraps window.fetch so
 * that data/*.json, data/p/*.json, content/blog*.json and content/pages*.json come back merged with the changes saved in
 * the admin. Nothing saved -> every request passes through untouched.
 * The home page renders synchronously from inline JSON: index.html calls MFDemo.home(DATA) (one-line hook).
 * Media saved in the admin are referenced as "mf-media:<id>" and turned into object URLs here.
 */
(function () {
  'use strict';
  if (window.MFDemo) return;
  var KEY = 'mfdemo.v1';
  var HM = 'mfdemo.hm.';               /* small data-URL copies of uploaded photos used on the home page (sync render) */
  /* cleared by Reset demo together with KEY: versions of products and who is signed in (admin), requests, 3D downloads and sign-ins (site) */
  var RESET = ['mfdemo.versions', 'mfdemo.me', 'mf.quotes', 'mf.downloads', 'mf.accounts'];
  var me = document.currentScript;
  var ROOT_URL = new URL('../../', me && me.src ? me.src : location.href);
  var ROOT = ROOT_URL.href, ROOT_PATH = ROOT_URL.pathname;
  var qs = new URLSearchParams(location.search);
  var PREVIEW = qs.get('mfpreview') === '1';
  var ofetch = window.fetch ? window.fetch.bind(window) : null;
  var BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

  /* pages whose address can be changed in the admin: file -> [parameter, group in the store] */
  var ADDRESS = { 'product.html': ['p', 'products'], 'category.html': ['c', 'categories'], 'blog.html': ['p', 'posts'], 'page.html': ['p', 'pages'] };
  var FILE = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  /* the key of the entry that has this address now */
  function keyBySlug(group, slug) {
    var G = group || {};
    for (var k in G) if (G[k] && (G[k].slug || k) === slug) return k;
    return null;
  }
  /* an old address leads to the new one, like the 301 redirect of the live site */
  (function () {
    var a = ADDRESS[FILE], slug = a && qs.get(a[0]), st = slug && read(), G = (st && st[a[1]]) || {};
    if (!slug || keyBySlug(G, slug)) return;
    for (var k in G) {
      var x = G[k];
      if (!x || !x.slug || x._deleted || x.slug === slug || !(k === slug || x._orig_slug === slug || (x._slugs || []).indexOf(slug) >= 0)) continue;
      qs.set(a[0], x.slug);
      var u = new URL(location.href); u.searchParams.set(a[0], x.slug); history.replaceState(history.state, '', u);
      return;
    }
  })();

  /* ------------------------------------------------------------ state */
  function read() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s && typeof s === 'object' ? s : null; } catch (e) { return null; }
  }
  function withPreview(st) {
    var pv = null;
    try { pv = JSON.parse(localStorage.getItem('mfdemo.preview') || 'null'); } catch (e) { pv = null; }
    st = clone(st || {}) || {};
    if (!pv) return st;
    if (pv.kind === 'product' && pv.id && pv.patch) {
      st.products = st.products || {};
      var prev = st.products[pv.id] || {};
      var pt = Object.assign({}, prev, pv.patch);
      if (!pt._new && !pt._orig_slug && pv.orig_slug && pv.orig_slug !== pt.slug) pt._orig_slug = pv.orig_slug;
      st.products[pv.id] = pt;
      if (st.deleted) delete st.deleted[pv.id];
    } else if (pv.kind === 'post' && pv.slug && pv.post) {
      st.posts = st.posts || {}; st.posts[pv.key || pv.slug] = Object.assign({}, st.posts[pv.key || pv.slug] || {}, pv.post);
    } else if (pv.kind === 'page' && pv.slug && pv.page) {
      st.pages = st.pages || {}; st.pages[pv.key || pv.slug] = Object.assign({}, st.pages[pv.key || pv.slug] || {}, pv.page);
    }
    return st;
  }
  function empty(st) {
    if (!st) return true;
    for (var k in st) {
      if (/^(v|rev|log|accounts|media|users|requests|imports)$/.test(k)) continue;   /* only the admin reads these */
      var v = st[k];
      if (v == null) continue;
      if (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length) continue;
      if (Array.isArray(v) && !v.length && k !== 'gallery') continue;
      return false;
    }
    return true;
  }
  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function arr(j, key) { return Array.isArray(j) ? j : (j && j[key]) || []; }
  function L(f, l) { return f == null ? '' : typeof f === 'string' ? f : (f[l || 'en'] || f.en || ''); }

  /* ------------------------------------------------------------ IndexedDB (blobs) */
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error('IndexedDB is not available'));
      var r = indexedDB.open('mfdemo', 1);
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains('blobs')) r.result.createObjectStore('blobs'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = r.onblocked = function () { rej(storeError(r.error)); };
    });
    dbp.catch(function () { dbp = null; });   /* a failed open is not remembered: the next upload tries again */
    return dbp;
  }
  /* Every storage failure leaves here as a real Error with a sentence a person can read. The browser may give no error
     object at all: WebKit aborts the transaction with transaction.error = null and keeps the reason on the request. */
  function storeError(e) {
    var name = (e && e.name) || '', detail = (e && e.message) || '';
    var err = new Error(name === 'QuotaExceededError'
      ? 'the storage of this browser is full. “Reset demo” in the user menu frees it (all demo changes are cleared), then upload again.'
      : 'this browser refused to store the file. Try again, or open the admin in another browser.');
    err.name = name || 'StorageError';
    err.detail = detail;   /* the browser's own wording, for whoever debugs; not shown */
    return err;
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t, r, out, why = null;
        try { t = d.transaction('blobs', mode); r = fn(t.objectStore('blobs')); } catch (e) { return rej(storeError(e)); }
        if (r) { r.onsuccess = function () { out = r.result; }; r.onerror = function () { why = r.error; }; }
        t.oncomplete = function () { res(out); };
        t.onerror = t.onabort = function () { rej(storeError(t.error || why)); };
      });
    });
  }
  /* Some browsers cannot keep a Blob in IndexedDB (WebKit in a private window answers "Error preparing Blob/File data to be
     stored in object store"). Their uploads are stored as plain bytes with the type next to them; getBlob gives back a Blob either way. */
  var bytesOnly = false;
  function putBytes(id, blob) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { res(fr.result); };
      fr.onerror = function () { rej(storeError(fr.error)); };
      fr.readAsArrayBuffer(blob);
    }).then(function (buf) { return tx('readwrite', function (s) { return s.put({ type: blob.type || '', buf: buf }, id); }); });
  }
  function putBlob(id, blob) {
    if (bytesOnly) return putBytes(id, blob);
    return tx('readwrite', function (s) { return s.put(blob, id); }).catch(function (e) {
      if (e && e.name === 'QuotaExceededError') throw e;
      return putBytes(id, blob).then(function (r) { bytesOnly = true; return r; });   /* fails too: that error is the one reported */
    });
  }
  function asBlob(v) { return v && !(v instanceof Blob) && v.buf ? new Blob([v.buf], { type: v.type || '' }) : v; }
  function getBlob(id) { return tx('readonly', function (s) { return s.get(id); }).then(asBlob).catch(function () { return null; }); }
  function delBlob(id) { return tx('readwrite', function (s) { return s.delete(id); }); }
  var urls = {};
  function mediaURL(ref) {
    var id = String(ref || '').replace(/^mf-media:/, '');
    if (urls[id]) return Promise.resolve(urls[id]);
    return getBlob(id).then(function (b) { if (!b) return BLANK; urls[id] = URL.createObjectURL(b); return urls[id]; });
  }
  var REF_RE = /mf-media:[A-Za-z0-9_-]+/g;
  function resolve(obj) {
    var s = JSON.stringify(obj);
    if (!s || s.indexOf('mf-media:') < 0) return Promise.resolve(obj);
    var ids = {}; (s.match(REF_RE) || []).forEach(function (m) { ids[m] = 1; });
    var keys = Object.keys(ids);
    return Promise.all(keys.map(mediaURL)).then(function (list) {
      var map = {}; keys.forEach(function (k, i) { map[k] = list[i]; });
      return JSON.parse(s.replace(REF_RE, function (m) { return map[m] || BLANK; }));
    });
  }

  /* ------------------------------------------------------------ products */
  var LIGHT_KEYS = ['sku', 'slug', 'name', 'family_id', 'families', 'config_label', 'is_default_config', 'categories', 'price_from_eur', 'materials', 'tags'];
  function applyProduct(p, patch) {
    var o = Object.assign({}, p);
    Object.keys(patch).forEach(function (k) {
      if (k.charAt(0) === '_' || k === 'variation_prices' || k === 'value_prices') return;
      o[k] = clone(patch[k]);
    });
    var vp = patch.variation_prices;
    if (vp && Array.isArray(o.variations)) o.variations = o.variations.map(function (v) { return v && v.sku && vp[v.sku] != null ? Object.assign({}, v, { price_eur: vp[v.sku] }) : v; });
    var ap = patch.value_prices;
    if (ap && Array.isArray(o.attributes)) {
      o.attributes = o.attributes.map(function (a) {
        if (!a || !Array.isArray(a.values)) return a;
        return Object.assign({}, a, { values: a.values.map(function (v) {
          var x = ap[(a.key || L(a.name)) + '|' + (v.value || L(v.label))];
          return x ? Object.assign({}, v, x) : v;
        }) });
      });
    }
    if (o.status === 'draft') o.published = false;
    return o;
  }
  function lightOf(full, orig, opt) {
    var o = orig ? Object.assign({}, orig) : { id: full.id };
    LIGHT_KEYS.forEach(function (k) { if (full[k] !== undefined) o[k] = clone(full[k]); });
    if (full.images) {
      o.images = full.images.slice(0, 2);
      o.image_meta = (full.image_meta || []).slice(0, 2).map(function (m) {
        if (!m) return m;
        var x = { w: m.w, h: m.h, kind: m.kind };
        if (m.base) x.base = m.base;
        if (m.trim) x.trim = { w: m.trim.w, h: m.trim.h, base: m.trim.base };
        return x;
      });
    }
    if (full.variations) o.variation_skus = full.variations.filter(function (v) { return (opt && opt.all) || v.enabled !== false; }).map(function (v) { return v.sku; }).filter(Boolean);
    if (full.published === false) o.published = false;
    if (full.status) o.status = full.status;
    return o;
  }
  function visible(p, opt) { return opt.all || opt.preview || p.published !== false; }
  /* what the site sees: options marked "not visible on the product page" are left out (never options used by variations) */
  function siteView(p, opt) {
    if (!p || opt.all || !Array.isArray(p.attributes)) return p;
    /* variations that are not available leave the site, and with them the option values that no other variation uses */
    if ((p.variations || []).some(function (v) { return v && v.enabled === false; })) {
      var had = {}, left = {}, on = p.variations.filter(function (v) { return v.enabled !== false; });
      var note = function (v, o) { Object.keys(v.attrs || {}).forEach(function (k) { o[k + '|' + v.attrs[k]] = 1; }); };
      p.variations.forEach(function (v) { note(v, had); }); on.forEach(function (v) { note(v, left); });
      p = Object.assign({}, p, { variations: on, attributes: !on.length ? p.attributes : p.attributes.map(function (a) {
        return Object.assign({}, a, { values: (a.values || []).filter(function (v) { var k = v.attr ? v.attr + '|' + (v.on || 'yes') : a.key + '|' + v.value; return !had[k] || left[k]; }) });
      }).filter(function (a) { return a.values.length; }) });
    }
    if (!p.attributes.some(function (a) { return a && a.visible === false; })) return p;
    var used = {};
    (p.variations || []).forEach(function (v) { Object.keys(v.attrs || {}).forEach(function (k) { used[k] = 1; }); });
    return Object.assign({}, p, { attributes: p.attributes.filter(function (a) {
      if (!a || a.visible !== false) return true;
      return used[a.key] || (a.values || []).some(function (v) { return v.attr && used[v.attr]; });
    }) });
  }
  function mergeProducts(list, st, opt, light) {
    var P = st.products || {}, D = st.deleted || {}, out = [], seen = {};
    list.forEach(function (p) {
      if (!p) return;
      seen[p.id] = 1;
      if (D[p.id]) { if (opt.all) out.push(Object.assign({}, p, { _deleted: true })); return; }
      var patch = P[p.id];
      if (!patch) { out.push(p); return; }
      var full = applyProduct(p, patch);
      var o = light ? lightOf(full, p, opt) : siteView(full, opt);
      if (visible(o, opt)) out.push(o);
    });
    Object.keys(P).forEach(function (id) {
      var patch = P[id];
      if (!patch || !patch._new || seen[id] || D[id]) return;
      var full = applyProduct({ id: id }, patch);
      var o = light ? lightOf(full, null, opt) : siteView(full, opt);
      if (visible(o, opt)) out.push(o);
    });
    return out;
  }
  function findPatchBySlug(st, slug) {
    var P = st.products || {}, ids = Object.keys(P);
    for (var i = 0; i < ids.length; i++) if (P[ids[i]] && P[ids[i]].slug === slug) return ids[i];
    for (i = 0; i < ids.length; i++) if (P[ids[i]] && P[ids[i]]._orig_slug === slug) return ids[i];
    return null;
  }
  function oneProduct(slug, st, opt) {
    var id = findPatchBySlug(st, slug);
    var patch = id ? st.products[id] : null;
    if (patch && patch._new) {
      if ((st.deleted || {})[id]) return Promise.resolve(null);
      var o = applyProduct({ id: id }, patch);
      return Promise.resolve(visible(o, opt) ? siteView(o, opt) : null);
    }
    var origSlug = patch && patch._orig_slug ? patch._orig_slug : slug;
    return getOrig('data/p/' + origSlug + '.json').then(function (p) {
      if (!p) return null;
      if ((st.deleted || {})[p.id]) return null;
      var pt = (st.products || {})[p.id];
      var o = pt ? applyProduct(p, pt) : p;
      return visible(o, opt) ? siteView(o, opt) : null;
    });
  }

  /* ------------------------------------------------------------ other collections */
  function mergeById(list, patches, opt, flag) {
    patches = patches || {};
    var out = [], seen = {};
    list.forEach(function (x) {
      if (!x) return;
      seen[x.id] = 1;
      var p = patches[x.id];
      var o = p ? Object.assign({}, x, clone(p)) : x;
      if (p && p._deleted) { if (opt.all) out.push(o); return; }
      if (flag && o[flag] === false && !opt.all && !opt.preview) return;
      out.push(o);
    });
    Object.keys(patches).forEach(function (id) {
      var p = patches[id];
      if (!p || !p._new || seen[id] || (p._deleted && !opt.all)) return;
      var o = clone(p); o.id = o.id || id;
      if (flag && o[flag] === false && !opt.all && !opt.preview) return;
      out.push(o);
    });
    return out;
  }
  function mergeCategories(list, st, opt) {
    var out = mergeById(list, st.categories, opt, opt.all ? null : 'published');
    return out.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  }
  function mergeSlides(j, st, opt) {
    var list = arr(j, 'slides').slice(), S = st.slides || {}, seen = {};
    list = list.map(function (s) {
      seen[s.id] = 1;
      var p = S[s.id]; if (!p) return s;
      var o = Object.assign({}, s, clone(p));
      if (p.image) o.image = Object.assign({}, s.image || {}, { src: p.image, base: null, widths: null });
      return o;
    });
    Object.keys(S).forEach(function (id) {
      if (seen[id] || !S[id] || S[id]._deleted) return;
      if (!S[id]._new && S[id].published == null) return;   /* a slide that lives only in the home page data keeps its own flag there */
      var p = clone(S[id]);
      list.push({ id: id, order: p.order != null ? p.order : 99, published: p.published !== false, headline: p.headline || p.title, text: p.text,
        cta: p.cta ? { label: p.cta.label, link: { type: 'url', href: p.cta.href } } : undefined,
        cta2: p.link ? { label: p.link.label, link: { type: 'url', href: p.link.href } } : undefined,
        image: p.image ? { src: p.image, alt: p.alt || p.headline } : undefined });
    });
    list = list.filter(function (s) { return !(S[s.id] && S[s.id]._deleted); });
    list.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    return Array.isArray(j) ? list : Object.assign({}, j, { slides: list });
  }
  function mergePosts(list, st, opt) {
    var B = st.posts || {}, out = [], seen = {};
    list.forEach(function (p) {
      seen[p.slug] = 1;
      var x = B[p.slug];
      if (x && x._deleted) { if (opt.all) out.push(Object.assign({}, p, { _deleted: true })); return; }
      var o = x ? Object.assign({}, p, clone(x)) : p;
      delete o.body;
      if (o.published === false && !opt.all && !opt.preview) return;
      out.push(o);
    });
    Object.keys(B).forEach(function (slug) {
      var x = B[slug];
      if (!x || seen[slug] || x._deleted) return;
      var o = clone(x); delete o.body; o.slug = x.slug || slug;
      if (o.published === false && !opt.all && !opt.preview) return;
      out.push(o);
    });
    return out.sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
  }
  function mergePages(list, st, opt) {
    var G = st.pages || {};
    return list.map(function (p) {
      var x = G[p.slug]; if (!x) return p;
      var o = Object.assign({}, p, clone(x)); delete o.body; if (o.slug !== p.slug) o.key = p.slug;   /* the page is known to the site by its first address */
      return o;
    }).filter(function (p) { return opt.all || opt.preview || p.published !== false; });
  }
  function mergeFamilies(list, st) {
    var F = st.families || {}, out = [], seen = {};
    list.forEach(function (f) { seen[f.id] = 1; if (F[f.id] && F[f.id]._deleted) return; out.push(F[f.id] ? Object.assign({}, f, clone(F[f.id])) : f); });
    Object.keys(F).forEach(function (id) { if (!seen[id] && F[id] && !F[id]._deleted) { var o = clone(F[id]); o.id = id; out.push(o); } });
    return out;
  }
  /* colour palettes: one record per material; the picture, the texts and the list of colours can be changed in the admin */
  function mergePalettes(j, st) {
    var C = st.palettes || {}, out = Object.assign({}, j);
    Object.keys(C).forEach(function (k) {
      var p = clone(C[k]); if (!p) return;
      if (p.image && !p.image_meta) p.image_meta = { src: p.image, kind: 'palette' };
      out[k] = Object.assign({}, j[k] || {}, p);
    });
    return out;
  }
  function mergeSearch(j, st, opt) {
    var docs = arr(j, 'docs'), P = st.products || {}, D = st.deleted || {}, byId = {};
    Object.keys(P).forEach(function (id) { byId['p:' + id] = id; });
    var out = [], seen = {};
    docs.forEach(function (d) {
      var id = d.id && d.id.indexOf('p:') === 0 ? d.id.slice(2) : null;
      if (id) {
        seen[id] = 1;
        if (D[id]) return;
        var p = P[id];
        if (p) {
          if (p.status === 'draft') return;
          d = Object.assign({}, d);
          if (p.name) d.title = clone(p.name);
          if (p.sku) d.sku = p.sku;
          if (p.variations) {   /* new variations are found by their SKU, those that are not available are not */
            var gone = p.variations.filter(function (v) { return v.enabled === false; }).map(function (v) { return v.sku; });
            d.codes = (d.codes || []).filter(function (c) { return gone.indexOf(c) < 0; });
            p.variations.forEach(function (v) { if (v.sku && v.enabled !== false && d.codes.indexOf(v.sku) < 0) d.codes.push(v.sku); });
          }
          if (p.slug) d.url = 'product.html?p=' + p.slug;
          if (p.price_from_eur != null) d.price = p.price_from_eur;
          if (p.config_label) d.sub = clone(p.config_label);
          if (p.tags) d.tags = (p.tags || []).concat((d.tags || []).filter(function (t) { return (p.tags || []).indexOf(t) < 0; }));
        }
      }
      if (d.type === 'blog') {
        var slug = String(d.id || '').replace(/^b:/, ''), bp = (st.posts || {})[slug];
        if (bp && (bp._deleted || bp.published === false)) return;
        if (bp && bp.title) { d = Object.assign({}, d, { title: clone(bp.title), url: 'blog.html?p=' + (bp.slug || slug) }); }
      }
      out.push(d);
    });
    Object.keys(P).forEach(function (id) {
      var p = P[id];
      if (!p || !p._new || seen[id] || D[id] || p.status === 'draft') return;
      out.push({ id: 'p:' + id, type: 'product', url: 'product.html?p=' + p.slug, title: clone(p.name), sub: clone(p.config_label || { en: '', lv: '' }),
        sku: p.sku, codes: [p.sku].concat((p.variations || []).filter(function (v) { return v.enabled !== false; }).map(function (v) { return v.sku; })).filter(Boolean),
        cat: { en: '', lv: '' }, text: { en: L(p.description).slice(0, 160), lv: L(p.description, 'lv').slice(0, 160) }, tags: p.tags || [],
        img: (p.images || [])[0] || '', price: p.price_from_eur, family: p.family_id });
    });
    Object.keys(st.posts || {}).forEach(function (slug) {
      var bp = st.posts[slug];
      if (!bp || !bp._new || bp._deleted || bp.published === false) return;
      out.push({ id: 'b:' + slug, type: 'blog', url: 'blog.html?p=' + (bp.slug || slug), title: clone(bp.title), text: clone(bp.excerpt || { en: '', lv: '' }), tags: [] });
    });
    return Array.isArray(j) ? out : Object.assign({}, j, { docs: out });
  }

  /* ------------------------------------------------------------ router */
  function getOrig(rel) {
    return ofetch(ROOT + rel, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  /* returns a Promise: merged JSON, null (404), or undefined (not handled: pass through) */
  function load(rel, opt) {
    opt = opt || {};
    var st = opt.state || read() || {};
    rel = String(rel || '').replace(/^\/+/, '').split(/[?#]/)[0];
    var m;
    if (rel === 'data/products.json' || rel === 'data/products.sample.json') return getOrig(rel).then(function (j) { if (!j) return j; var l = mergeProducts(arr(j, 'products'), st, opt, false); return Array.isArray(j) ? l : Object.assign({}, j, { products: l }); });
    if (rel === 'data/catalog.json') return getOrig(rel).then(function (j) { if (!j) return j; var l = mergeProducts(arr(j, 'products'), st, opt, true); return Array.isArray(j) ? l : Object.assign({}, j, { products: l }); });
    if ((m = rel.match(/^data\/p\/([^/]+)\.json$/))) return oneProduct(decodeURIComponent(m[1]), st, opt);
    if (rel === 'data/families.json') return getOrig(rel).then(function (j) { if (!j) return j; var l = mergeFamilies(arr(j, 'families'), st); return Array.isArray(j) ? l : Object.assign({}, j, { families: l }); });
    if (rel === 'data/categories.json') return getOrig(rel).then(function (j) { if (!j) return j; var l = mergeCategories(arr(j, 'categories'), st, opt); return Array.isArray(j) ? l : Object.assign({}, j, { categories: l }); });
    if (rel === 'data/palettes.json') return getOrig(rel).then(function (j) { return j ? mergePalettes(j, st) : j; });
    if (rel === 'data/slides.json') return getOrig(rel).then(function (j) { return j ? mergeSlides(j, st, opt) : j; });
    if (rel === 'data/search-index.json' || rel === 'data/search-full.json') return getOrig(rel).then(function (j) { return j ? mergeSearch(j, st, opt) : j; });
    if (rel === 'content/blog.json') return getOrig(rel).then(function (j) { var l = mergePosts(arr(j, 'posts'), st, opt); return Array.isArray(j) || !j ? l : Object.assign({}, j, { posts: l }); });
    if ((m = rel.match(/^content\/blog\/([^/]+)\.json$/))) {
      var slug = decodeURIComponent(m[1]), bk = keyBySlug(st.posts, slug) || slug, bp = (st.posts || {})[bk];
      if (bp && bp._deleted) return Promise.resolve(null);
      if (bp && bp.published === false && !opt.all && !opt.preview) return Promise.resolve(null);
      if (bp && bp.body) return Promise.resolve({ slug: slug, body: clone(bp.body) });
      return getOrig('content/blog/' + bk + '.json');
    }
    if (rel === 'content/pages.json') return getOrig(rel).then(function (j) { if (!j) return j; var l = mergePages(arr(j, 'pages'), st, opt); return Array.isArray(j) ? l : Object.assign({}, j, { pages: l }); });
    if ((m = rel.match(/^content\/pages\/([^/]+)\.json$/))) {
      var ps = decodeURIComponent(m[1]), pk = keyBySlug(st.pages, ps) || ps, pg = (st.pages || {})[pk];
      if (pg && pg.published === false && !opt.all && !opt.preview) return Promise.resolve(null);
      if (pg && pg.body) return Promise.resolve({ slug: ps, body: clone(pg.body) });
      return getOrig('content/pages/' + pk + '.json');
    }
    return Promise.resolve(undefined);
  }
  var HANDLED = /^(data\/(products|products\.sample|catalog|families|categories|palettes|slides|search-index|search-full)\.json|data\/p\/[^/]+\.json|content\/(blog|pages)\.json|content\/(blog|pages)\/[^/]+\.json)$/;
  function relOf(input) {
    var url = typeof input === 'string' ? input : input instanceof URL ? input.href : input && input.url;
    if (!url) return null;
    var abs = new URL(url, location.href);
    if (abs.origin !== ROOT_URL.origin || abs.pathname.indexOf(ROOT_PATH) !== 0) return null;
    var rel = decodeURIComponent(abs.pathname.slice(ROOT_PATH.length));
    return HANDLED.test(rel) ? rel : null;
  }
  function json(obj) { return new Response(JSON.stringify(obj), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }); }
  /* SEO fields set in the admin (title, description, picture for social networks, hide from search engines) win over the texts
     that the page makes itself: products, categories, blog posts and footer pages */
  var seoObs = null;
  function applySeo(rel, obj) {
    var a = ADDRESS[FILE], slug = a && new URLSearchParams(location.search).get(a[0]), own = function (x) { return x && (x.slug === slug || x.id === slug); };
    if (!a || !obj) return;
    if (FILE === 'product.html') { if (!/^data\/p\//.test(rel) || (slug && obj.slug !== slug && obj._orig_slug !== slug)) return; }
    else if (FILE === 'category.html' && rel === 'data/categories.json') obj = arr(obj, 'categories').filter(own)[0];
    else if (FILE === 'blog.html' && rel === 'content/blog.json' && slug) obj = arr(obj, 'posts').filter(own)[0];
    else if (FILE === 'page.html' && rel === 'content/pages.json') { slug = slug || 'about'; obj = arr(obj, 'pages').filter(own)[0]; }
    else return;
    var seo = obj && obj.seo;
    if (!seo || !(seo.title || seo.description || seo.image || seo.noindex)) return;
    /* SEO fields are per language ({en, lv}); an empty language keeps the page's own title / description */
    var pick = function (f) {
      if (!f) return '';
      if (typeof f === 'string') return document.documentElement.lang === 'lv' ? '' : f;
      return f[document.documentElement.lang === 'lv' ? 'lv' : 'en'] || '';
    };
    var set = function () {
      var t = pick(seo.title), d = pick(seo.description);
      if (t && document.title !== t) document.title = t;
      var md = document.querySelector('meta[name="description"]');
      if (d && md && md.content !== d) md.content = d;
      meta('property', 'og:title', document.title);
      if (md) meta('property', 'og:description', md.content);
      if (seo.image) meta('property', 'og:image', new URL(seo.image, ROOT).href);
      if (seo.noindex) meta('name', 'robots', 'noindex, follow');   /* the demo itself is "noindex, nofollow" */
    };
    var meta = function (by, name, content) {
      var el = document.querySelector('meta[' + by + '="' + name + '"]');
      if (!el) { el = document.createElement('meta'); el.setAttribute(by, name); document.head.appendChild(el); }
      if (el.getAttribute('content') !== content) el.setAttribute('content', content);
    };
    if (seoObs) seoObs.disconnect();
    seoObs = new MutationObserver(set);
    seoObs.observe(document.head, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['content'] });
    set();
  }

  if (ofetch) {
    window.fetch = function (input, init) {
      var rel = null;
      try {
        var method = String((init && init.method) || (input && typeof input === 'object' && input.method) || 'GET').toUpperCase();
        if (method === 'GET') rel = relOf(input);
      } catch (e) { rel = null; }
      if (!rel) return ofetch(input, init);
      var st = read();
      if (empty(st) && !PREVIEW) return ofetch(input, init);
      if (PREVIEW) st = withPreview(st);
      return load(rel, { state: st || {}, preview: PREVIEW }).then(function (obj) {
        if (obj === undefined) return ofetch(input, init);
        if (obj === null) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
        return resolve(obj).then(function (o) { try { applySeo(rel, o); } catch (e) { /* never block the page */ } return json(o); });
      }, function () { return ofetch(input, init); });
    };
  }

  /* ------------------------------------------------------------ home (sync) */
  function syncSrc(ref) {
    if (!ref) return '';
    if (String(ref).indexOf('mf-media:') === 0) {
      try { return localStorage.getItem(HM + ref.slice(9)) || ''; } catch (e) { return ''; }
    }
    return ref;
  }
  function home(DATA) {
    var st = read();
    if (!DATA || empty(st)) return DATA;
    try {
      var S = st.slides || {};
      if (DATA.hero && Array.isArray(DATA.hero.slides)) {
        var list = DATA.hero.slides.map(function (s, i) {
          var p = S[s.id], o = Object.assign({ _i: i + 1 }, s);
          if (!p) return o;
          if (p._deleted) return null;
          if (p.published != null) o.published = p.published;
          if (p.order != null) o._i = p.order;
          if (p.headline) { o.title = clone(p.headline); o.tab = clone(p.tab || p.headline); }
          if (p.text) o.text = clone(p.text);
          if (p.cta) o.cta = L(p.cta.label) ? { label: clone(p.cta.label), href: p.cta.href || (o.cta && o.cta.href) || '#' } : null;
          if (p.link) o.link = (p.link.href && L(p.link.label)) ? { label: clone(p.link.label), href: p.link.href } : null;
          if (p.image) {
            var src = syncSrc(p.image);
            if (src) { o.photo_src = src; delete o.photo; delete o.photo_base; if (p.alt) o.photo_alt = clone(p.alt); }
          }
          return o;
        }).filter(Boolean);
        Object.keys(S).forEach(function (id) {
          var p = S[id];
          if (!p || !p._new || p._deleted) return;
          if (DATA.hero.slides.some(function (s) { return s.id === id; })) return;
          list.push({ _i: p.order != null ? p.order : 99, id: id, published: p.published !== false, kind: 'photo', code: '', tab: clone(p.tab || p.headline), title: clone(p.headline), text: clone(p.text || { en: '', lv: '' }),
            cta: p.cta && L(p.cta.label) ? { label: clone(p.cta.label), href: p.cta.href || '#' } : null,
            link: p.link && L(p.link.label) ? { label: clone(p.link.label), href: p.link.href || '#' } : null,
            photo_src: syncSrc(p.image), photo_alt: clone(p.alt || p.headline) });
        });
        list.sort(function (a, b) { return a._i - b._i; });
        list.forEach(function (s) { delete s._i; });
        DATA.hero.slides = list;
      }
      if (Array.isArray(st.gallery)) {
        DATA.gallery = st.gallery.map(function (g) {
          var o = clone(g);
          if (o.src) { o.src = syncSrc(o.src); if (!o.src) return null; }
          return o;
        }).filter(Boolean);
      }
      if (st.blogEnabled != null && DATA.blog) DATA.blog.enabled = !!st.blogEnabled;
      /* hero captions follow product price / name edits */
      var P = st.products || {};
      (DATA.hero && DATA.hero.slides || []).forEach(function (s) {
        var cap = s.caption; if (!cap || !cap.href) return;
        var mm = String(cap.href).match(/[?&]p=([^&]+)/); if (!mm) return;
        var id = findPatchBySlug(st, decodeURIComponent(mm[1]));
        var p = id && P[id];
        if (p && p.price_from_eur != null) cap.price_from_eur = p.price_from_eur;
        if (p && p.name) cap.name = clone(p.name);
        if (p && p.slug && p.slug !== decodeURIComponent(mm[1])) cap.href = String(cap.href).replace(mm[0], mm[0].charAt(0) + 'p=' + encodeURIComponent(p.slug));
      });
      var C = st.categories || {};
      if (Array.isArray(DATA.highlighted)) DATA.highlighted = DATA.highlighted.filter(function (h) { var c = C[h.slug]; return !(c && (c.published === false || c.highlighted === false || c._deleted)); })
        .map(function (h) { var c = C[h.slug]; return c && c.name ? Object.assign({}, h, { name: clone(c.name) }) : h; });
    } catch (e) { if (window.console) console.warn('MFDemo.home', e); }
    return DATA;
  }

  /* ------------------------------------------------------------ public API (used by /admin/) */
  window.MFDemo = {
    KEY: KEY, HM: HM, ROOT: ROOT, preview: PREVIEW,
    read: read, empty: empty,
    write: function (st) { localStorage.setItem(KEY, JSON.stringify(st)); },
    load: function (rel, opt) { return load(rel, opt || { all: true }); },
    original: function (rel) { return getOrig(String(rel).replace(/^\/+/, '')); },
    resolve: resolve, mediaURL: mediaURL, putBlob: putBlob, getBlob: getBlob, delBlob: delBlob,
    home: home, applyProduct: applyProduct,
    /* 3D files: an account the admin has switched off cannot download; everyone else who signs in on the demo site can */
    access3d: function (email) {
      var st = read(), e = String(email || '').trim().toLowerCase();
      var a = e && st && (st.accounts || []).filter(function (x) { return String(x.email || '').toLowerCase() === e; })[0];
      return a ? a.access !== false : (this.noAccess || []).indexOf(e) < 0;
    },
    /* sample accounts of the admin that start without 3D access (admin/js/samples.js) */
    noAccess: ['designer.b@example.com', 'contractor.d@example.com', 'architect.e@example.com'],
    reset: function () {
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k === KEY || k.indexOf(HM) === 0 || RESET.indexOf(k) >= 0) keys.push(k); }
      keys.forEach(function (k) { localStorage.removeItem(k); });
      return new Promise(function (res) {
        var done = function () { dbp = null; res(); };
        if (!window.indexedDB) return done();
        (dbp || Promise.resolve(null)).then(function (d) { if (d) d.close(); }).catch(function () {}).then(function () {
          var r = indexedDB.deleteDatabase('mfdemo');
          r.onsuccess = r.onerror = r.onblocked = done;
        });
      });
    }
  };
})();
