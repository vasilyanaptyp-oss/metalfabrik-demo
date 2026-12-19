/* Metalfabrik demo · pages.js (owner: builder-integration-qa)
 * Renders requirements.html, page.html (?p=<slug>, footer pages + landing) and blog.html (list / ?p=<slug>).
 * Content: site/content/pages.json, blog.json, requirements.json (+ qa-results.json written by the QA run).
 */
import { getJSON, getProducts, tr, lang, onLang, siteUrl, price } from './i18n.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (name, cls = 'icon icon--sm') => `<svg class="${cls}" aria-hidden="true"><use href="${siteUrl('assets/img/site/icons.svg')}#${name}"/></svg>`;
const params = new URLSearchParams(location.search);
const crumbs = () => (window.MF && window.MF.crumbs) || null;
const L = (en, lv) => (lang() === 'lv' ? lv : en);
const fmtDate = (iso) => {
  try { return new Date(iso + 'T12:00:00').toLocaleDateString(lang() === 'lv' ? 'lv-LV' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); }
  catch (e) { return iso; }
};
const imgUrl = (p) => (p ? siteUrl(p.replace(/^\/+/, '')) : '');
const firstImg = (p) => {
  const im = (p.images || [])[0];
  if (!im) return '';
  return typeof im === 'string' ? im : (im.src || im.url || im.webp || im['960'] || Object.values(im).find((v) => typeof v === 'string') || '');
};
const hoverImg = (p) => {
  const im = (p.images || [])[1];
  if (!im) return '';
  return typeof im === 'string' ? im : (im.src || im.url || im.webp || Object.values(im).find((v) => typeof v === 'string') || '');
};

/* ------------------------------------------------------------------ data helpers */
let DATA = null;
async function loadCatalog() {
  if (DATA) return DATA;
  const [cat, categories, families] = await Promise.all([getJSON('catalog'), getJSON('categories'), getJSON('families')]);
  const products = Array.isArray(cat) ? cat : (cat && cat.products) || await getProducts();
  DATA = { products: products || [], categories: categories || [], families: families || [] };
  return DATA;
}
const catOf = (d, id) => d.categories.find((c) => c.id === id || c.slug === id);
const productUrl = (d, p, from) => {
  const f = from || (catOf(d, (p.categories || [])[0]) || {}).slug || (p.categories || [])[0] || '';
  return siteUrl('product.html?p=' + encodeURIComponent(p.slug) + (f ? '&from=' + encodeURIComponent(f) : ''));
};
function productCard(d, p, from) {
  const main = firstImg(p), hov = hoverImg(p);
  const label = tr(p.config_label);
  return `<a class="p-card" href="${productUrl(d, p, from)}">
    <div class="stage p-card__media">${main ? `<img class="stage__img p-card__main" src="${imgUrl(main)}" alt="${esc(tr(p.name))}" loading="lazy" decoding="async">` : ''}${hov ? `<img class="stage__img p-card__hover" src="${imgUrl(hov)}" alt="" loading="lazy" decoding="async">` : ''}</div>
    <div class="p-card__body"><span class="code p-card__code">${esc(p.sku)}</span><span class="p-card__name">${esc(tr(p.name))}</span>${label ? `<span class="p-card__meta">${esc(label)}</span>` : ''}${p.price_from_eur ? `<span class="price">${L('from', 'no')} <b>${esc(price ? price(p.price_from_eur, true) : '€' + p.price_from_eur)}</b></span>` : ''}</div></a>`;
}

/* ------------------------------------------------------------------ requirements */
const STATUS = {
  demo: { label: 'Working in demo', cls: 'demo' },
  sim: { label: 'Shown in admin demo', cls: 'sim' },
  wp: { label: 'In production (WordPress)', cls: 'wp' },
};

