/* Metalfabrik demo · pages.js (owner: builder-integration-qa)
 * Renders requirements.html, page.html (?p=<slug>, footer pages + landing) and blog.html (list / ?p=<slug>).
 * Content: site/content/pages.json, blog.json, requirements.json (+ qa-results.json written by the QA run).
 */
import { getJSON, getProducts, tr, lang, onLang, siteUrl, price, socialMeta } from './i18n.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (name, cls = 'icon icon--sm') => `<svg class="${cls}" aria-hidden="true"><use href="${siteUrl('assets/img/site/icons.svg')}#${name}"/></svg>`;
const params = new URLSearchParams(location.search);
const crumbs = () => (window.MF && window.MF.crumbs) || null;
const L = (en, lv) => (lang() === 'lv' ? lv : en);
const M_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const M_LV = ['janvāris', 'februāris', 'marts', 'aprīlis', 'maijs', 'jūnijs', 'jūlijs', 'augusts', 'septembris', 'oktobris', 'novembris', 'decembris'];
const fmtDate = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return iso;
  const y = Number(m[1]), mo = Number(m[2]) - 1, d = Number(m[3]);
  if (mo < 0 || mo > 11 || d < 1 || d > 31) return iso;
  return lang() === 'lv' ? `${y}. gada ${d}. ${M_LV[mo]}` : `${d} ${M_EN[mo]} ${y}`;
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
const fmtSku = (s) => esc(s).replace(/\./g, '.<wbr>');
function trimMeta(s, n = 155) {
  const t = String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (t.length <= n) return t;
  return t.slice(0, n).replace(/\s+\S*$/, '') + '…';
}
function setMetaDesc(text) {
  const val = trimMeta(text);
  if (!val) return;
  let md = document.querySelector('meta[name="description"]');
  if (md) md.setAttribute('content', val);
  const ogD = document.querySelector('meta[property="og:description"]');
  if (ogD) ogD.setAttribute('content', val);
  const ogT = document.querySelector('meta[property="og:title"]');
  if (ogT) ogT.setAttribute('content', document.title);
}
function setNoindex() {
  let rb = document.querySelector('meta[name="robots"]');
  if (!rb) { rb = document.createElement('meta'); rb.name = 'robots'; document.head.appendChild(rb); }
  rb.content = 'noindex, follow';
}
function productCard(d, p, from) {
  const imMeta = (p.image_meta || [])[0] || {};
  const main = firstImg(p), hov = hoverImg(p);
  const label = tr(p.config_label);
  const base = imMeta.base;
  const dims = (imMeta.trim && imMeta.trim.w && imMeta.trim.h) ? imMeta.trim : imMeta;
  const wh = dims && dims.w && dims.h ? ` width="${dims.w}" height="${dims.h}"` : '';
  const mainHtml = base
    ? `<picture><source type="image/avif" srcset="${imgUrl(base + '-480.avif')} 480w, ${imgUrl(base + '-960.avif')} 960w" sizes="(max-width: 700px) 46vw, 24vw"><img class="stage__img p-card__main" src="${imgUrl(base + '-480.webp')}" srcset="${imgUrl(base + '-480.webp')} 480w, ${imgUrl(base + '-960.webp')} 960w" sizes="(max-width: 700px) 46vw, 24vw" alt="${esc(tr(p.name))}"${wh} loading="lazy" decoding="async"></picture>`
    : (main ? `<img class="stage__img p-card__main" src="${imgUrl(main)}" alt="${esc(tr(p.name))}" width="480" height="360" loading="lazy" decoding="async">` : '');
  return `<a class="p-card" href="${productUrl(d, p, from)}">
    <div class="stage p-card__media">${mainHtml}${hov ? `<img class="stage__img p-card__hover" src="${imgUrl(hov)}" alt="" width="480" height="360" loading="lazy" decoding="async">` : ''}</div>
    <div class="p-card__body"><span class="code p-card__code">${fmtSku(p.sku)}</span><span class="p-card__name">${esc(tr(p.name))}</span>${label ? `<span class="p-card__meta">${esc(label)}</span>` : ''}${p.price_from_eur ? `<span class="price">${L('from', 'no')} <b>${esc(price ? price(p.price_from_eur, true) : '€' + p.price_from_eur)}</b> <span class="price__vat">${L('excl. VAT', 'bez PVN')}</span></span>` : ''}</div></a>`;
}

