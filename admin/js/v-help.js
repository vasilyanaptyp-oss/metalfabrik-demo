/* Help: the five most common tasks, step by step, each with a button that opens the right screen. */
import { icon, can } from './core.js';

const TASKS = [
  { t: 'Write a blog post', f: 'About once a quarter', href: '#/blog/new', go: 'Write a post', steps: ['Blog → New post (or the “New blog post” button above the product list).', 'Write the title in EN and, if you have it, in LV. The URL is made from the title.', 'Choose a cover photo: one of your photos or upload one from the computer.', 'Write the text. Use H for subheadings; links open in a new tab by default. Switch EN / LV above the text.', 'Set the date, choose Published and press Save (or Ctrl+S). Preview shows the post before it goes live.'] },
  { t: 'Add a new product', f: 'A few times a year', href: '#/product/new', go: 'Add a product', steps: ['Products → Add product.', 'Enter the name, SKU and price. The product stays a draft until you publish it.', 'Choose a category and a family. A new configuration of an existing product goes into that product’s family; set its short label (e.g. “Solar”).', 'Add photos: the 1st is the main photo, the 2nd shows on hover, the rest form the gallery. Drag to reorder.', 'Add options. For a product in several versions tick “Used for variations”, give the values a SKU suffix and press Create variations.', 'Add the description, downloads and related products, then switch to Published and Save.'] },
  { t: 'Add gallery or project photos', f: 'A few times a year', href: '#/home', go: 'Open the home gallery', steps: ['For the home page gallery: Home page → Gallery → Add photos. Drag to reorder, the eye button hides a photo.', 'For installations of one product: open the product → Project photos → Upload photos.', 'Photos are converted to WebP and compressed automatically; you can upload JPG or PNG straight from the camera or phone.', 'Changes are on the site as soon as you save.'] },
  { t: 'Update prices', f: 'Once a year', screen: 'prices', href: '#/prices', go: 'Update prices', steps: ['Prices → By percentage: choose all products, one category or one family, and the percentage.', 'Press Preview changes and check the old → new prices.', 'Press Apply. Variation prices change by the same percentage.', 'Or: download the price template, change the prices in Excel, save it and upload the file (XLSX or CSV) in the “Upload a price file” tab.'] },
  { t: 'Change a product’s photo, text or translation', f: 'Any time', href: '#/products', go: 'Find a product', steps: ['Type the SKU or name in the search at the top (press / to jump there).', 'Change what you need: photos (drag to reorder), price, description.', 'For Latvian, switch the editor to LV: only translatable fields can be edited; synced fields are shared by both languages. The Translations section (and the Translations screen) shows what is still missing.', 'Press Save, then View on site.'] },
];
export async function render(view) {
  view.innerHTML = `
    <div class="ph"><div><h1 class="ph__title">Help</h1><p class="ph__sub">The tasks you do most often, step by step. Every screen saves with one button and shows a link to the result on the site.</p></div></div>
    <div class="help">${TASKS.filter((x) => !x.screen || can(x.screen)).map((x, i) => `<section class="panel"><div class="panel__head"><h2 class="panel__title">${i + 1}. ${x.t}</h2><span class="freq">${x.f}</span></div>
      <div class="panel__body"><ol class="steps">${x.steps.map((s) => `<li><span>${s}</span></li>`).join('')}</ol><a class="btn btn--arrow" href="${x.href}">${x.go}</a></div></section>`).join('')}
      <section class="panel"><div class="panel__head"><h2 class="panel__title">Good to know</h2></div><div class="panel__body">
        <ul class="steps">
          <li><span><span class="kbd">/</span> jumps to search · <span class="kbd">Ctrl</span> <span class="kbd">S</span> saves · <span class="kbd">Esc</span> closes a window.</span></li>
          <li><span>Deleting shows an <b>Undo</b> button for a few seconds.</span></li>
          <li><span>Every save of a product keeps a version. Open the product and press <b>Version history</b> to compare versions or bring one back.</span></li>
          <li><span>A product without a category and a family cannot be published: the admin tells you what is missing.</span></li>
          <li><span>How the catalogue is structured (families, configurations, palettes, downloads): <a href="../admin-demo/" target="_blank" rel="noopener">catalogue structure explained</a>.</span></li>
          <li><span><b>Reset demo</b> in the menu at the top right brings back the original catalogue.</span></li>
        </ul></div></section></div>`;
  return null;
}