function pickers(d) {
  const P = d.products;
  const dflt = (list) => list.find((p) => p.is_default_config) || list[0];
  const fam = (id) => d.families.find((f) => f.id === id);
  const byId = (id) => P.find((p) => p.id === id);
  const bySku = (sku) => {
    const exact = P.filter((p) => p.sku === sku);
    if (exact.length) return dflt(exact);
    const pre = P.filter((p) => String(p.sku).startsWith(sku));
    return pre.length ? dflt(pre) : null;
  };
  const attrs = (p) => p.attributes || [];
  const nameLen = (p) => (p.name && p.name.en ? p.name.en.length : 0);
  const has = (p, m) => (p.materials || []).includes(m);
  const score = (p) => (p.is_default_config ? 2 : 0) + (String(p.sku).startsWith('11221') ? 1 : 0);
  const best = (list) => list.sort((a, b) => score(b) - score(a))[0] || null;
  return {
    family11221: () => { const f = fam('bench-11221'); return (f && byId(f.default_product_id)) || bySku('11221'); },
    twocats: () => bySku('11210.SOLAR') || P.find((p) => (p.categories || []).length > 1),
    bikerack: () => best(P.filter((p) => (p.categories || []).includes('bike-racks'))),
    multi: () => best(P.filter((p) => attrs(p).some((a) => a.select === 'multi'))),
    swatch: () => best(P.filter((p) => attrs(p).some((a) => a.display === 'swatch' && a.values.some((v) => v.image)))) || best(P.filter((p) => attrs(p).some((a) => a.display === 'swatch'))),
    text: () => best(P.filter((p) => attrs(p).some((a) => a.display === 'text' && a.values.length >= 2))),
    maxvalues: () => P.slice().sort((a, b) => Math.max(0, ...attrs(b).map((x) => x.values.length)) - Math.max(0, ...attrs(a).map((x) => x.values.length)))[0],
    steelonly: () => best(P.filter((p) => has(p, 'steel') && !has(p, 'pine') && !has(p, 'tropical') && !has(p, 'corten'))),
    pine: () => best(P.filter((p) => has(p, 'pine') && has(p, 'steel'))),
    tropical: () => best(P.filter((p) => has(p, 'tropical') && !has(p, 'pine'))) || best(P.filter((p) => has(p, 'tropical'))),
    longname: () => P.slice().sort((a, b) => nameLen(b) - nameLen(a))[0],
    '3d': () => best(P.filter((p) => p.downloads && (p.downloads.files_3d || []).length)),
    projects: () => P.slice().sort((a, b) => (b.project_images || []).length - (a.project_images || []).length)[0],
    bySku,
  };
}

function resolveHref(d, pk, href) {
  const m = href.match(/^\{(product|category|search):([^}]*)\}(.*)$/);
  if (!m) return { href: siteUrl(href) };
  const [, kind, arg, rest] = m;
  if (kind === 'search') return { href: siteUrl('search.html?q=' + encodeURIComponent(arg)) };
  if (kind === 'category') {
    const c = catOf(d, arg) || d.categories.find((x) => x.slug.includes(arg));
    return { href: siteUrl('category.html?c=' + encodeURIComponent(c ? c.slug : arg) + rest) };
  }
  const [key, fromPart] = arg.split('|');
  const from = fromPart ? fromPart.replace(/^from:/, '') : '';
  const p = key.startsWith('@') ? (pk[key.slice(1)] ? pk[key.slice(1)]() : null) : pk.bySku(key);
  if (!p) return { href: siteUrl('categories.html'), pending: true };
  return { href: productUrl(d, p, from) + rest, ref: p.sku };
}