/* ------------------------------------------------------------------ requirements */
const STATUS = {
  demo: { label: 'Working in demo', cls: 'demo' },
  sim: { label: 'Shown in admin demo', cls: 'sim' },
  production: { label: 'In the production build', cls: 'production' },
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
  const counts = { all: 0, demo: 0, sim: 0, production: 0 };
  const toc = [];
  const secHtml = req.sections.map((s) => {
    const sid = 's-' + s.num.replace(/\./g, '-');
    toc.push(`<li><a href="#${sid}"><span class="code">${esc(s.num === '0' ? '·' : s.num)}</span>${esc(s.title)}</a></li>`);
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
  const tocEl = $('[data-req-toc]');
  const chips = $$('[data-filter]');
  const find = $('[data-req-find]');
  const countEl = $('[data-req-count]');
  let filter = 'all';
  let listenersBound = false;
  const apply = () => {
    const q = (find && find.value.trim().toLowerCase()) || '';
    let shown = 0;
    $$('.req-item', list).forEach((li) => {
      const vis = (filter === 'all' || li.dataset.status === filter) && (!q || li.dataset.hay.includes(q));
      li.hidden = !vis; if (vis) shown++;
    });
    $$('.req-sec', list).forEach((s) => { s.hidden = !$$('.req-item', s).some((li) => !li.hidden); });
    if (tocEl && tocEl.children.length) {
      const tocNav = tocEl.closest('.req-toc');
      if (tocNav) tocNav.hidden = shown === 0;
      $$('li', tocEl).forEach((li) => {
        const a = $('a[href^="#"]', li);
        const sec = a && document.getElementById(a.getAttribute('href').slice(1));
        li.hidden = !sec || sec.hidden;
      });
    }
    let emptyEl = $('[data-req-empty]', list);
    if (shown === 0) {
      if (!emptyEl) {
        emptyEl = document.createElement('div');
        emptyEl.className = 'empty req-empty';
        emptyEl.setAttribute('data-req-empty', '');
        emptyEl.innerHTML = '<p>No requirements match your search.</p><button type="button" class="btn btn--sm btn--ghost" data-req-reset>Clear filter</button>';
        list.appendChild(emptyEl);
        $('[data-req-reset]', emptyEl)?.addEventListener('click', () => {
          if (find) find.value = '';
          const allBtn = $('[data-filter="all"]');
          if (allBtn) allBtn.click();
          else apply();
        });
      }
      emptyEl.hidden = false;
    } else if (emptyEl) {
      emptyEl.hidden = true;
    }
    if (countEl) countEl.textContent = shown === counts.all ? `${counts.all} requirements` : `Showing ${shown} of ${counts.all}`;
  };
  const bindFilters = () => {
    if (listenersBound) return;
    listenersBound = true;
    chips.forEach((c) => c.addEventListener('click', () => {
      filter = c.dataset.filter;
      chips.forEach((x) => x.setAttribute('aria-pressed', String(x === c)));
      apply();
    }));
    if (find) find.addEventListener('input', apply);
  };
  // render sections 0-1 immediately, then yield remaining sections on idle (unless deep-linking to a hash)
  list.innerHTML = '';
  const hasHash = Boolean(location.hash && location.hash.length > 1);
  const idle = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 400 }) : setTimeout(r, 0)));
  for (let i = 0; i < secHtml.length; i++) {
    const sec = secHtml[i];
    list.insertAdjacentHTML('beforeend', sec.shell.replace('<ol class="req-items"></ol>', `<ol class="req-items">${sec.items.join('')}</ol>`));
    if (i === 1) bindFilters();
    if (!hasHash && i === 1 && secHtml.length > 2) await idle();
    else if (!hasHash && i > 1 && i < secHtml.length - 1) await new Promise((r) => setTimeout(r, 0));
  }
  bindFilters();
  if (tocEl) tocEl.innerHTML = toc.join('');
  Object.entries(counts).forEach(([k, v]) => { const el = $(`[data-count="${k}"]`); if (el) el.textContent = v; });
  if (filter !== 'all' || (find && find.value.trim())) apply();
  else if (countEl) countEl.textContent = `${counts.all} requirements`;
  renderQA(qa);
  const mig = $('[data-req-migration]');
  if (mig && req.migration_note) mig.textContent = req.migration_note;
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
  const perfs = (lh.pages || []).map((p) => Number(p.performance ?? p.perf)).filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  const perfMin = perfs.length ? perfs[0] : lh.performance;
  const perfMax = perfs.length ? perfs[perfs.length - 1] : lh.performance;
  const perfMed = perfs.length
    ? (perfs.length % 2 ? perfs[(perfs.length - 1) / 2] : Math.round((perfs[perfs.length / 2 - 1] + perfs[perfs.length / 2]) / 2))
    : lh.performance;
  const perfLabel = perfs.length
    ? `Lighthouse mobile (${perfs.length} pages, median ${perfMed}): performance / accessibility`
    : 'Lighthouse mobile: performance / accessibility';
  const perfValue = perfs.length ? `${perfMin}–${perfMax} / ${lh.accessibility}` : `${lh.performance} / ${lh.accessibility}`;
  const steps = (qa.journey && qa.journey.steps) || [];
  const okSteps = steps.filter((s) => s.ok).length;
  host.innerHTML = `
    <dl class="facts">
      <div class="facts__item"><dt class="facts__label">Journey steps passed</dt><dd class="facts__value t-num">${okSteps}/${steps.length}</dd></div>
      <div class="facts__item"><dt class="facts__label">Pages × widths checked</dt><dd class="facts__value t-num">${esc(qa.pages_checked ?? '–')}</dd></div>
      <div class="facts__item"><dt class="facts__label">Console errors</dt><dd class="facts__value t-num">${esc(qa.console_errors ?? '–')}</dd></div>
      <div class="facts__item"><dt class="facts__label">Horizontal scroll found</dt><dd class="facts__value t-num">${esc(qa.overflow_pages ?? '–')}</dd></div>
      ${lh.performance != null || perfs.length ? `<div class="facts__item"><dt class="facts__label">${esc(perfLabel)}</dt><dd class="facts__value t-num">${esc(perfValue)}</dd></div>` : ''}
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
    document.title = `${L('Page not found', 'Lapa nav atrasta')} · Metalfabrik`;
    setNoindex();
    host.innerHTML = `<div class="empty"><h1 class="empty__title">${L('This page does not exist', 'Šāda lapa nav atrasta')}</h1><a class="btn" href="${siteUrl('index.html')}">${L('Go to the home page', 'Uz sākumlapu')}</a></div>`;
    return;
  }
  const title = tr(pg.title) || pg.title.en;
  const titleCase = (t) => (t.length > 4 && t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t);
  const shownTitle = titleCase(title);
  document.title = `${shownTitle} · Metalfabrik`;
  const useLv = lang() === 'lv' && pg.body.lv;
  const isFallbackEn = lang() === 'lv' && !pg.body.lv;
  const body = useLv ? pg.body.lv : pg.body.en;
  setMetaDesc(isFallbackEn ? `${shownTitle}: lapa pašlaik pieejama angļu valodā.` : body);
  socialMeta('');
  const fallbackNote = isFallbackEn
    ? `<p class="pg-note">${icon('globe-simple')}<span>Šī lapa pašlaik ir pieejama tikai angļu valodā.</span></p>` : '';
  const c = crumbs();
  if (c) c.forPage({ en: titleCase(pg.title.en), lv: titleCase(pg.title.lv || pg.title.en) }, null);

  if (pg.type === 'landing') return renderLanding(host, pg, shownTitle, body, fallbackNote, isFallbackEn);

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
        <div class="prose pg-prose"${isFallbackEn ? ' lang="en"' : ''}>${body}</div>
      </article>
    </div>`;
  $$('.faq-item > summary', host).forEach((sum) => {
    if (sum.querySelector('.faq-toggle')) return;
    sum.insertAdjacentHTML('beforeend', `<span class="faq-toggle" aria-hidden="true">${icon('plus', 'icon icon--sm faq-ico faq-ico--plus')}${icon('minus', 'icon icon--sm faq-ico faq-ico--minus')}</span>`);
  });
  if ((pg.key || slug) === 'contacts') mountContactForm($('.pg-article', host));
  fixLinks(host);
}

