/* Metalfabrik demo · i18n.js (owner: builder-catalog-search)
 * EN/LV for UI strings and data fields. The choice is remembered (localStorage "mf.lang"); ?lang=lv overrides.
 *
 * API (ES module exports, also on window.MF.i18n):
 *   lang()                 → 'en' | 'lv'
 *   t(key, vars?)          → UI string, e.g. t('cat.count', {n: 8}); falls back to EN, then to the key
 *   tr(field)              → data field {en, lv} or plain string → text in the current language (EN fallback)
 *   setLang('lv')          → switch, persist, re-apply [data-i18n], fire 'mf:lang' on document
 *   onLang(fn)             → subscribe; returns unsubscribe
 *   register({en:{}, lv:{}}) → add/override strings (other agents may register their own keys)
 *   apply(root?)           → translate [data-i18n="key"], [data-i18n-attr="placeholder:key;aria-label:key2"]
 *   price(n)               → "€2,115" (EN) / "2 115 €" (LV)
 *   getJSON('products')    → cached fetch of site/data/products.json (null if missing); 'content/pages' → site/content/pages.json
 *   siteUrl('category.html') → absolute URL inside the site root (works from sub-folders)
 * Clicking any element with [data-lang="en|lv"] switches the language.
 */

const STORE_KEY = 'mf.lang'; // shared with layout.js
export const LANGS = ['en', 'lv'];
const SITE_ROOT = new URL('../../', import.meta.url);