async function renderRequirements() {
  const list = $('[data-req-list]');
  if (!list) return;
  const [req, qa] = await Promise.all([getJSON('content/requirements'), getJSON('content/qa-results')]);
  if (!req) { list.innerHTML = '<p class="t-muted">The checklist could not be loaded.</p>'; return; }
  const checks = (qa && qa.pages_checked && qa.checks) || {};
  const counts = { all: 0, demo: 0, sim: 0, wp: 0 };
  const toc = [];
  const secHtml = req.sections.map((s) => {
    const sid = 's-' + s.num.replace(/\./g, '-');
    toc.push(`<li><a href="#${sid}"><span class="code">${esc(s.num === '0' ? '—' : s.num)}</span>${esc(s.title)}</a></li>`);
    const itemHtml = s.items.map((it) => {
      counts.all++; counts[it.status]++;
      const st = STATUS[it.status];
      const links = it.links.map((l) => {
        const r = { href: siteUrl(l.href), ref: l.ref };
        const ext = /\.csv$|\.xlsx$/.test(l.href);
        return `<li><a class="link-arrow req-link${ext ? ' req-link--dl' : ''}" href="${esc(r.href)}"${ext ? ' download' : ''}>${esc(l.label)}${r.ref ? ` <span class="req-link__ref">${esc(r.ref)}</span>` : ''}</a></li>`;
      }).join('');
      const ck = it.checks.filter((c) => c in checks);
      const ok = ck.length && ck.every((c) => checks[c] === true);
      const fail = ck.some((c) => checks[c] === false);
      const auto = ck.length ? `<span class="req-auto ${ok ? 'is-ok' : fail ? 'is-fail' : ''}">${ok ? 'Passed the scripted browser check' : fail ? 'Scripted check: needs attention' : ''}</span>` : '';
      const hay = (it.id + ' ' + it.text + ' ' + it.how + ' ' + s.title).toLowerCase();
      return `<li class="req-item" id="r-${esc(it.id)}" data-status="${it.status}" data-hay="${esc(hay)}">
        <a class="req-item__id code" href="#r-${esc(it.id)}" aria-label="Requirement ${esc(it.id)}">${esc(it.id)}</a>
        <div class="req-item__main">
          <h3 class="req-item__text">${esc(it.text)}</h3>
          <p class="req-item__how">${esc(it.how)}</p>
          ${links ? `<ul class="req-item__links">${links}</ul>` : ''}
          ${auto}
        </div>
        <span class="req-badge req-badge--${st.cls}"><span class="req-dot req-dot--${st.cls}" aria-hidden="true"></span>${st.label}</span>
      </li>`;
    });
    return { sid, items: itemHtml, shell: `<section class="req-sec" id="${sid}" aria-labelledby="${sid}-t">
      <header class="req-sec__head"><span class="code req-sec__num" aria-hidden="true">${esc(s.num === '0' ? '00' : s.num)}</span>
        <div class="req-sec__text"><h2 id="${sid}-t">${esc(s.title)}</h2>${s.intro ? `<p class="t-muted">${esc(s.intro)}</p>` : ''}</div></header>
      <ol class="req-items"></ol></section>` };
  });
  // render in small tasks of ~8 items (keeps every task short: Lighthouse TBT)
  list.innerHTML = '';
  const tick = () => new Promise((r) => setTimeout(r, 0));
  for (const sec of secHtml) {   // one task per section
    list.insertAdjacentHTML('beforeend', sec.shell.replace('<ol class="req-items"></ol>', `<ol class="req-items">${sec.items.join('')}</ol>`));
    await tick();
  }
  const tocEl = $('[data-req-toc]');
  if (tocEl) tocEl.innerHTML = toc.join('');
  Object.entries(counts).forEach(([k, v]) => { const el = $(`[data-count="${k}"]`); if (el) el.textContent = v; });

  // filter + find
  const chips = $$('[data-filter]');
  const find = $('[data-req-find]');
  const countEl = $('[data-req-count]');
  let filter = 'all';
  const apply = () => {
    const q = (find && find.value.trim().toLowerCase()) || '';
    let shown = 0;
    $$('.req-item', list).forEach((li) => {
      const vis = (filter === 'all' || li.dataset.status === filter) && (!q || li.dataset.hay.includes(q));
      li.hidden = !vis; if (vis) shown++;
    });
    $$('.req-sec', list).forEach((s) => { s.hidden = !$$('.req-item', s).some((li) => !li.hidden); });
    if (countEl) countEl.textContent = shown === counts.all ? `${counts.all} requirements` : `Showing ${shown} of ${counts.all}`;
  };
  chips.forEach((c) => c.addEventListener('click', () => {
    filter = c.dataset.filter;
    chips.forEach((x) => x.setAttribute('aria-pressed', String(x === c)));
    apply();
  }));
  if (find) find.addEventListener('input', apply);
  if (countEl) countEl.textContent = `${counts.all} requirements`;
  renderQA(qa);
  const fh = $('[data-findings]');
  if (fh && req.findings) {
    fh.innerHTML = req.findings.map((f, i) => `<li class="req-finding"><span class="code req-finding__n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
      <div><h3>${esc(f.title)}</h3><p>${esc(f.detail)}</p><p class="req-finding__act">${esc(f.action)}</p>
      ${f.links.length ? `<p class="req-finding__links">${f.links.map((l) => `<a class="link-arrow req-link" href="${esc(siteUrl(l.href))}">${esc(l.label)}</a>`).join('')}</p>` : ''}</div></li>`).join('');
  }
  if (location.hash && location.hash.length > 1) {
    const t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (t) requestAnimationFrame(() => t.scrollIntoView({ block: 'start' }));
  }
}