function mountContactForm(article) {
  if (!article) return;
  const lv = lang() === 'lv';
  const sec = document.createElement('section');
  sec.className = 'ct-form-sec';
  sec.setAttribute('aria-labelledby', 'ct-form-title');
  sec.innerHTML = `
    <h2 id="ct-form-title">${lv ? 'Nosūtīt ziņu' : 'Send a message'}</h2>
    <p class="ct-form-sec__note">${lv ? 'Demo forma: šajā prototipā nekas netiek nosūtīts.' : 'Demo form: nothing is actually sent in this prototype.'}</p>
    <div class="ct-form__summary" role="alert" tabindex="-1" data-ct-summary hidden></div>
    <form class="ct-form" novalidate data-ct-form>
      <div class="ct-form__row">
        <div class="ct-field">
          <label for="ct-name">${lv ? 'Vārds, uzvārds' : 'Name'} <span class="req-mark" aria-hidden="true">*</span></label>
          <input class="input" id="ct-name" name="name" type="text" autocomplete="name" required aria-required="true">
          <p class="ct-field__err" id="ct-name-err" data-err="name" hidden></p>
        </div>
        <div class="ct-field">
          <label for="ct-email">${lv ? 'E-pasts' : 'E-mail'} <span class="req-mark" aria-hidden="true">*</span></label>
          <input class="input" id="ct-email" name="email" type="email" autocomplete="email" required aria-required="true">
          <p class="ct-field__err" id="ct-email-err" data-err="email" hidden></p>
        </div>
      </div>
      <div class="ct-field">
        <label for="ct-company">${lv ? 'Uzņēmums / projekts (neobligāti)' : 'Company / project'}</label>
        <input class="input" id="ct-company" name="company" type="text" autocomplete="organization">
      </div>
      <div class="ct-field">
        <label for="ct-message">${lv ? 'Ziņa' : 'Message'} <span class="req-mark" aria-hidden="true">*</span></label>
        <textarea class="textarea" id="ct-message" name="message" required aria-required="true"></textarea>
        <p class="ct-field__err" id="ct-message-err" data-err="message" hidden></p>
      </div>
      <div class="ct-form__actions">
        <button class="btn btn--accent" type="submit">${lv ? 'Nosūtīt ziņu' : 'Send message'}</button>
        <span class="t-micro t-muted">${lv ? '* Obligātie lauki' : '* Required fields'}</span>
      </div>
    </form>
    <div class="ct-form__success" role="status" aria-live="polite" tabindex="-1" data-ct-success hidden>
      <h3>${lv ? 'Demo: ziņa pārbaudīta' : 'Demo: message validated'}</h3>
      <p>${lv ? 'Paldies! Šajā demo versijā nekas netiek nosūtīts. Sazinieties tieši pa e-pastu info@metalfabrik.eu.' : 'Thanks! Nothing was sent in this demo. To reach Metalfabrik directly, write to info@metalfabrik.eu.'}</p>
      <p><button type="button" class="btn btn--sm btn--ghost" data-ct-again>${lv ? 'Nosūtīt vēl vienu demo ziņu' : 'Send another demo message'}</button></p>
    </div>`;
  article.appendChild(sec);
  const form = $('[data-ct-form]', sec);
  const summary = $('[data-ct-summary]', sec);
  const success = $('[data-ct-success]', sec);
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const clearFieldErr = (name) => {
    const input = form.elements[name];
    const err = $(`[data-err="${name}"]`, form);
    if (input) { input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby'); }
    if (err) { err.textContent = ''; err.hidden = true; }
  };
  ['name', 'email', 'message'].forEach((n) => {
    form.elements[n]?.addEventListener('input', () => clearFieldErr(n));
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const errs = [];
    const nameVal = form.elements.name.value.trim();
    const emailVal = form.elements.email.value.trim();
    const msgVal = form.elements.message.value.trim();
    ['name', 'email', 'message'].forEach(clearFieldErr);
    if (!nameVal) errs.push(['name', 'ct-name', lv ? 'Lūdzu, ievadiet vārdu un uzvārdu.' : 'Please enter your name.']);
    if (!emailVal) errs.push(['email', 'ct-email', lv ? 'Lūdzu, ievadiet e-pasta adresi.' : 'Please enter your e-mail address.']);
    else if (!emailRe.test(emailVal)) errs.push(['email', 'ct-email', lv ? 'Lūdzu, ievadiet derīgu e-pasta adresi.' : 'Please enter a valid e-mail address.']);
    if (!msgVal) errs.push(['message', 'ct-message', lv ? 'Lūdzu, uzrakstiet īsu ziņu.' : 'Please enter a message.']);
    if (errs.length) {
      errs.forEach(([n, id, msg]) => {
        const input = form.elements[n];
        const err = $(`[data-err="${n}"]`, form);
        input.setAttribute('aria-invalid', 'true');
        input.setAttribute('aria-describedby', id + '-err');
        err.textContent = msg;
        err.hidden = false;
      });
      summary.innerHTML = `<strong>${lv ? 'Lūdzu, izlabojiet šādus laukus:' : 'Please fix the following:'}</strong><ul>${errs.map(([, id, msg]) => `<li><a href="#${id}">${esc(msg)}</a></li>`).join('')}</ul>`;
      summary.hidden = false;
      summary.focus();
      return;
    }
    summary.hidden = true;
    form.hidden = true;
    success.hidden = false;
    success.focus();
  });
  $('[data-ct-again]', success)?.addEventListener('click', () => {
    form.reset();
    ['name', 'email', 'message'].forEach(clearFieldErr);
    success.hidden = true;
    form.hidden = false;
    form.elements.name?.focus();
  });
}

const LP_FIGURE = () => `<figure class="lp-hero__media">
        <picture><source media="(max-width: 959px)" type="image/avif" srcset="${siteUrl('assets/img/site/ph-solar-6-800.avif')}"><source media="(min-width: 960px)" type="image/avif" srcset="${siteUrl('assets/img/site/ph-solar-6-1600.avif')}"><source media="(max-width: 959px)" type="image/webp" srcset="${siteUrl('assets/img/site/ph-solar-6-800.webp')}">
        <img src="${siteUrl('assets/img/site/ph-solar-6-1600.webp')}" alt="${esc(L('Bench 11210.SOLAR with a wireless charging pad', 'Sols 11210.SOLAR ar bezvadu uzlādes virsmu'))}" width="800" height="450" fetchpriority="high"></picture>
      </figure>`;
async function renderLanding(host, pg, title, body, note, isFallbackEn = false) {
  const earlySec = document.getElementById('lp-hero-early');
  const early = document.getElementById('lp-early');   // inserted in final position by page.html (LCP)
  // split prose at the first h2: intro lead + rest
  const i = body.indexOf('<h2');
  const lead = i > 0 ? body.slice(0, i) : '';
  const rest = i > 0 ? body.slice(i) : body;
  const heroTextHtml = `<div class="lp-hero__text">
        <h1 class="lp-hero__title">${esc(title)}</h1>
        ${note}
        <div class="lp-hero__lead"${isFallbackEn ? ' lang="en"' : ''}>${lead}</div>
        <div class="row"><a class="btn btn--accent" href="${siteUrl('category.html?c=solar-furniture')}">${L('See the solar range', 'Skatīt solāro klāstu')}${icon('arrow-right', 'icon icon--move')}</a>
        <a class="btn btn--ghost" href="${siteUrl('product.html?p=bench-11210-solar&from=solar-furniture')}">${L('Bench', 'Sols')} <span class="code">11210.<wbr>SOLAR</span></a></div>
      </div>`;
  const afterHeroHtml = `<section class="lp-body">
      <div class="prose pg-prose"${isFallbackEn ? ' lang="en"' : ''}>${rest}</div>
    </section>
    <section class="lp-products" aria-labelledby="lp-p" data-lp-products hidden></section>`;
  if (earlySec && early && host.contains(earlySec) && !earlySec.querySelector('.lp-hero__text')) {
    const ld = host.querySelector('[data-page-loading]'); if (ld) ld.remove();
    const ei = early.querySelector('img');
    if (ei) ei.alt = L('Bench 11210.SOLAR with a wireless charging pad', 'Sols 11210.SOLAR ar bezvadu uzlādes virsmu');
    early.insertAdjacentHTML('beforebegin', heroTextHtml);
    earlySec.insertAdjacentHTML('afterend', afterHeroHtml);
  } else if (earlySec && early && host.contains(earlySec)) {
    const oldText = earlySec.querySelector('.lp-hero__text'); if (oldText) oldText.outerHTML = heroTextHtml;
    const oldBody = host.querySelector('.lp-body'); if (oldBody) oldBody.remove();
    const oldProds = host.querySelector('[data-lp-products]'); if (oldProds) oldProds.remove();
    const ei = early.querySelector('img');
    if (ei) ei.alt = L('Bench 11210.SOLAR with a wireless charging pad', 'Sols 11210.SOLAR ar bezvadu uzlādes virsmu');
    earlySec.insertAdjacentHTML('afterend', afterHeroHtml);
  } else {
    host.innerHTML = `<section class="lp-hero">${heroTextHtml}${LP_FIGURE()}</section>${afterHeroHtml}`;
  }
  fixLinks(host, (pg.key || pg.slug) === 'solar-furniture' ? 'solar-furniture' : '');
  const sec = $('[data-lp-products]', host);
  if (!sec) return;
  const fillProducts = async () => {
    const d = await loadCatalog();
    const cards = d.products.filter((p) => (p.categories || []).includes('solar-furniture'));
    const cat = catOf(d, 'solar-furniture');
    if (cards.length) {
      sec.innerHTML = `<div class="section-head"><div class="section-head__text"><h2 id="lp-p">${L('Solar furniture range', 'Solāro mēbeļu klāsts')}</h2></div>
        <div class="section-head__tools"><a class="link-arrow" href="${siteUrl('category.html?c=solar-furniture')}">${esc(cat ? tr(cat.name) : L('Solar furniture', 'Solārās mēbeles'))}${icon('arrow-right')}</a></div></div>
        <div class="p-grid lp-grid">${cards.map((p) => productCard(d, p, 'solar-furniture')).join('')}</div>`;
      sec.hidden = false;
    }
  };
  if (earlySec && 'IntersectionObserver' in window) {
    const bodySec = host.querySelector('.lp-body');
    let done = false;
    const start = () => { if (!done) { done = true; fillProducts(); } };
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '600px 0px' });
    if (bodySec) io.observe(bodySec);
    setTimeout(start, 2000);
  } else {
    fillProducts();
  }
}

