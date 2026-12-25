/* SEO fields, the same for products, categories, blog posts and footer pages: title, description and address, the picture for
   social networks, "hide from search engines" and a preview. An empty field uses the automatic text that the site makes itself. */
import { $, $$, esc, icon, img, hydrate, load, LE, L, slugify, store } from './core.js';
import { segmented, bindSeg, mediaPicker } from './ui.js';

export const T_MAX = 60, D_MAX = 155;
export const SITE_IMG = 'assets/img/site/ph-solar-6-1600.webp';   /* used when a page has no picture of its own */
const HIDDEN = 'Hidden from search engines';

/** the same cut as on the site: at most 155 characters, whole words */
export const cutDesc = (s) => { const t = String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); return t.length <= D_MAX ? t : t.slice(0, D_MAX).replace(/\s+\S*$/, '') + '…'; };
/** always {title:{en,lv}, description:{en,lv}, image, noindex} */
export function seoFields(s) {
  const pair = (v) => (v && typeof v === 'object' ? { en: v.en || '', lv: v.lv || '' } : { en: v || '', lv: '' });
  return { title: pair((s || {}).title), description: pair((s || {}).description), image: (s || {}).image || '', noindex: !!(s || {}).noindex };
}
/** what is saved: only the fields that are filled in */
export function seoClean(s) {
  const o = {}, pair = (v) => ({ en: v.en.trim(), lv: v.lv.trim() });
  if ((s.title.en + s.title.lv).trim()) o.title = pair(s.title);
  if ((s.description.en + s.description.lv).trim()) o.description = pair(s.description);
  if (s.image) o.image = s.image;
  if (s.noindex) o.noindex = true;
  return o;
}

/* ------------------------------------------------------------ addresses */
/** the key under which the store keeps a post or page that now has this address */
export const entryKey = (group, slug) => { const G = store.get()[group] || {}; return Object.keys(G).find((k) => (G[k].slug || k) === slug) || slug; };
/** the part of the saved record that belongs to the address: the old one is kept, it leads to the new one */
export const slugPatch = (prev, was, now) => (!was || was === now ? {} : { slug: now, _slugs: [...new Set([...((prev || {})._slugs || []), was])].filter((x) => x !== now) });
const RESERVED = ['blog', 'lv', 'en', 'admin', 'search', 'product', 'category'];
/** '' or what is wrong with the address. Categories and footer pages share the first level: metalfabrik.eu/<address>/ */
export async function slugIssue(kind, slug, self) {
  if (!slug) return 'The URL slug is empty.';
  if (kind === 'post') return (await load('blog')).some((p) => p.slug === slug && p.slug !== self) ? `The address “${slug}” is already used by another post.` : '';
  if (RESERVED.includes(slug)) return `The address “${slug}” is used by the site itself.`;
  const [cats, pages] = await Promise.all([load('categories'), load('pages')]);
  const c = cats.find((x) => !x._deleted && (x.slug === slug || (x.id === slug && !self)) && !(kind === 'category' && x.slug === self));
  if (c) return kind === 'category' ? `A category with the address “${slug}” already exists.` : `The address “${slug}” is already used by the category ${LE(c.name)}.`;
  const g = pages.find((x) => x.slug === slug && !(kind === 'page' && x.slug === self));
  return g ? `The address “${slug}” is already used by the page “${LE(g.title)}”.` : '';
}

/* ------------------------------------------------------------ parts */
/** what a search result looks like. trail: the parts of the address after the domain */
export const serpHTML = ({ trail, title, desc, hidden }) => `${hidden ? `<p class="serp__off">${icon('eyeoff', 'icon--sm')} ${HIDDEN}: this page is not shown in Google.</p>` : ''}<div class="serp__url"><b>metalfabrik.eu</b><i>${trail.map((x) => ` › ${esc(x)}`).join('')}</i></div><div class="serp__title">${esc(title)}</div><div class="serp__desc">${esc(desc)}</div>`;
export const socialHTML = ({ image, title, desc }) => `${img(image, { cls: 'soc__img', w: 480, h: 252 })}<div class="soc__txt"><span>metalfabrik.eu</span><b>${esc(title)}</b><i>${esc(desc)}</i></div>`;

/** picture for social networks and "hide from search engines": one value for all languages. locked: '' or the text of the lock */
export const sharedHTML = (pre, s, { what, locked = false, lockTag = '' }) => `<div class="field ${locked ? 'is-locked' : ''}"><span class="field__label" id="${pre}-simg-l">Picture for social networks ${lockTag}</span>
    <div class="row">${locked ? '' : `<button class="btn" type="button" data-simg aria-describedby="${pre}-simg-l">${icon('image')} ${s.image ? 'Change picture' : 'Choose picture'}</button>${s.image ? `<button class="btn btn--ghost" type="button" data-simg-x>Use the automatic one</button>` : ''}`}</div>
    <span class="field__hint">${s.image ? 'Your own picture.' : `Empty: ${esc(what.auto)}.`} Shown when somebody shares the link. Best size 1200 × 630.</span></div>
  <div class="field ${locked ? 'is-locked' : ''}"><label class="switch"><input type="checkbox" data-noindex ${s.noindex ? 'checked' : ''} ${locked ? 'disabled' : ''}><span class="switch__ui"></span>${HIDDEN.replace('Hidden', 'Hide')} ${lockTag}</label>
    <span class="field__hint">The ${esc(what.name)} stays on the site, Google does not list it. This demo as a whole is hidden from search engines.</span></div>`;