function renderQA(qa) {
  const host = $('[data-qa-summary]');
  if (!host || !qa || !qa.pages_checked || !(qa.journey && qa.journey.steps && qa.journey.steps.length)) return;
  host.closest('section').hidden = false;
  const lh = qa.lighthouse || {};
  const steps = (qa.journey && qa.journey.steps) || [];
  const okSteps = steps.filter((s) => s.ok).length;
  host.innerHTML = `
    <dl class="facts">
      <div class="facts__item"><dt class="facts__label">Journey steps passed</dt><dd class="facts__value t-num">${okSteps}/${steps.length}</dd></div>
      <div class="facts__item"><dt class="facts__label">Pages × widths checked</dt><dd class="facts__value t-num">${esc(qa.pages_checked ?? '–')}</dd></div>
      <div class="facts__item"><dt class="facts__label">Console errors</dt><dd class="facts__value t-num">${esc(qa.console_errors ?? '–')}</dd></div>
      <div class="facts__item"><dt class="facts__label">Horizontal scroll found</dt><dd class="facts__value t-num">${esc(qa.overflow_pages ?? '–')}</dd></div>
      ${lh.performance != null ? `<div class="facts__item"><dt class="facts__label">Lighthouse mobile, lowest of ${(lh.pages || []).length || ''} pages: performance / accessibility</dt><dd class="facts__value t-num">${esc(lh.performance)} / ${esc(lh.accessibility)}</dd></div>` : ''}
    </dl>
    <ol class="req-steps">${steps.map((s) => `<li class="${s.ok ? 'is-ok' : 'is-fail'}">${s.ok ? icon('check') : icon('x')}<span>${esc(s.name)}</span></li>`).join('')}</ol>
    <p class="t-small t-muted">Last run: ${esc(qa.run_at || '')}. Widths: ${esc((qa.viewports || []).join(', '))} px. Browser: ${esc(qa.browser || 'Chromium')}.</p>`;
}

