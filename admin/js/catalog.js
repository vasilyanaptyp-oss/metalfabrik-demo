/* Catalogue rules shared by several screens. */
/** Category "from" prices follow the products when they showed the lowest product price. next: Map(product id -> new price from). */
export function followCategoryPrices(st, cats, products, next) {
  const min = (cid, withNext) => { const l = products.filter((p) => !p._deleted && (p.categories || []).includes(cid)).map((p) => Number(withNext && next.has(p.id) ? next.get(p.id) : p.price_from_eur)).filter((x) => x > 0); return l.length ? Math.min(...l) : null; };
  cats.filter((c) => !c._deleted && c.price_from_eur != null).forEach((c) => {
    if (!products.some((p) => next.has(p.id) && (p.categories || []).includes(c.id))) return;
    const before = min(c.id, false), after = min(c.id, true);
    if (Number(c.price_from_eur) !== before || after == null || after === before) return;
    st.categories = st.categories || {};
    st.categories[c.id] = Object.assign({}, st.categories[c.id] || {}, { price_from_eur: after });
  });
}
/* the palettes a product page shows follow from its materials */
export const PALETTE_KEYS = ['steel', 'pine', 'tropical', 'corten'];
/* the first family of a product is its primary one (family_id); families lists all of them */
export const inFamily = (p, fid) => p.family_id === fid || (p.families || []).some((f) => f.id === fid);
export const palettesFor = (materials) => PALETTE_KEYS.filter((k) => (materials || []).includes(k));