const dict = {
  en: {
    'nav.home': 'Home',
    'nav.streetFurniture': 'Street furniture',
    'nav.allCategories': 'All categories',
    'nav.search': 'Search',
    'nav.breadcrumb': 'Breadcrumb',
    'nav.backToCategory': 'Back to {name}',

    'price.from': 'from',
    'price.exVat': 'excl. VAT',
    'price.onRequest': 'Price on request',

    'cat.products': 'Products',
    'cat.families': '{n} product families',
    'cat.family1': '1 product family',
    'cat.items': '{n} products',
    'cat.item1': '1 product',
    'cat.configs': '{n} configurations',
    'cat.config1': '1 configuration',
    'cat.inCategoryCount': '{n} in this category',
    'cat.inCategoryCount1': '1 in this category',
    'cat.style': 'Style',
    'cat.backrest': 'With backrest',
    'cat.backless': 'Backless',
    'cat.familiesLabel': 'Product families',
    'cat.categoriesLabel': 'Categories',
    'cat.uniqueLabel': 'Unique products',
    'cat.categoryLabel': 'Category',
    'cat.readMore': 'Read more',
    'cat.readLess': 'Show less',
    'cat.of': 'of',
    'search.formLabel': 'Search the catalogue',
    'search.type.productOne': 'Product',
    'cat.fromLabel': 'From, excl. VAT',
    'cat.filter': 'Filter',
    'cat.filters': 'Filters',
    'cat.material': 'Materials',
    'cat.type': 'Also listed in',
    'cat.sort': 'Sort',
    'cat.sort.featured': 'Featured',
    'cat.sort.priceAsc': 'Price: low to high',
    'cat.sort.priceDesc': 'Price: high to low',
    'cat.sort.code': 'Product code',
    'cat.clear': 'Clear filters',
    'cat.showing': 'Showing {n} of {total}',
    'cat.empty': 'No products match these filters.',
    'cat.notFound': 'This category does not exist.',
    'cat.otherCategories': 'Other categories',
    'cat.explore': 'Explore',
    'cat.view': 'View product',
    'cat.allTitle': 'Street furniture',
    'cat.allLead': 'Every category in one place. Benches, bins, bike racks, planters and solar furniture of our own design, made in Latvia.',
    'cat.allMeta': 'All Metalfabrik street furniture categories: benches, bike racks, planters, trash bins, solar furniture and more, made in Latvia.',
    'cat.metaFallback': '{name}: street furniture of our own design, made in Latvia. Prices excl. VAT, delivery to all European countries.',
    'cat.done': 'Show results',
    'cat.close': 'Close',

    'mat.steel': 'Steel / Carbon steel',
    'mat.pine': 'Pine wood',
    'mat.tropical': 'Tropical wood',
    'mat.corten': 'Corten steel',
    'mat.stainless': 'Stainless steel',
    'mat.aluminium': 'Aluminium',
    'mat.wood': 'Wood',
    'mat.concrete': 'Concrete',
    'mat.solar': 'Solar',

    'search.label': 'Search products, codes and pages',
    'search.placeholder': 'Search by name, code or material',
    'search.submit': 'Search',
    'search.clear': 'Clear search',
    'search.title': 'Search',
    'search.resultsFor': 'Results for “{q}”',
    'search.count': '{n} results',
    'search.count1': '1 result',
    'search.none': 'Nothing found for “{q}”.',
    'search.noneHint': 'Try a product code such as 11221, a category such as benches, or a material such as Corten.',
    'search.startHint': 'Type a product code (11210.SOLAR), a name, a material or a category.',
    'search.seeAll': 'See all {n} results',
    'search.seeAll1': 'See 1 result',
    'search.browseCategories': 'Browse categories',
    'search.contactUs': 'Contact us',
    'search.loading': 'Searching…',
    'search.all': 'All',
    'search.type.product': 'Products',
    'search.type.category': 'Categories',
    'search.type.categoryOne': 'Category',
    'search.type.blog': 'Blog',
    'search.type.blogOne': 'Article',
    'search.type.page': 'Pages',
    'search.type.pageOne': 'Page',
    'search.type.landing': 'Pages',
    'search.popular': 'Popular searches',
    'search.matchedCode': 'Code {code}',
    'search.inCategory': 'in {name}',
    'search.suggestions': 'Suggestions',
    'search.modelFrom': 'Model from',
    'search.meta': 'Search Metalfabrik products by code, name, material or category, and find blog posts and information pages.',

    'wish.title': 'Wishlist',
    'wish.add': 'Add to wishlist',
    'wish.remove': 'Remove from wishlist',
    'wish.empty': 'Your wishlist is empty. Tap the heart on any product to keep it here.',
    'wish.count': '{n} saved',
    'wish.added': 'Saved to your wishlist',
    'wish.removed': 'Removed from your wishlist',

    'cart.title': 'Quote basket',
    'cart.add': 'Add to quote',
    'cart.added': 'Added to quote basket',
    'cart.empty': 'Your quote basket is empty.',
    'cart.continue': 'Continue shopping',
    'cart.request': 'Request a quote',
    'cart.remove': 'Remove',
    'cart.qty': 'Quantity',
    'cart.qtyDec': 'Decrease quantity',
    'cart.qtyInc': 'Increase quantity',
    'cart.total': 'Indicative total',
    'cart.totalExact': 'Total',
    'cart.unit': 'each',
    'cart.note': 'Prices excl. VAT. No online payment: we confirm the final price, delivery and lead time in a written offer.',
    'cart.items': '{n} items',
    'cart.item1': '1 item',
    'cart.form.title': 'Your details',
    'cart.form.name': 'Full name',
    'cart.form.company': 'Company or municipality (optional)',
    'cart.form.projectRef': 'Project name or tender ref. (optional)',
    'cart.form.projectRefPlaceholder': 'e.g. City park renewal, tender 2026/14',
    'cart.form.regNo': 'Reg. No. / VAT ID (optional)',
    'cart.form.email': 'E-mail',
    'cart.form.delivery': 'Delivery method',
    'cart.form.deliveryShip': 'Delivery',
    'cart.form.deliveryPickup': 'Self pick-up from Olaine warehouse',
    'cart.form.country': 'Country of delivery',
    'cart.form.cityPostal': 'City / postal code (optional)',
    'cart.form.phone': 'Phone (optional)',
    'cart.form.message': 'Project notes (optional)',
    'cart.form.messagePlaceholder': 'RAL colour, wood stain, mounting method, target delivery date…',
    'cart.form.send': 'Send quote request',
    'cart.form.back': 'Back to quote basket',
    'cart.form.required': 'Please fill in this field.',
    'cart.form.emailInvalid': 'Please enter a valid e-mail address.',
    'cart.form.errorSummary': 'Please check the highlighted fields:',
    'cart.done.title': 'Thank you',
    'cart.done.ref': 'Reference',
    'cart.done.text': 'Your quote request for {n} is registered. Our team will reply by e-mail on working days, Mon–Fri 8:00–17:00.',
    'cart.done.projectRef': 'Project',
    'cart.done.print': 'Print / Save PDF',
    'cart.done.csv': 'Download CSV',
    'cart.done.sku': 'SKU',
    'cart.done.product': 'Product',
    'cart.done.options': 'Options',
    'cart.done.qty': 'Qty',
    'cart.done.unitPrice': 'Unit price',
    'cart.done.lineTotal': 'Line total',
    'cart.done.totalExVat': 'Total excl. VAT',
    'cart.done.vatNote': 'Prices exclude VAT and delivery. Applicable VAT and delivery fees are confirmed in our written offer / Proforma Invoice.',
    'cart.done.vat21': 'VAT (21%)',
    'cart.done.totalIncVat': 'Total incl. VAT',
    'cart.done.regNoShort': 'VAT/Reg',
    'cart.done.onRequest': 'On request',
    'cart.done.close': 'Back to the catalogue',
    'cart.status.added': 'Added {name} to quote basket.',
    'cart.status.removed': 'Removed {name} from quote basket.',
    'cart.status.qty': 'Updated quantity of {name} to {qty}.',

    'auth.login': 'Log in',
    'auth.register': 'Register',
    'auth.logout': 'Log out',
    'auth.account': 'My account',
    'auth.title': 'Log in to Metalfabrik',
    'auth.regTitle': 'Create an account',
    'auth.why': '3D files (DWG and other CAD formats) are available to registered users.',
    'auth.email': 'E-mail',
    'auth.password': 'Password',
    'auth.name': 'Full name',
    'auth.company': 'Company',
    'auth.submit': 'Log in',
    'auth.regSubmit': 'Create account',
    'auth.signedIn': 'Signed in as {email}',
    'auth.unlocked': '3D files are now unlocked on product pages.',
    'auth.noAccount': 'No account yet?',
    'auth.haveAccount': 'Already registered?',
    'auth.loggedOut': 'You have logged out.',
    'auth.pwShort': 'At least 6 characters.',
    'auth.forgot': 'Forgot password?',
    'auth.forgotNote': 'Password reset is disabled in this front-end demo. Enter any email and 6+ character password to unlock 3D files.',
    'auth.demoHint': 'Demo preview: enter any e-mail and 6+ character password, or click below to preview unlocked 3D downloads.',
    'auth.demoBtn': 'Preview as demo architect',

    'ui.close': 'Close',
    'ui.loading': 'Loading…',
    'ui.error': 'Something went wrong while loading. Please reload the page.',
    'ui.lang': 'Language',
  },
  lv: {
    'nav.home': 'Sākums',
    'nav.streetFurniture': 'Ielu mēbeles',
    'nav.allCategories': 'Visas kategorijas',
    'nav.blog': 'Blogs',
    'nav.requirements': 'Prasību saraksts',
    'nav.search': 'Meklēt',
    'nav.breadcrumb': 'Navigācijas ceļš',
    'nav.backToCategory': 'Atpakaļ uz: {name}',

    'price.from': 'no',
    'price.exVat': 'bez PVN',
    'price.onRequest': 'Cena pēc pieprasījuma',

    'cat.products': 'Produkti',
    'cat.families': '{n} produktu grupas',
    'cat.family1': '{n} produktu grupa',
    'cat.items': '{n} produkti',
    'cat.item1': '{n} produkts',
    'cat.configs': '{n} konfigurācijas',
    'cat.config1': '{n} konfigurācija',
    'cat.inCategoryCount': '{n} šajā kategorijā',
    'cat.inCategoryCount1': '{n} šajā kategorijā',
    'cat.style': 'Tips',
    'cat.backrest': 'Ar atzveltni',
    'cat.backless': 'Bez atzveltnes',
    'cat.familiesLabel': 'Produktu grupas',
    'cat.categoriesLabel': 'Kategorijas',
    'cat.uniqueLabel': 'Unikāli produkti',
    'cat.categoryLabel': 'Kategorija',
    'cat.readMore': 'Lasīt vairāk',
    'cat.readLess': 'Rādīt mazāk',
    'cat.of': 'no',
    'search.formLabel': 'Meklēt katalogā',
    'search.type.productOne': 'Produkts',
    'cat.fromLabel': 'No, bez PVN',
    'cat.filter': 'Filtrēt',
    'cat.filters': 'Filtri',
    'cat.material': 'Materiāls',
    'cat.type': 'Arī kategorijās',
    'cat.sort': 'Kārtot',
    'cat.sort.featured': 'Ieteiktie',
    'cat.sort.priceAsc': 'Cena: no zemākās',
    'cat.sort.priceDesc': 'Cena: no augstākās',
    'cat.sort.code': 'Produkta kods',
    'cat.clear': 'Notīrīt filtrus',
    'cat.showing': 'Rāda {n} no {total}',
    'cat.empty': 'Neviens produkts neatbilst šiem filtriem.',
    'cat.notFound': 'Šāda kategorija nepastāv.',
    'cat.otherCategories': 'Citas kategorijas',
    'cat.explore': 'Skatīt',
    'cat.view': 'Skatīt produktu',
    'cat.allTitle': 'Ielu mēbeles',
    'cat.allLead': 'Visas kategorijas vienuviet. Mūsu dizaina soli, atkritumu tvertnes, velonovietnes, augu kastes un solārās mēbeles, ražotas Latvijā.',
    'cat.allMeta': 'Visas Metalfabrik Latvijā ražoto ielu mēbeļu kategorijas: soli, velonovietnes, augu kastes, atkritumu tvertnes, solārās mēbeles un citas.',
    'cat.metaFallback': '{name}: mūsu dizaina ielu mēbeles, ražotas Latvijā. Cenas bez PVN, piegāde uz visām Eiropas valstīm.',
    'cat.done': 'Rādīt rezultātus',
    'cat.close': 'Aizvērt',

    'mat.steel': 'Tērauds / oglekļa tērauds',
    'mat.pine': 'Priede',
    'mat.tropical': 'Tropu koks',
    'mat.corten': 'Corten tērauds',
    'mat.stainless': 'Nerūsējošais tērauds',
    'mat.aluminium': 'Alumīnijs',
    'mat.wood': 'Koks',
    'mat.concrete': 'Betons',
    'mat.solar': 'Saules enerģija',

    'search.label': 'Meklēt produktus, kodus un lapas',
    'search.placeholder': 'Meklēt pēc nosaukuma, koda vai materiāla',
    'search.submit': 'Meklēt',
    'search.clear': 'Notīrīt meklēšanu',
    'search.title': 'Meklēšana',
    'search.resultsFor': 'Rezultāti: „{q}”',
    'search.count': '{n} rezultāti',
    'search.count1': '{n} rezultāts',
    'search.none': 'Nekas netika atrasts: „{q}”.',
    'search.noneHint': 'Mēģiniet produkta kodu, piemēram, 11221, kategoriju, piemēram, soli, vai materiālu, piemēram, Corten.',
    'search.startHint': 'Ievadiet produkta kodu (11210.SOLAR), nosaukumu, materiālu vai kategoriju.',
    'search.seeAll': 'Visi rezultāti ({n})',
    'search.seeAll1': 'Skatīt {n} rezultātu',
    'search.browseCategories': 'Pārlūkot kategorijas',
    'search.contactUs': 'Sazināties ar mums',
    'search.loading': 'Meklē…',
    'search.all': 'Visi',
    'search.type.product': 'Produkti',
    'search.type.category': 'Kategorijas',
    'search.type.categoryOne': 'Kategorija',
    'search.type.blog': 'Blogs',
    'search.type.blogOne': 'Raksts',
    'search.type.page': 'Lapas',
    'search.type.pageOne': 'Lapa',
    'search.type.landing': 'Lapas',
    'search.popular': 'Populāri meklējumi',
    'search.matchedCode': 'Kods {code}',
    'search.inCategory': 'kategorijā {name}',
    'search.suggestions': 'Ieteikumi',
    'search.modelFrom': 'Modelis no',
    'search.meta': 'Meklējiet Metalfabrik produktus pēc koda, nosaukuma, materiāla vai kategorijas, kā arī rakstus un informatīvās lapas.',

    'wish.title': 'Vēlmju saraksts',
    'wish.add': 'Pievienot vēlmju sarakstam',
    'wish.remove': 'Noņemt no vēlmju saraksta',
    'wish.empty': 'Vēlmju saraksts ir tukšs. Atzīmējiet sirsniņu pie jebkura produkta, lai to saglabātu.',
    'wish.count': 'Saglabāti: {n}',
    'wish.added': 'Saglabāts vēlmju sarakstā',
    'wish.removed': 'Noņemts no vēlmju saraksta',

    'cart.title': 'Pieprasījuma grozs',
    'cart.add': 'Pievienot piedāvājumam',
    'cart.added': 'Pievienots pieprasījuma grozam',
    'cart.empty': 'Pieprasījuma grozs ir tukšs.',
    'cart.continue': 'Turpināt iepirkties',
    'cart.request': 'Pieprasīt cenu piedāvājumu',
    'cart.remove': 'Noņemt',
    'cart.qty': 'Daudzums',
    'cart.qtyDec': 'Samazināt daudzumu',
    'cart.qtyInc': 'Palielināt daudzumu',
    'cart.total': 'Orientējošā summa',
    'cart.totalExact': 'Kopā',
    'cart.unit': '/ gab.',
    'cart.note': 'Cenas bez PVN. Tiešsaistes maksājumu nav: galīgo cenu, piegādi un izgatavošanas laiku apstiprinām rakstiskā piedāvājumā.',
    'cart.items': '{n} produkti',
    'cart.item1': '{n} produkts',
    'cart.form.title': 'Jūsu dati',
    'cart.form.name': 'Vārds, uzvārds',
    'cart.form.company': 'Uzņēmums vai pašvaldība (neobligāti)',
    'cart.form.projectRef': 'Projekta vai iepirkuma nosaukums (neobligāti)',
    'cart.form.projectRefPlaceholder': 'piem., pilsētas parks, 2026/14',
    'cart.form.regNo': 'Reģ. Nr. / PVN Nr. (neobligāti)',
    'cart.form.email': 'E-pasts',
    'cart.form.delivery': 'Piegādes veids',
    'cart.form.deliveryShip': 'Piegāde',
    'cart.form.deliveryPickup': 'Saņemšana Olaines noliktavā',
    'cart.form.country': 'Piegādes valsts',
    'cart.form.cityPostal': 'Pilsēta / pasta indekss (neobligāti)',
    'cart.form.phone': 'Tālrunis (neobligāti)',
    'cart.form.message': 'Piezīmes par projektu (neobligāti)',
    'cart.form.messagePlaceholder': 'RAL krāsa, koka tonis, stiprinājuma veids, vēlamais piegādes termiņš…',
    'cart.form.send': 'Nosūtīt pieprasījumu',
    'cart.form.back': 'Atpakaļ uz grozu',
    'cart.form.required': 'Lūdzu, aizpildiet šo lauku.',
    'cart.form.emailInvalid': 'Lūdzu, ievadiet derīgu e-pasta adresi.',
    'cart.form.errorSummary': 'Lūdzu, pārbaudiet iezīmētos laukus:',
    'cart.done.title': 'Paldies',
    'cart.done.ref': 'Atsauces Nr.',
    'cart.done.text': 'Jūsu cenu pieprasījums ({n}) ir reģistrēts. Atbildēsim pa e-pastu darba dienās, P–Pk 8:00–17:00.',
    'cart.done.projectRef': 'Projekts',
    'cart.done.print': 'Drukāt / saglabāt PDF',
    'cart.done.csv': 'Lejupielādēt CSV',
    'cart.done.sku': 'Kods',
    'cart.done.product': 'Produkts',
    'cart.done.options': 'Parametri',
    'cart.done.qty': 'Daudz.',
    'cart.done.unitPrice': 'Cena / gab.',
    'cart.done.lineTotal': 'Summa',
    'cart.done.totalExVat': 'Kopā bez PVN',
    'cart.done.vatNote': 'Cenas norādītas bez PVN un piegādes. Piemērojamais PVN un piegādes izmaksas tiks apstiprinātas rakstiskā piedāvājumā / priekšapmaksas rēķinā.',
    'cart.done.vat21': 'PVN (21%)',
    'cart.done.totalIncVat': 'Kopā ar PVN',
    'cart.done.regNoShort': 'Reģ. / PVN Nr.',
    'cart.done.onRequest': 'Pēc pieprasījuma',
    'cart.done.close': 'Atpakaļ uz katalogu',
    'cart.status.added': 'Pievienots pieprasījuma grozam: {name}.',
    'cart.status.removed': 'Noņemts no pieprasījuma groza: {name}.',
    'cart.status.qty': 'Atjaunināts daudzums produktam {name}: {qty}.',

    'auth.login': 'Pieslēgties',
    'auth.register': 'Reģistrēties',
    'auth.logout': 'Izrakstīties',
    'auth.account': 'Mans konts',
    'auth.title': 'Pieslēgties Metalfabrik',
    'auth.regTitle': 'Izveidot kontu',
    'auth.why': '3D faili (DWG un citi CAD formāti) ir pieejami reģistrētiem lietotājiem.',
    'auth.email': 'E-pasts',
    'auth.password': 'Parole',
    'auth.name': 'Vārds, uzvārds',
    'auth.company': 'Uzņēmums',
    'auth.submit': 'Pieslēgties',
    'auth.regSubmit': 'Izveidot kontu',
    'auth.signedIn': 'Pieslēdzāties kā {email}',
    'auth.unlocked': '3D faili tagad ir pieejami produktu lapās.',
    'auth.noAccount': 'Vēl nav konta?',
    'auth.haveAccount': 'Jau ir konts?',
    'auth.loggedOut': 'Izrakstījāties no konta.',
    'auth.pwShort': 'Vismaz 6 rakstzīmes.',
    'auth.forgot': 'Aizmirsāt paroli?',
    'auth.forgotNote': 'Paroles atiestatīšana šajā demo versijā ir atspējota. Ievadiet jebkuru e-pastu un vismaz 6 rakstzīmju paroli, lai atbloķētu 3D failus.',
    'auth.demoHint': 'Demo priekšskatījums: ievadiet jebkuru e-pastu un paroli (6+ rakstzīmes) vai izmantojiet pogu zemāk, lai izmēģinātu 3D failu piekļuvi.',
    'auth.demoBtn': 'Izmēģināt kā demo lietotājs',

    'ui.close': 'Aizvērt',
    'ui.loading': 'Ielādē…',
    'ui.error': 'Ielādes kļūda. Lūdzu, pārlādējiet lapu.',
    'ui.lang': 'Valoda',
  },
};