/* ------------------------------------------------------------------ footer pages + landing */
async function renderPage() {
  const host = $('[data-page-body]');
  if (!host) return;
  const slug = params.get('p') || 'about';
  const early = window.__mf || {};   // started in <head> of page.html, in parallel with CSS/JS
  const [pagesIdx, bodyFile] = await Promise.all([early.idx || getJSON('content/pages'), early.body || getJSON('content/pages/' + slug.replace(/[^a-z0-9-]/gi, '') + '.json')]);
  const pages = pagesIdx || [];
  const pgIdx = pages.find((x) => x.slug === slug);
  const pg = pgIdx && bodyFile ? { ...pgIdx, body: bodyFile.body } : null;
  if (!pg) {
    document.title = 'Page not found · Metalfabrik';
    host.innerHTML = `<div class="empty"><h1 class="empty__title">${L('This page does not exist', 'Šāda lapa nav atrasta')}</h1><a class="btn" href="${siteUrl('index.html')}">${L('Go to the home page', 'Uz sākumlapu')}</a></div>`;
    return;
  }
  const title = tr(pg.title) || pg.title.en;
  const titleCase = (t) => (t.length > 4 && t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t);
  const shownTitle = titleCase(title);
  document.title = `${shownTitle} · Metalfabrik`;
  const useLv = lang() === 'lv' && pg.body.lv;
  const body = useLv ? pg.body.lv : pg.body.en;
  const fallbackNote = lang() === 'lv' && !pg.body.lv
    ? `<p class="pg-note">${icon('globe-simple')}<span>Šī lapa pašlaik ir pieejama tikai angļu valodā.</span></p>` : '';
  const c = crumbs();
  if (c) c.forPage({ en: titleCase(pg.title.en), lv: titleCase(pg.title.lv || pg.title.en) }, null);

  if (pg.type === 'landing') return renderLanding(host, pg, shownTitle, body, fallbackNote);

  const nav = pages.filter((x) => x.type === 'footer').map((x) => {
    const t = titleCase(tr(x.title) || x.title.en);
    return `<li><a href="${siteUrl('page.html?p=' + x.slug)}"${x.slug === slug ? ' aria-current="page"' : ''}>${esc(t)}</a></li>`;
  }).join('');
  host.innerHTML = `
    <div class="pg-layout">
      <aside class="pg-aside"><nav aria-label="${L('Information', 'Informācija')}"><p class="t-caps t-muted">${L('Information', 'Informācija')}</p><ul class="pg-nav">${nav}</ul></nav></aside>
      <article class="pg-article">
        <h1 class="pg-title">${esc(shownTitle)}</h1>
        ${fallbackNote}
        <div class="prose pg-prose">${body}</div>
        <p class="pg-source t-small t-muted">${L('Content from', 'Saturs no')} <a class="link" href="${esc(useLv ? pg.source.lv : pg.source.en)}" target="_blank" rel="noopener">${esc((useLv ? pg.source.lv : pg.source.en).replace(/^https?:\/\//, ''))}</a></p>
      </article>
    </div>`;
  fixLinks(host);
}

const LP_FIGURE = () => `<figure class="lp-hero__media">
        <picture><source type="image/avif" srcset="${siteUrl('assets/img/site/ph-solar-6-800.avif')} 800w, ${siteUrl('assets/img/site/ph-solar-6-1600.avif')} 1600w" sizes="(min-width: 900px) 50vw, 100vw">
        <img src="${siteUrl('assets/img/site/ph-solar-6-1600.webp')}" srcset="${siteUrl('assets/img/site/ph-solar-6-800.webp')} 800w, ${siteUrl('assets/img/site/ph-solar-6-1600.webp')} 1600w" sizes="(min-width: 900px) 50vw, 100vw" alt="Bench 11210.SOLAR with a wireless charging pad" width="1600" height="1067" fetchpriority="high"></picture>
      </figure>`;