/* internal links from their current site's content → demo URLs; external → new tab (spec 4.2.6) */
function fixLinks(root, from = '') {
  $$('a[href]', root).forEach((a) => {
    const h = a.getAttribute('href');
    let m;
    if ((m = h.match(/^https?:\/\/metalfabrik\.eu\/(?:lv\/)?(?:product-)?category\/([^/]+)\/?$/))) { a.href = siteUrl('category.html?c=' + m[1]); a.removeAttribute('target'); return; }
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
    const f = (fams || []).find((x) => ((x.legacy && x.legacy.old_url) || '').replace(/\/?$/, '/') === h);
    if (f && f.default_product_id) { a.href = siteUrl('product.html?p=' + encodeURIComponent(f.default_product_id) + (f.category ? '&from=' + encodeURIComponent(f.category) : '')); a.target = ''; }
  }));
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
  const BLOG_RESPONSIVE = new Set([
    'assets/img/blog/solar-bench-urban-installation.webp',
    'assets/img/blog/self-watering-planters-urban.webp',
    'assets/img/blog/trop_pine-wood.webp',
  ]);
  const cover = (p, sizes, eager) => {
    if (!p.image) return `<span class="blog-cover__mark code" aria-hidden="true">${esc((p.title.en.match(/\b\d{5}\b/) || [''])[0] || p.title.en.split(/\s+/)[0].slice(0, 9))}</span>`;
    const attr = `${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"`;
    const hasAvif = /^assets\/img\/site\//.test(p.image) && p.image.endsWith('.webp');
    if (hasAvif && p.image_sm && p.image_sm.endsWith('.webp')) {
      const avSm = p.image_sm.replace(/\.webp$/, '.avif');
      const avLg = p.image.replace(/\.webp$/, '.avif');
      return `<picture><source media="(max-width: 899px)" type="image/avif" srcset="${imgUrl(avSm)}"><source media="(min-width: 900px)" type="image/avif" srcset="${imgUrl(avLg)}"><source media="(max-width: 899px)" type="image/webp" srcset="${imgUrl(p.image_sm)}"><img src="${imgUrl(p.image)}" alt="" width="800" height="533" ${attr}></picture>`;
    }
    if (BLOG_RESPONSIVE.has(p.image)) {
      const base = p.image.replace(/\.webp$/, '');
      const avSrc = `${imgUrl(base + '-480.avif')} 480w, ${imgUrl(base + '-800.avif')} 800w`;
      const wpSrc = `${imgUrl(base + '-480.webp')} 480w, ${imgUrl(base + '-800.webp')} 800w`;
      return `<picture><source type="image/avif" srcset="${avSrc}" sizes="${sizes}"><img src="${imgUrl(base + '-800.webp')}" srcset="${wpSrc}" sizes="${sizes}" alt="" width="800" height="450" ${attr}></picture>`;
    }
    return `<img src="${imgUrl(p.image)}"${p.image_sm ? ` srcset="${imgUrl(p.image_sm)} 800w, ${imgUrl(p.image)} 1600w"` : ''} alt="" width="1600" height="900" ${attr} sizes="${sizes}">`;
  };
  const cat = (p) => (tr(p.categories) || [])[0] || (p.categories.en || [])[0] || '';
  const catIsEnFallback = (p) => lang() === 'lv' && !((p.categories && p.categories.lv) || []).length && !!((p.categories && p.categories.en) || []).length;

  if (!slug) {
    const earlyLead = document.getElementById('blog-lead-early');
    const early = document.getElementById('blog-early');
    document.title = `${L('Blog', 'Blogs')} · Metalfabrik`;
    setMetaDesc(L('Materials, finishes and ideas for public space, from the people who make the furniture.', 'Materiāli, apdare un idejas publiskajai telpai no tiem, kas mēbeles ražo.'));
    if (c) c.forPage({ en: 'Blog', lv: 'Blogs' }, null);
    if (!posts.length) {
      host.innerHTML = `<div class="empty"><h1 class="empty__title">${L('Blog', 'Blogs')}</h1><p class="t-lead">${L('No posts yet.', 'Pagaidām nav ierakstu.')}</p></div>`;
      return;
    }
    // LV: a post is listed once it has an LV version (the same rule as the blog block on the home page).
    // Posts that exist only in English are not mixed into the LV list; one quiet line below points to the EN blog.
    const isLv = lang() === 'lv';
    const enOnly = isLv ? posts.filter((p) => !p.has_lv) : [];
    const ordered = isLv ? posts.filter((p) => p.has_lv) : posts;
    const enNote = enOnly.length
      ? `<p class="pg-note blog-en-note">${icon('globe-simple')}<span>${enOnly.length === 1 ? 'Vēl viens raksts ir pieejams tikai angļu valodā.' : `Vēl ${enOnly.length} raksti ir pieejami tikai angļu valodā.`} <a class="link" href="${siteUrl('blog.html')}" data-lang="en">Atvērt blogu angliski</a></span></p>`
      : '';
    if (!ordered.length) {
      host.innerHTML = `<header class="blog-head"><h1 class="blog-head__title">Blogs</h1></header>${enNote}`;
      return;
    }
    const [lead, ...rest] = ordered;
    const leadFallback = lang() === 'lv' && !lead.has_lv;
    const leadTextHtml = `<div class="blog-lead__text"><p class="blog-meta"><span${catIsEnFallback(lead) ? ' lang="en"' : ''}>${esc(cat(lead))}</span><time datetime="${lead.date}">${esc(fmtDate(lead.date))}</time></p>
          <h2 class="blog-lead__title"${leadFallback ? ' lang="en"' : ''}>${esc(title(lead))}</h2><p class="t-muted"${leadFallback ? ' lang="en"' : ''}>${esc(tr(lead.excerpt) || lead.excerpt.en)}</p>
          ${leadFallback ? '<p class="t-small t-muted">Raksts angļu valodā</p>' : ''}
          <span class="link-arrow">${L('Read the article', 'Lasīt rakstu')}${icon('arrow-right')}</span></div>`;
    const gridHtml = `<ul class="blog-grid" role="list">${rest.map((p) => {
        const fb = lang() === 'lv' && !p.has_lv;
        return `<li><a class="blog-card" href="${siteUrl('blog.html?p=' + p.slug)}">
        <div class="blog-cover">${cover(p, '(min-width: 900px) 33vw, 100vw')}</div>
        <p class="blog-meta"><span${catIsEnFallback(p) ? ' lang="en"' : ''}>${esc(cat(p))}</span><time datetime="${p.date}">${esc(fmtDate(p.date))}</time></p>
        <h2 class="blog-card__title"${fb ? ' lang="en"' : ''}>${esc(title(p))}</h2>${fb ? '<p class="t-small t-muted">Raksts angļu valodā</p>' : ''}</a></li>`;
      }).join('')}</ul>`;
    if (earlyLead && early && host.contains(earlyLead) && lang() !== 'lv' && lead.image && early.dataset.src === lead.image && !earlyLead.querySelector('.blog-lead__text')) {
      const ld = host.querySelector('[data-blog-loading]'); if (ld) ld.remove();
      earlyLead.href = siteUrl('blog.html?p=' + lead.slug);
      early.insertAdjacentHTML('afterend', leadTextHtml);
      earlyLead.insertAdjacentHTML('afterend', gridHtml);
      return;
    }
    host.innerHTML = `
      <header class="blog-head"><h1 class="blog-head__title">${L('Blog', 'Blogs')}</h1>
        <p class="t-lead">${L('Materials, finishes and ideas for public space, from the people who make the furniture.', 'Materiāli, apdare un idejas publiskajai telpai no tiem, kas mēbeles ražo.')}</p></header>
      <a class="blog-lead" href="${siteUrl('blog.html?p=' + lead.slug)}">
        <div class="blog-cover blog-cover--lead">${cover(lead, '(min-width: 900px) 50vw, 100vw', true)}</div>
        ${leadTextHtml}</a>
      ${gridHtml}${enNote}`;
    return;
  }
  const pIdx = posts.find((x) => x.slug === slug);
  const bodyFile = pIdx ? await (early.body || getJSON('content/blog/' + slug.replace(/[^a-z0-9-]/gi, '') + '.json')) : null;
  const p = pIdx && bodyFile ? { ...pIdx, body: bodyFile.body } : null;
  if (!p) {
    document.title = `${L('Article not found', 'Raksts nav atrasts')} · Metalfabrik`;
    setNoindex();
    host.innerHTML = `<div class="empty"><h1 class="empty__title">${L('Article not found', 'Raksts nav atrasts')}</h1><a class="btn" href="${siteUrl('blog.html')}">${L('All articles', 'Visi raksti')}</a></div>`;
    return;
  }
  const t = title(p);
  document.title = `${t} · Metalfabrik`;
  setMetaDesc(lang() === 'lv' && !p.has_lv ? `${t}: raksts pašlaik pieejams angļu valodā.` : (tr(p.excerpt) || p.excerpt.en || (p.body && (p.body.lv || p.body.en))));
  socialMeta(p.image);
  try {
    let ldEl = document.getElementById('mf-article-ld');
    if (!ldEl) { ldEl = document.createElement('script'); ldEl.type = 'application/ld+json'; ldEl.id = 'mf-article-ld'; document.head.appendChild(ldEl); }
    ldEl.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: t,
      datePublished: p.date,
      image: p.image ? [imgUrl(p.image)] : undefined,
      description: trimMeta(tr(p.excerpt) || p.excerpt.en),
      publisher: { '@type': 'Organization', name: 'Metalfabrik', url: 'https://metalfabrik.eu/' },
    });
  } catch {}
  if (c) c.forPage({ en: title({ title: { en: p.title.en } }), lv: title({ title: { en: p.title.lv || p.title.en } }) }, { label: { en: 'Blog', lv: 'Blogs' }, href: siteUrl('blog.html') });
  const useLv = lang() === 'lv' && p.body.lv;
  const isPostFallback = lang() === 'lv' && !p.body.lv;
  const more = (lang() === 'lv' ? posts.filter((x) => x.has_lv) : posts).filter((x) => x.slug !== slug).slice(0, 3);
  host.innerHTML = `
    <article class="post">
      <header class="post-head">
        <p class="blog-meta"><span${catIsEnFallback(p) ? ' lang="en"' : ''}>${esc(cat(p))}</span><time datetime="${p.date}">${esc(fmtDate(p.date))}</time></p>
        <h1 class="post-title"${isPostFallback ? ' lang="en"' : ''}>${esc(t)}</h1>
        ${isPostFallback ? `<p class="pg-note">${icon('globe-simple')}<span>Šis raksts pašlaik ir pieejams tikai angļu valodā.</span></p>` : ''}
      </header>
      ${p.image ? `<figure class="post-cover"><img src="${imgUrl(p.image)}"${p.image_sm ? ` srcset="${imgUrl(p.image_sm)} 800w, ${imgUrl(p.image)} 1600w" sizes="(min-width: 1200px) 72rem, 100vw"` : ''} alt="" width="1600" height="900" fetchpriority="high" decoding="async"></figure>` : ''}
      <div class="prose post-prose"${isPostFallback ? ' lang="en"' : ''}>${useLv ? p.body.lv : p.body.en}</div>
      ${(() => { const tagsList = Array.isArray(p.tags) ? p.tags : (tr(p.tags) || []); return tagsList.length ? `<p class="post-tags">${tagsList.map((x) => { const isObj = x && typeof x === 'object'; const label = isObj ? tr(x) : x; const q = isObj ? (x.slug || x.en || label) : x; return `<a class="chip chip--sm" href="${siteUrl('search.html?q=' + encodeURIComponent(q))}">#${esc(label)}</a>`; }).join('')}</p>` : ''; })()}
    </article>
    ${more.length ? `<section class="post-more" aria-labelledby="more-t"><div class="section-head"><div class="section-head__text"><h2 id="more-t">${L('More from the blog', 'Vēl blogā')}</h2></div>
      <div class="section-head__tools"><a class="link-arrow" href="${siteUrl('blog.html')}">${L('All articles', 'Visi raksti')}${icon('arrow-right')}</a></div></div>
      <ul class="blog-grid" role="list">${more.map((x) => {
        const fb = lang() === 'lv' && !x.has_lv;
        return `<li><a class="blog-card" href="${siteUrl('blog.html?p=' + x.slug)}"><div class="blog-cover">${cover(x, '(min-width: 900px) 33vw, 100vw')}</div>
        <p class="blog-meta"><span${catIsEnFallback(x) ? ' lang="en"' : ''}>${esc(cat(x))}</span><time datetime="${x.date}">${esc(fmtDate(x.date))}</time></p><h3 class="blog-card__title"${fb ? ' lang="en"' : ''}>${esc(title(x))}</h3>${fb ? '<p class="t-small t-muted">Raksts angļu valodā</p>' : ''}</a></li>`;
      }).join('')}</ul></section>` : ''}`;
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