export function bindShared(el, s, { title, redraw }) {
  const pick = $('[data-simg]', el), off = $('[data-simg-x]', el), no = $('[data-noindex]', el);
  if (pick) pick.onclick = async () => { const r = await mediaPicker({ title }); if (r && r[0]) { s.image = r[0].src; redraw(); } };
  if (off) off.onclick = () => { s.image = ''; redraw(); };
  if (no && !no.disabled) no.onchange = () => { s.noindex = no.checked; redraw(); };
}

/** The whole section, for editors that have both languages on one screen.
    o: { host, pre, s (from seoFields, is changed in place), what:{name, auto}, auto:{title(l), desc(l), image()}, slug:{get, set, gen, full, was}, trail(l), onChange, bare } */
export function seoSection(o) {
  const { host, pre, s, what, auto, slug } = o;
  let lang = 'en';
  const title = () => s.title[lang].trim() || auto.title(lang), desc = () => s.description[lang].trim() || auto.desc(lang);
  const head = `<h2 class="sec__title">SEO</h2><span class="grow"></span>${segmented('SEO language', [['en', 'EN'], ['lv', 'LV']], lang)}`;
  host.innerHTML = `<div class="sec__head">${head}</div><p class="sec__desc">What Google and social networks show for this ${esc(what.name)}. Filled in automatically in each language; type here only if you want something different.</p><div class="sec__body seo" data-seo></div>`;
  const body = $('[data-seo]', host);
  const prev = () => {
    const a = $('[data-cnt-st]', body), b = $('[data-cnt-sd]', body);
    a.textContent = `${title().length} / ${T_MAX}`; a.classList.toggle('is-over', title().length > T_MAX);
    b.textContent = `${desc().length} / ${D_MAX}`; b.classList.toggle('is-over', desc().length > D_MAX);
    $(`#${pre}-st`, body).placeholder = auto.title(lang); $(`#${pre}-sd`, body).placeholder = auto.desc(lang) || 'Taken from the text';
    $('[data-serp]', body).innerHTML = serpHTML({ trail: [...(lang === 'lv' ? ['lv'] : []), ...o.trail()], title: title(), desc: desc(), hidden: s.noindex });
    const im = s.image || auto.image() || SITE_IMG, box = $('[data-soc]', body), key = `${im}|${title()}|${desc()}`;
    if (box.dataset.k !== key) { box.dataset.k = key; box.innerHTML = socialHTML({ image: im, title: title(), desc: desc() }); hydrate(box); }
    $$('[data-permalink]', body).forEach((x) => { x.textContent = slug.full(); });
  };
  const draw = () => {
    const LG = lang.toUpperCase();
    body.innerHTML = `<div class="seo__grid"><div class="stack">
        <div class="field"><label for="${pre}-st">SEO title ${LG} <span class="counter" data-cnt-st></span></label><input class="input" id="${pre}-st" value="${esc(s.title[lang])}"></div>
        <div class="field"><label for="${pre}-sd">Meta description ${LG} <span class="counter" data-cnt-sd></span></label><textarea class="textarea" id="${pre}-sd" rows="3">${esc(s.description[lang])}</textarea></div>
        <div class="field"><label for="${pre}-slug">URL slug</label><div class="row" style="flex-wrap:nowrap"><input class="input code" id="${pre}-slug" value="${esc(slug.get())}" placeholder="made from the EN name" autocomplete="off"><button class="btn" type="button" data-regen title="Make it from the EN name">Generate</button></div>
          <span class="field__hint">The full address is <span class="code" data-permalink></span>${slug.was ? '. After a change the old address leads to the new one (301).' : ''}</span></div>
        ${sharedHTML(pre, s, { what })}</div>
      <div class="stack"><div class="field"><span class="field__label">Google preview (${LG})</span><div class="serp" data-serp></div></div>
        <div class="field"><span class="field__label">Shared link (${LG})</span><div class="soc" data-soc></div></div></div></div>`;
    const inp = $(`#${pre}-slug`, body);
    $(`#${pre}-st`, body).addEventListener('input', (e) => { s.title[lang] = e.target.value; prev(); o.onChange(); });
    $(`#${pre}-sd`, body).addEventListener('input', (e) => { s.description[lang] = e.target.value; prev(); o.onChange(); });
    inp.addEventListener('input', () => { slug.set(slugify(inp.value), true); prev(); o.onChange(); });
    inp.addEventListener('change', () => { inp.value = slug.get(); });
    $('[data-regen]', body).onclick = () => { slug.set(slug.gen(), true); inp.value = slug.get(); prev(); o.onChange(); };
    bindShared(body, s, { title: `Picture for social networks`, redraw: () => { draw(); o.onChange(); } });
    prev();
  };
  bindSeg($('.seg', host), (v) => { lang = v; draw(); });
  draw();
  return { refresh: () => { const inp = $(`#${pre}-slug`, body); if (document.activeElement !== inp) inp.value = slug.get(); prev(); } };
}
/** automatic texts, exactly as the site builds them */
export const autoSeo = {
  category: (name, description) => ({
    title: (l) => `${L(name(), l).trim() || LE(name()) || 'Category name'} · ${l === 'lv' ? 'Ielu mēbeles' : 'Street furniture'} · Metalfabrik`,
    desc: (l) => { const n = L(name(), l).trim() || LE(name()), d = description(); return cutDesc(L(d, l) || (l === 'lv' ? `${n}: mūsu dizaina ielu mēbeles, ražotas Latvijā. Cenas bez PVN, piegāde uz visām Eiropas valstīm.` : `${n}: street furniture of our own design, made in Latvia. Prices excl. VAT, delivery to all European countries.`)); },
  }),
};