async function renderLanding(host, pg, title, body, note) {
  const early = document.getElementById('lp-early');   // inserted during HTML parse by page.html (LCP)
  // split prose at the first h2: intro lead + rest
  const i = body.indexOf('<h2');
  const lead = i > 0 ? body.slice(0, i) : '';
  const rest = i > 0 ? body.slice(i) : body;
  host.innerHTML = `
    <section class="lp-hero">
      <div class="lp-hero__text">
        <p class="t-caps t-muted">${L('Off-grid street furniture', 'Autonomas ielu mēbeles')}</p>
        <h1 class="lp-hero__title">${esc(title)}</h1>
        ${note}
        <div class="lp-hero__lead">${lead}</div>
        <div class="row"><a class="btn btn--accent" href="${siteUrl('category.html?c=solar-furniture')}">${L('See the solar range', 'Skatīt solāro klāstu')}${icon('arrow-right', 'icon icon--move')}</a>
        <a class="btn btn--ghost" href="${siteUrl('product.html?p=bench-11210-solar&from=solar-furniture')}">Bench <span class="code">11210.SOLAR</span></a></div>
      </div>
      <span data-lp-media></span>
    </section>
    <section class="lp-body">
      <div class="prose pg-prose">${rest}</div>
    </section>
    <section class="lp-products" aria-labelledby="lp-p" data-lp-products hidden></section>
    <p class="pg-source t-small t-muted">${L('Content from', 'Saturs no')} <a class="link" href="${esc(pg.source.en)}" target="_blank" rel="noopener">${esc(pg.source.en.replace(/^https?:\/\//, ''))}</a></p>`;
  const slot = $('[data-lp-media]', host);
  if (slot && early) slot.replaceWith(early);
  else if (slot) slot.outerHTML = LP_FIGURE();
  fixLinks(host);
  const d = await loadCatalog();
  const solar = d.products.filter((p) => (p.categories || []).includes('solar-furniture'));
  const fams = new Set();
  const cards = solar.filter((p) => { const k = p.family_id || p.id; if (fams.has(k) && !p.is_default_config) return false; fams.add(k); return true; }).slice(0, 8);
  const cat = catOf(d, 'solar-furniture');
  const sec = $('[data-lp-products]', host);
  if (sec && cards.length) {
    sec.innerHTML = `<div class="section-head"><div class="section-head__text"><h2 id="lp-p">${L('Solar furniture range', 'Solāro mēbeļu klāsts')}</h2></div>
      <div class="section-head__tools"><a class="link-arrow" href="${siteUrl('category.html?c=solar-furniture')}">${esc(cat ? tr(cat.name) : 'Solar furniture')}${icon('arrow-right')}</a></div></div>
      <div class="p-grid lp-grid">${cards.map((p) => productCard(d, p, 'solar-furniture')).join('')}</div>`;
    sec.hidden = false;
  }
}

/* internal links from their WordPress content → demo URLs; external → new tab (spec 4.2.6) */
function fixLinks(root) {
  $$('a[href]', root).forEach((a) => {
    const h = a.getAttribute('href');
    let m;
    if ((m = h.match(/^https?:\/\/metalfabrik\.eu\/(?:lv\/)?(?:product-)?category\/([^/]+)\/?$/))) { a.href = siteUrl('category.html?c=' + m[1]); return; }
    if ((m = h.match(/^https?:\/\/metalfabrik\.eu\/(?:lv\/)?(?:blog\/)?([a-z0-9-]+)\/?$/))) {
      const slug = m[1];
      if (['about', 'contacts', 'materials-finish', 'warranty', 'maintenance', 'delivery', 'payment', 'returns', 'faq', 'affiliate-partnerships', 'privacy-policy', 'terms-conditions', 'solar-furniture'].includes(slug)) { a.href = siteUrl('page.html?p=' + slug); a.removeAttribute('target'); return; }
    }
    if (/^https?:/.test(h) && !h.startsWith(location.origin)) { a.target = '_blank'; a.rel = 'noopener'; }
  });
  // first image of an article is likely the LCP element: load it eagerly
  const first = root.querySelector('.post-prose img, .pg-prose img');
  if (first && first.getBoundingClientRect().top < innerHeight) { first.loading = 'eager'; first.setAttribute('fetchpriority', 'high'); }
  // family links (/category/<cat>/<family>/) go to the family's default product page
  const famRe = /^https?:\/\/metalfabrik\.eu\/(?:lv\/)?(?:product-)?category\/[^/]+\/[^/]+\/?$/;
  const famLinks = $$('a[href]', root).filter((a) => famRe.test(a.getAttribute('href')));
  if (famLinks.length) getJSON('families').then((fams) => famLinks.forEach((a) => {
    const h = a.getAttribute('href').replace('/lv/', '/').replace(/\/?$/, '/');
    const f = (fams || []).find((x) => (x.source || '').replace(/\/?$/, '/') === h);
    if (f && f.default_product_id) { a.href = siteUrl('product.html?p=' + encodeURIComponent(f.default_product_id) + (f.category ? '&from=' + encodeURIComponent(f.category) : '')); a.target = ''; }
  }));
  // product links pointing at old slugs: map by SKU in the link text when possible (catalog only loaded if needed)
  if (!root.querySelector('a[data-wp-href]')) return;
  loadCatalog().then((d) => {
    $$('a[data-wp-href]', root).forEach((a) => {
      const sku = (a.textContent.match(/\d{5}(?:\.[A-Z0-9.]+)?/) || [])[0];
      const p = sku && pickers(d).bySku(sku);
      if (p) a.href = productUrl(d, p);
      else a.href = a.getAttribute('data-wp-href'), a.target = '_blank', a.rel = 'noopener';
    });
  });
}