function readStored() {
  try { return localStorage.getItem(STORE_KEY) || localStorage.getItem('mf_lang'); } catch (e) { return null; }
}
function detect() {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q && LANGS.includes(q)) { try { localStorage.setItem(STORE_KEY, q); } catch (e) {} return q; }
  } catch (e) {}
  const s = readStored();
  return LANGS.includes(s) ? s : 'en';
}

let current = detect();
const listeners = new Set();

export function lang() { return current; }

export function t(key, vars) {
  let s = (dict[current] && dict[current][key]) ?? dict.en[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return s;
}

/** Plural helper for keys that have a "...1" singular twin (cat.items / cat.item1). */
export function tn(key, key1, n) {
  // Latvian: singular for 1, 21, 31 … (not 11); English: only for 1
  const one = current === 'lv' ? (n % 10 === 1 && n % 100 !== 11) : n === 1;
  return one ? t(key1, { n }) : t(key, { n });
}

export function tr(field) {
  if (field == null) return '';
  if (typeof field === 'string' || typeof field === 'number') return String(field);
  return field[current] || field.en || Object.values(field).find(Boolean) || '';
}

export function register(more) {
  for (const l of Object.keys(more || {})) dict[l] = Object.assign(dict[l] || {}, more[l]);
  apply(document);
}

export function apply(root) {
  root = root || document;
  if (!root.querySelectorAll) return;
  root.querySelectorAll('[data-i18n]').forEach((el) => { const v = t(el.getAttribute('data-i18n')); if (el.textContent !== v) el.textContent = v; });
  root.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    el.getAttribute('data-i18n-attr').split(';').forEach((pair) => {
      const [attr, key] = pair.split(':').map((x) => x && x.trim());
      if (attr && key) { const v = t(key); if (el.getAttribute(attr) !== v) el.setAttribute(attr, v); }
    });
  });
  root.querySelectorAll('[data-en][data-lv]').forEach((el) => { const v = el.getAttribute('data-' + current) || el.getAttribute('data-en'); if (el.textContent !== v) el.textContent = v; });
  root.querySelectorAll('button[data-lang], a[data-lang]').forEach((el) => {
    const on = el.getAttribute('data-lang') === current;
    el.setAttribute('aria-pressed', on ? 'true' : 'false');
    el.classList.toggle('is-active', on);
  });
}

