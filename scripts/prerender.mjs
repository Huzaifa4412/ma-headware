// Runs after `vite build`. The storefront renders in the browser, so WhatsApp,
// Instagram and Facebook link previews only ever see the <head> of the HTML file.
// This writes one HTML file per page with that page's title, description and
// share image, so a shared product link shows the product. The page body is the
// normal app, which still renders live data from Sanity in the browser.
//
// Products added in Studio after a deploy still work (vercel.json sends them to
// app-shell.html); they get their own preview once the site is deployed again.
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import project from '../sanity-project.json' with {type: 'json'};
import {
  INFO_PAGE_SEO,
  NOT_FOUND_SEO,
  SHOP_SEO,
  collectionSeo,
  productSeo,
  resolveSeo,
  shareImageURL,
} from '../src/lib/seo.js';

// Vercel sets VERCEL_PROJECT_PRODUCTION_URL (no scheme) to the shortest custom
// domain, or the .vercel.app one, so share links follow a custom domain once added.
const FALLBACK_ORIGIN = 'https://ma-headware-iota.vercel.app';
const origin = (
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : FALLBACK_ORIGIN)
).replace(/\/+$/, '');

process.env.SANITY_PROJECT_ID ||= project.projectId;
const {getCatalog} = await import('../server/catalog.mjs');

const dist = new URL('../dist/', import.meta.url);
const template = await readFile(new URL('index.html', dist), 'utf8');
const SEO_BLOCK = /<!-- seo:start[\s\S]*?<!-- seo:end -->/;
if (!SEO_BLOCK.test(template)) throw new Error('dist/index.html has no <!-- seo:start --> … <!-- seo:end --> block');

const attr = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const SAFE_SEGMENT = /^[a-z0-9][a-z0-9_-]*$/i;

// `path: null` leaves out og:url and the canonical link: the page is served
// for more than one URL, and the app adds the right ones in the browser.
function headFor(path, seo, defaults, {noIndex = false, jsonLd = null} = {}) {
  const meta = resolveSeo(seo, defaults);
  const url = path === null ? null : origin + path;
  const lines = [
    '<title>' + attr(meta.title) + '</title>',
    '<meta name="description" content="' + attr(meta.description) + '">',
    '<meta property="og:site_name" content="MA Headware">',
    '<meta property="og:type" content="' + (jsonLd ? 'product' : 'website') + '">',
    '<meta property="og:title" content="' + attr(meta.title) + '">',
    '<meta property="og:description" content="' + attr(meta.description) + '">',
    '<meta property="og:image" content="' + attr(shareImageURL(meta.image, origin)) + '">',
    '<meta property="og:image:alt" content="' + attr(meta.imageAlt) + '">',
    ...(url ? ['<meta property="og:url" content="' + attr(url) + '">', '<link rel="canonical" href="' + attr(url) + '">'] : []),
    '<meta name="twitter:card" content="summary_large_image">',
  ];
  if (noIndex || meta.noIndex) lines.push('<meta name="robots" content="noindex, nofollow">');
  if (jsonLd) {
    // `<` is escaped so text from Studio cannot close the script tag.
    lines.push('<script type="application/ld+json">' + JSON.stringify(jsonLd).replace(/</g, '\\u003c') + '</script>');
  }
  return '<!-- seo:start -->\n  ' + lines.join('\n  ') + '\n  <!-- seo:end -->';
}

function productJsonLd(p) {
  const soldOut = p.stockStatus === 'sold-out' || p.stockQuantity === 0;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name + (p.colour ? ' — ' + p.colour : ''),
    sku: p.sku || undefined,
    description: p.description || undefined,
    image: p.image ? [shareImageURL(p.image, origin)] : undefined,
    brand: {'@type': 'Brand', name: 'MA Headware'},
    offers: Number.isInteger(p.price)
      ? {
          '@type': 'Offer',
          url: origin + '/products/' + p.slug,
          priceCurrency: 'PKR',
          price: p.price,
          availability: soldOut ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
        }
      : undefined,
  };
}

async function writePage(file, html) {
  const target = new URL(file, dist);
  await mkdir(new URL('.', target), {recursive: true});
  await writeFile(target, html);
}

const catalog = await getCatalog({fresh: true});
const defaults = catalog.settings?.defaultSeo;
const render = (path, seo, options) => template.replace(SEO_BLOCK, headFor(path, seo, defaults, options));

const pages = [
  ['index.html', render('/', null)],
  // vercel.json sends pages that have no file of their own here (e.g. a product
  // added in Studio after the last deploy). Unlike index.html it does not claim
  // to be the home page, so search engines don't treat those pages as copies of it.
  ['app-shell.html', render(null, null)],
  ['404.html', render(null, NOT_FOUND_SEO, {noIndex: true})],
  ['shop.html', render('/shop', SHOP_SEO)],
  ...Object.entries(INFO_PAGE_SEO).map(([path, seo]) => [path.slice(1) + '.html', render(path, seo)]),
];

if (catalog.source === 'sanity') {
  for (const col of catalog.collections) {
    if (SAFE_SEGMENT.test(col.key || '')) {
      pages.push(['collections/' + col.key + '.html', render('/collections/' + col.key, collectionSeo(col))]);
    }
  }
  for (const p of catalog.products) {
    if (SAFE_SEGMENT.test(p.slug || '')) {
      pages.push([
        'products/' + p.slug + '.html',
        render('/products/' + p.slug, productSeo(p), {jsonLd: productJsonLd(p)}),
      ]);
    }
  }
} else {
  console.warn('prerender: Sanity was unreachable, so product and collection pages use the default preview.');
}

for (const [file, html] of pages) await writePage(file, html);
console.log('prerender: wrote ' + pages.length + ' pages for ' + origin);