/* ------------------------------------------------------------------ blog */
async function renderBlog() {
  const host = $('[data-blog]');
  if (!host) return;
  const early = window.__mf || {};
  const posts = ((await (early.idx || getJSON('content/blog'))) || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  const slug = params.get('p');
  const c = crumbs();
  const title = (p) => { const t = tr(p.title) || p.title.en; return t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t; };
  const cover = (p, sizes, eager) => p.image
    ? `<img src="${imgUrl(p.image)}"${p.image_sm ? ` srcset="${imgUrl(p.image_sm)} 800w, ${imgUrl(p.image)} 1600w"` : ''} alt="" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" sizes="${sizes}">`
    : `<span class="blog-cover__mark code" aria-hidden="true">${esc((p.title.en.match(/\b\d{5}\b/) || [''])[0] || p.title.en.split(/\s+/)[0].slice(0, 9))}</span>`;
  const cat = (p) => (tr(p.categories) || [])[0] || (p.categories.en || [])[0] || '';

  if (!slug) {
    document.title = 'Blog · Metalfabrik';
    if (c) c.forPage({ en: 'Blog', lv: 'Blogs' }, null);
    if (!posts.length) {
      host.innerHTML = `<div class="empty"><h1 class="empty__title">Blog</h1><p class="t-lead">${L('No posts yet.', 'Pagaidām nav ierakstu.')}</p></div>`;
      return;
    }
    const [lead, ...rest] = posts;
    host.innerHTML = `
      <header class="blog-head"><h1 class="blog-head__title">${L('Blog', 'Blogs')}</h1>
        <p class="t-lead">${L('Materials, finishes and ideas for public space, from the people who make the furniture.', 'Materiāli, apdare un idejas publiskajai telpai no tiem, kas mēbeles ražo.')}</p></header>
      <a class="blog-lead" href="${siteUrl('blog.html?p=' + lead.slug)}">
        <div class="blog-cover blog-cover--lead">${cover(lead, '(min-width: 900px) 60vw, 100vw', true)}</div>
        <div class="blog-lead__text"><p class="blog-meta"><span>${esc(cat(lead))}</span><time datetime="${lead.date}">${esc(fmtDate(lead.date))}</time></p>
          <h2 class="blog-lead__title">${esc(title(lead))}</h2><p class="t-muted">${esc(tr(lead.excerpt) || lead.excerpt.en)}</p>
          <span class="link-arrow">${L('Read the article', 'Lasīt rakstu')}${icon('arrow-right')}</span></div></a>
      <ul class="blog-grid" role="list">${rest.map((p) => `<li><a class="blog-card" href="${siteUrl('blog.html?p=' + p.slug)}">
        <div class="blog-cover">${cover(p, '(min-width: 900px) 33vw, 100vw')}</div>
        <p class="blog-meta"><span>${esc(cat(p))}</span><time datetime="${p.date}">${esc(fmtDate(p.date))}</time></p>
        <h2 class="blog-card__title">${esc(title(p))}</h2>${lang() === 'lv' && !p.has_lv ? '<p class="t-small t-muted">Raksts angļu valodā</p>' : ''}</a></li>`).join('')}</ul>`;
    return;
  }
  const pIdx = posts.find((x) => x.slug === slug);
  const bodyFile = pIdx ? await (early.body || getJSON('content/blog/' + slug.replace(/[^a-z0-9-]/gi, '') + '.json')) : null;
  const p = pIdx && bodyFile ? { ...pIdx, body: bodyFile.body } : null;
  if (!p) {
    host.innerHTML = `<div class="empty"><h1 class="empty__title">${L('Article not found', 'Raksts nav atrasts')}</h1><a class="btn" href="${siteUrl('blog.html')}">${L('All articles', 'Visi raksti')}</a></div>`;
    return;
  }
  const t = title(p);
  document.title = `${t} · Metalfabrik`;
  if (c) c.forPage({ en: title({ title: { en: p.title.en } }), lv: title({ title: { en: p.title.lv || p.title.en } }) }, { label: { en: 'Blog', lv: 'Blogs' }, href: siteUrl('blog.html') });
  const useLv = lang() === 'lv' && p.body.lv;
  const more = posts.filter((x) => x.slug !== slug).slice(0, 3);
  host.innerHTML = `
    <article class="post">
      <header class="post-head">
        <p class="blog-meta"><span>${esc(cat(p))}</span><time datetime="${p.date}">${esc(fmtDate(p.date))}</time></p>
        <h1 class="post-title">${esc(t)}</h1>
        ${lang() === 'lv' && !p.body.lv ? `<p class="pg-note">${icon('globe-simple')}<span>Šis raksts pašlaik ir pieejams tikai angļu valodā.</span></p>` : ''}
      </header>
      ${p.image ? `<figure class="post-cover"><img src="${imgUrl(p.image)}"${p.image_sm ? ` srcset="${imgUrl(p.image_sm)} 800w, ${imgUrl(p.image)} 1600w" sizes="(min-width: 1200px) 72rem, 100vw"` : ''} alt="" fetchpriority="high" decoding="async"></figure>` : ''}
      <div class="prose post-prose">${useLv ? p.body.lv : p.body.en}</div>
      ${p.tags && p.tags.length ? `<p class="post-tags">${p.tags.map((x) => `<a class="chip chip--sm" href="${siteUrl('search.html?q=' + encodeURIComponent(x))}">#${esc(x)}</a>`).join('')}</p>` : ''}
      <p class="pg-source t-small t-muted">${L('Originally published on', 'Publicēts')} <a class="link" href="${esc(useLv ? p.source.lv : p.source.en)}" target="_blank" rel="noopener">metalfabrik.eu</a></p>
    </article>
    ${more.length ? `<section class="post-more" aria-labelledby="more-t"><div class="section-head"><div class="section-head__text"><h2 id="more-t">${L('More from the blog', 'Vēl blogā')}</h2></div>
      <div class="section-head__tools"><a class="link-arrow" href="${siteUrl('blog.html')}">${L('All articles', 'Visi raksti')}${icon('arrow-right')}</a></div></div>
      <ul class="blog-grid" role="list">${more.map((x) => `<li><a class="blog-card" href="${siteUrl('blog.html?p=' + x.slug)}"><div class="blog-cover">${cover(x, '(min-width: 900px) 33vw, 100vw')}</div>
        <p class="blog-meta"><span>${esc(cat(x))}</span><time datetime="${x.date}">${esc(fmtDate(x.date))}</time></p><h3 class="blog-card__title">${esc(title(x))}</h3></a></li>`).join('')}</ul></section>` : ''}`;
  fixLinks(host);
}

/* ------------------------------------------------------------------ boot */
const page = document.body.getAttribute('data-page');
const run = () => {
  if (page === 'requirements') return renderRequirements();
  if (page === 'page') return renderPage();
  if (page === 'blog') return renderBlog();
};
run();
if (page === 'page' || page === 'blog') onLang(() => run());