export function setLang(l) {
  if (!LANGS.includes(l) || l === current) return;
  current = l;
  try { localStorage.setItem(STORE_KEY, l); } catch (e) {}
  document.documentElement.lang = l;
  // sync ?lang=lv in the address bar across all pages (remove when EN)
  try {
    const u = new URL(location.href);
    if (l === 'lv') u.searchParams.set('lang', 'lv');
    else u.searchParams.delete('lang');
    history.replaceState(history.state, '', u);
  } catch (e) {}
  apply(document);
  syncSeoLinks();
  listeners.forEach((fn) => { try { fn(l); } catch (e) { console.warn(e); } });
  document.dispatchEvent(new CustomEvent('mf:lang', { detail: { lang: l, source: 'i18n' }, bubbles: true }));
}

export function onLang(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function price(n) {
  if (n == null || isNaN(n)) return '';
  const num = Number(n);
  const whole = Math.round(num * 100) % 100 === 0;
  const [i, d] = Math.abs(num).toFixed(whole ? 0 : 2).split('.');
  if (current === 'lv') {
    return (num < 0 ? '−' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + (d ? ',' + d : '') + '\u00a0€';
  }
  return (num < 0 ? '-' : '') + '€' + i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (d ? '.' + d : '');
}

export function siteUrl(path) { return new URL(path || '', SITE_ROOT).href; }

const jsonCache = new Map();
export function getJSON(name) {
  if (!jsonCache.has(name) && name === 'categories' && window.__mfCats) jsonCache.set(name, window.__mfCats); // fetched by an inline bootstrap
  if (!jsonCache.has(name)) {
    const file = name.endsWith('.json') ? name : name + '.json';
    const path = file.includes('/') ? file : 'data/' + file; // 'products' → data/products.json, 'content/pages' → content/pages.json
    jsonCache.set(name, fetch(new URL(path, SITE_ROOT))
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null));
  }
  return jsonCache.get(name);
}

/** products.json, falling back to products.sample.json while the full data is being built. */
export async function getProducts() {
  const full = await getJSON('products');
  if (Array.isArray(full) && full.length) return full;
  const sample = await getJSON('products.sample');
  return Array.isArray(sample) ? sample : (sample && sample.products) || [];
}

/** what a shared link shows: the title and the description of the page and its picture */
export function socialMeta(image) {
  const md = document.querySelector('meta[name="description"]');
  const put = (by, name, content) => {
    if (!content) return;
    let el = document.head.querySelector(`meta[${by}="${name}"]`);
    if (!el) { el = document.createElement('meta'); el.setAttribute(by, name); document.head.appendChild(el); }
    el.setAttribute('content', content);
  };
  put('property', 'og:type', 'website');
  put('property', 'og:site_name', 'Metalfabrik');
  put('property', 'og:title', document.title);
  put('property', 'og:description', md && md.content);
  put('property', 'og:image', siteUrl(image || 'assets/img/site/ph-solar-6-1600.webp'));
  put('name', 'twitter:card', 'summary_large_image');
}

function syncSeoLinks() {
  try {
    const file = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    if (file === 'search.html' || file === 'requirements.html' || /admin-demo/i.test(location.pathname)) return;
    const u = new URL(location.href);
    ['from', 'm', 't', 'sort', 'st', 'sku', 'preview', 'blog'].forEach((k) => u.searchParams.delete(k));
    const enU = new URL(u.href); enU.searchParams.delete('lang');
    const lvU = new URL(u.href); lvU.searchParams.set('lang', 'lv');
    const canU = current === 'lv' ? lvU : enU;
    const upsert = (sel, attrs) => {
      let el = document.head.querySelector(sel);
      if (!el) { el = document.createElement('link'); document.head.appendChild(el); }
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    };
    upsert('link[rel="canonical"]', { rel: 'canonical', href: canU.href });
    upsert('link[rel="alternate"][hreflang="en"]', { rel: 'alternate', hreflang: 'en', href: enU.href });
    upsert('link[rel="alternate"][hreflang="lv"]', { rel: 'alternate', hreflang: 'lv', href: lvU.href });
    upsert('link[rel="alternate"][hreflang="x-default"]', { rel: 'alternate', hreflang: 'x-default', href: enU.href });
  } catch (e) {}
}

// --- boot -------------------------------------------------------------------
document.documentElement.lang = current;
syncSeoLinks();
// layout.js may fire 'mf:lang' on window after switching on its own
window.addEventListener('mf:lang', (e) => {
  const l = e.detail && e.detail.lang;
  if (e.detail && e.detail.source === 'i18n') return;
  if (l && l !== current) setLang(l);
});
document.addEventListener('click', (e) => {
  const el = e.target.closest && e.target.closest('button[data-lang], a[data-lang]');
  if (!el) return;
  e.preventDefault();
  setLang(el.getAttribute('data-lang'));
});
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => apply(document));
else apply(document);

const api = { LANGS, lang, t, tn, tr, register, apply, setLang, onLang, price, siteUrl, getJSON, getProducts };
window.MF = window.MF || {};
window.MF.i18n = api;
export default api;
