import {getCatalog, getProductBySlug} from '../server/catalog.mjs';
import {
  money,
  escapeHTML as e,
  icon,
  safeURL,
  whatsappURL,
  imageURL, canBuy, srcsetAttr,
  normalizeGallery,
  photo,
  stockBadge,
  priceBlock,
  formatCountdown,
  portableText,
  productCard,
} from './lib/ui.js';
import {
  captureProductFlip,
  cleanupRouteMotion,
  initRouteMotion,
  animateDialogOpen,
  animateHeroLookSwap,
  initHeaderScrollState,
} from './lib/motion.js';
import {
  SITE_ORIGIN, INFO_PAGE_SEO,
  SHOP_SEO,
  NOT_FOUND_SEO,
  collectionSeo,
  productSeo,
  resolveSeo,
  shareImageURL,
} from './lib/seo.js';
import {clampQuantity, formatPhone, orderLink, pageMessage, sizingLink} from './lib/whatsapp.js';

import {setupCheckout} from './lib/checkout.js';

import {answers, guide, schemaFor} from './lib/discovery.js';

const $ = (selector) => document.querySelector(selector);
const PDP_IMAGE_SIZES = '(max-width: 900px) 100vw, 60vw';
const WIDE_IMAGE_SIZES = '(max-width: 900px) 100vw, 50vw';

let catalog;
let toastTimer;
let countdownTimer;
let previousFocus;
let routeVersion = 0;
let shopFilter = 'all';
let sort = 'featured';
let currentPdp = null;
let pdpQuantity = 1;
let activeHeroLook = 0;

const product = (id) =>
  catalog?.products.find((p) => p.id === id) || (currentPdp?.product?.id === id ? currentPdp.product : undefined);

function notify(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  $('#toast').classList.add('visible');
  toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 3200);
}

function openDialog(dialog) {
  previousFocus = document.activeElement;
  document.querySelector('dialog[open]')?.close();
  dialog.showModal();
  animateDialogOpen(dialog, dialog.id === 'cart' ? 'drawer' : 'palette');
}

const pageHeading = (tag, title, copy = '') =>
  '<div class="page-heading">' +
  (tag ? '<p class="atelier-tag">' + tag + '</p>' : '') +
  '<h1>' +
  title +
  '</h1>' +
  (copy ? '<p>' + copy + '</p>' : '') +
  '</div>';

function velvetShowcaseCard(p) {
  const swatch = /^#[0-9a-f]{6}$/i.test(p.hex) ? p.hex : '#5B1924';
  const secondary = p.gallery?.[1];
  const soldOut = p.stockStatus === 'sold-out' || p.stockQuantity === 0;
  const urgencyText = !soldOut && p.urgency?.enabled && p.urgency?.badgeText ? p.urgency.badgeText : '';
  return (
    '<article class="velvet-card" data-reveal>' +
    '<a class="velvet-card-media" href="/products/' +
    e(p.slug) +
    '" data-link data-flip-id="product-' +
    e(p.slug) +
    '">' +
    photo(p, {className: 'velvet-photo-primary', sizes: WIDE_IMAGE_SIZES}) +
    (secondary ? photo(p, {image: secondary, crop: null, className: 'velvet-photo-hover', sizes: WIDE_IMAGE_SIZES}) : '') +
    '<span class="velvet-card-pill">' +
    e(p.badge || 'Premium Velvet') +
    '</span>' +
    '<span class="velvet-card-arrow" aria-hidden="true">' +
    icon('diagonal') +
    '</span>' +
    '</a>' +
    '<div class="velvet-card-body">' +
    '<div><div class="velvet-card-meta-row"><span class="velvet-card-eyebrow"><span class="colour-dot" style="--swatch:' +
    e(swatch) +
    '"></span> ' +
    e(p.colour) +
    '</span>' +
    (urgencyText ? '<span class="velvet-urgency-pill">' + e(urgencyText) + '</span>' : '') +
    '</div>' +
    '<h3><a href="/products/' +
    e(p.slug) +
    '" data-link>' +
    e(p.name) +
    '</a></h3>' +
    '<p>' +
    e(p.subtitle || p.description) +
    '</p></div>' +
    '<div class="velvet-card-footer">' +
    '<strong>' +
    priceBlock(p) +
    '</strong>' +
    (canBuy(p) ? '<button class="text-link velvet-card-link" data-add="' + e(p.id) + '">+ Add to cart</button>' :
    '<a class="text-link velvet-card-link" href="/products/' +
    e(p.slug) +
    '" data-link>Explore edition</a>') +
    '</div></div></article>'
  );
}

function getHeroLooks() {
  const royale = catalog.products.find((p) => p.id === 'velvet-maroon');
  const mocha = catalog.products.find((p) => p.id === 'velvet-camel');
  return [
    {
      tabLabel: 'Burgundy',
      tag: 'Edition 01 — Plush Velvet',
      title: royale?.name || 'MA Royale Burgundy',
      meta: 'Black × Burgundy · Metallic gold MA stitch',
      caption: 'Black velvet front crown paired with deep burgundy panels and raised metallic gold embroidery.',
      href: '/products/' + (royale?.slug || 'ma-royale-burgundy'),
      flipSlug: royale?.slug || 'ma-royale-burgundy',
      stageImage: '/images/velvet-maroon-lifestyle-1280.webp',
      stageAlt: 'MA Royale Burgundy velvet cap worn in darkroom lookbook',
      insetImage: '/images/velvet-maroon-original-960.webp',
      insetAlt: 'MA Royale Burgundy studio detail',
      ctaLabel: 'Shop this cap',
    },
    {
      tabLabel: 'Mocha',
      tag: 'Edition 02 — Velvet Atelier',
      title: mocha?.name || 'MA Mocha Luxe',
      meta: 'Sand × Mocha · Raised black MA stitch',
      caption: 'Champagne sand velvet crown paired with warm mocha-brown visor and side panels.',
      href: '/products/' + (mocha?.slug || 'ma-mocha-luxe'),
      flipSlug: mocha?.slug || 'ma-mocha-luxe',
      stageImage: '/images/new-collection-1-960.webp',
      stageAlt: 'MA Mocha Luxe lookbook campaign portrait',
      insetImage: '/images/velvet-sand-studio-960.webp',
      insetAlt: 'MA Mocha Luxe studio cut',
      ctaLabel: 'Shop this cap',
    },
    {
      tabLabel: 'Signature',
      tag: 'Edition 03 — Cotton Twill',
      title: 'The Signature Collection',
      meta: 'Midnight, Monochrome, Sandstone & Forest Edge',
      caption: 'Four original two-tone cotton twill silhouettes shaped for effortless everyday rotation.',
      href: '/collections/signature',
      flipSlug: '',
      stageImage: '/images/new-collection-4-960.webp',
      stageAlt: 'The Signature Collection four two-tone caps',
      insetImage: '/images/new-collection-3-960.webp',
      insetAlt: 'Signature cap styled for everyday wear',
      ctaLabel: 'View originals',
    },
  ];
}

function home() {
  const looks = getHeroLooks();
  const idx = activeHeroLook >= 0 && activeHeroLook < looks.length ? activeHeroLook : 0;
  const look = looks[idx];
  const velvets = catalog.products.filter((p) => p.collection === 'velvet');
  const classics = catalog.products.filter((p) => p.collection === 'signature');
  const promotion = catalog.settings.activePromotion;
  const tickerItems = [
    'Plush Velvet Edition',
    'MA Royale Burgundy & MA Mocha Luxe',
    'Signature Cotton Twill',
    'Raised 3D MA Embroidery',
    'Adjustable 54–61 cm Fit',
    'Cash on Delivery Nationwide',
  ];
  const tickerGroup = (hidden = false) =>
    '<div class="ticker-group"' +
    (hidden ? ' aria-hidden="true"' : '') +
    '>' +
    tickerItems
      .map((label) => '<span class="ticker-item"><span class="ticker-dot"></span>' + e(label) + '</span>')
      .join('') +
    '</div>';

  return (
    '<section class="hero" data-look="' + idx + '">' +
    '<div class="hero-editorial">' +
    '<div class="hero-editorial-top">' +
    '<p class="atelier-tag atelier-tag--gold" id="hero-look-tag"><span class="atelier-rule"></span>' +
    e(look.tag) +
    '</p>' +
    '<div class="hero-switcher" role="group" aria-label="Featured looks">' +
    looks
      .map(
        (item, i) =>
          '<button type="button" class="hero-look-tab' +
          (i === idx ? ' is-active' : '') +
          '" data-hero-look="' +
          i +
          '" aria-pressed="' +
          (i === idx) +
          '">' +
          e(item.tabLabel) +
          '</button>',
      )
      .join('') +
    '</div>' +
    '</div>' +
    '<h1>' +
    '<span class="hero-title-mask"><span class="hero-title-line">Wear your </span></span>' +
    '<span class="hero-title-mask"><span class="hero-title-line hero-title-line--gold">statement.</span></span>' +
    '</h1>' +
    '<p class="hero-lead" id="hero-look-caption">' +
    e(look.caption) +
    '</p>' +
    '<div class="hero-cta-row">' +
    '<a class="button light" id="hero-primary-cta" href="' +
    e(look.href) +
    '" data-link>' +
    e(look.ctaLabel) +
    ' ' +
    icon('arrow') +
    '</a>' +
    '<a class="text-link hero-all-link" href="/shop" data-link>Shop all caps</a>' +
    '</div>' +
    '</div>' +
    '<div class="hero-stage">' +
    '<a class="hero-stage-frame" id="hero-stage-link" href="' +
    e(look.href) +
    '" data-link' +
    (look.flipSlug ? ' data-flip-id="product-' + e(look.flipSlug) + '"' : '') +
    '>' +
    '<picture><source id="hero-mobile" media="(max-width: 640px)" srcset="' +
    e(idx === 0 ? '/images/velvet-maroon-lifestyle-640.webp' : look.stageImage) + '">' +
    '<img id="hero-stage-img" class="hero-stage-img" src="' +
    e(look.stageImage) +
    '" alt="' +
    e(look.stageAlt) +
    '" fetchpriority="high" data-hero-swap></picture>' +
    '</a>' +
    '<a class="hero-secondary-card" id="hero-secondary-link" href="' +
    e(look.href) +
    '" data-link>' +
    '<img id="hero-secondary-img" src="' +
    e(look.insetImage) +
    '" alt="' +
    e(look.insetAlt) +
    '" loading="eager" data-hero-swap>' +
    '<span><small id="hero-secondary-tag">' +
    e(look.tag) +
    '</small><strong id="hero-secondary-title">' +
    e(look.title) +
    '</strong><span id="hero-secondary-meta">' +
    e(look.meta) +
    '</span></span>' +
    '</a>' +
    '</div>' +
    '<div class="hero-rail">' +
    '<div class="hero-rail-specs">' +
    (promotion?.enabled
      ? '<span class="hero-promo-pill">' +
        e(promotion.label || 'Limited offer') +
        '</span>'
      : '') +
    '<span>Plush Velvet &amp; Cotton Twill</span><span>54–61 cm adjustable</span></div>' +
    '<a class="text-link hero-rail-link" href="' +
    (promotion?.enabled ? '/shop' : '/collections/velvet') +
    '" data-link>' +
    e(promotion?.enabled ? promotion.ctaLabel || 'Shop caps' : 'Explore the Velvet Edition') +
    '</a>' +
    '</div>' +
    '</section>' +
    '<div class="ticker" aria-label="Craftsmanship highlights"><div class="ticker-track">' +
    tickerGroup(false) +
    tickerGroup(true) +
    '</div></div>' +
    (velvets.length
      ? '<section class="section velvet-showcase"><div class="section-heading velvet-heading"><div><p class="atelier-tag atelier-tag--gold"><span class="atelier-rule"></span>Premium Edition — Velvet</p><h2>Plush velvet.<br><span>Elevated</span> presence.</h2></div><div class="velvet-heading-side"><p>Meet MA Royale Burgundy and MA Mocha Luxe — two rich velvet colourways crafted with raised metallic gold and obsidian MA embroidery.</p><a class="text-link velvet-link" href="/collections/velvet" data-link>Explore the Velvet Edition</a></div></div><div class="velvet-grid">' +
        velvets.map(velvetShowcaseCard).join('') +
        '</div></section>'
      : '') +
    '<section class="section collection-intro"><div class="section-heading"><div><p class="atelier-tag">Two material studies</p><h2>Find your texture.</h2></div><a class="text-link" href="/shop" data-link>Shop all caps</a></div>' +
    '<div class="collection-bento">' +
    '<a class="collection-tile collection-tile--featured collection-tile--premium" href="/collections/velvet" data-link data-reveal><img src="/images/velvet-maroon-original-960.webp" alt="MA premium velvet caps: MA Royale Burgundy and MA Mocha Luxe" loading="lazy"><div><span><small>01 — Plush Velvet</small><strong>The Velvet Collection</strong></span>' +
    icon('diagonal') +
    '</div></a>' +
    '<a class="collection-tile" href="/collections/signature" data-link data-reveal><img src="/images/new-collection-4-960.webp" alt="Original MA caps: MA Midnight, MA Monochrome, MA Sandstone and MA Forest Edge" loading="lazy"><div><span><small>02 — Cotton Twill</small><strong>The Signature Collection</strong></span>' +
    icon('diagonal') +
    '</div></a>' +
    '</div></section>' +
    '<section class="section originals"><div class="section-heading"><div><p class="atelier-tag">Signature Originals</p><h2>Always in rotation.</h2></div><p>Four original colourways pairing crisp white crowns with contrasting brims.</p></div><div class="product-grid">' +
    classics.map(productCard).join('') +
    '</div></section>' +
    '<section class="story" id="our-story">' +
    '<div class="story-media"><div class="story-photo"><img src="/images/new-collection-5-960.webp" alt="MA Forest Edge cap worn with a forest green hoodie" loading="lazy" data-parallax="10"></div></div>' +
    '<div class="story-copy">' +
    '<p class="atelier-tag">Our craft</p>' +
    '<h2>A little detail.<br><span>A whole statement.</span></h2>' +
    '<div class="story-chapters">' +
    '<div class="story-chapter" data-reveal><h3>01 — Material first</h3><p>Every MA cap begins with texture: crisp cotton twill on our Signature line and deep-pile velvet on our Royale Burgundy and Mocha Luxe editions.</p></div>' +
    '<div class="story-chapter" data-reveal><h3>02 — Raised monogram</h3><p>High-density 3D front embroidery and tonal side stitching anchor the crown silhouette so the cap holds its presence without loud graphics.</p></div>' +
    '<div class="story-chapter" data-reveal><h3>03 — Built for daily wear</h3><p>Pre-curved visors and 54–61 cm adjustable rear straps keep the fit balanced from casual errands to late-evening fits.</p></div>' +
    '</div>' +
    '<a class="text-link" href="/shop" data-link>Browse the full line-up</a>' +
    '</div></section>' +
    '<section class="section community"><div class="section-heading"><div><p class="atelier-tag">Lookbook</p><h2>Worn your way.</h2></div><a class="text-link" href="' +
    e(safeURL(catalog.settings.instagram)) +
    '" target="_blank" rel="noopener noreferrer">Follow @ma_headware</a></div>' +
    '<div class="community-viewport"><div class="community-track">' +
    '<a class="community-frame" href="https://www.instagram.com/ma_headware/p/DgU0l-goqrU/" target="_blank" rel="noopener noreferrer"><img src="/images/new-collection-1-960.webp" alt="MA Mocha Luxe portrait" loading="lazy">' +
    icon('diagonal') +
    '</a>' +
    '<a class="community-frame" href="https://www.instagram.com/ma_headware/p/Df48ObbIf_I/" target="_blank" rel="noopener noreferrer"><img src="/images/new-collection-3-960.webp" alt="MA Monochrome cap styled for everyday wear" loading="lazy">' +
    icon('diagonal') +
    '</a>' +
    '<a class="community-frame" href="https://www.instagram.com/ma_headware/p/DfmRlAuCG1s/" target="_blank" rel="noopener noreferrer"><img src="/images/new-collection-5-960.webp" alt="MA Forest Edge cap styled with a green hoodie" loading="lazy">' +
    icon('diagonal') +
    '</a>' +
    '<a class="community-frame" href="' +
    e(safeURL(catalog.settings.instagram)) +
    '" target="_blank" rel="noopener noreferrer"><img src="/images/instagram-1-960.webp" alt="MA Headware lookbook archive" loading="lazy">' +
    icon('diagonal') +
    '</a>' +
    '</div></div></section>' +
    '<section class="closing"><p class="atelier-tag">MA Headware — Pakistan</p><h2>Wear your statement.</h2><a class="button light" href="/shop" data-link>Shop the collection ' +
    icon('arrow') +
    '</a></section>'
  );
}

function collectionTag(c) {
  if (!c) return 'Catalogue';
  if (c.key === 'velvet') return 'Edition 01 — Plush Velvet';
  if (c.key === 'suede') return 'Edition 02 — Brushed Suede';
  if (c.key === 'signature') return 'Originals — Cotton Twill';
  return c.subtitle || 'Collection';
}

function collectionSpotlight(p) {
  const soldOut = p.stockStatus === 'sold-out' || p.stockQuantity === 0;
  const swatch = /^#[0-9a-f]{6}$/i.test(p.hex) ? p.hex : '#0F0E0D';
  const badgeText = soldOut ? 'Sold out' : p.badge || (p.isNew ? 'New drop' : '');
  const highlights = Array.isArray(p.details) ? p.details.slice(0, 4) : [];

  return (
    '<article class="collection-spotlight' +
    (p.collection === 'velvet' ? ' collection-spotlight--premium' : '') +
    '" data-reveal>' +
    '<a class="product-photo-link collection-spotlight-media" href="/products/' +
    e(p.slug) +
    '" data-link data-flip-id="product-' +
    e(p.slug) +
    '">' +
    photo(p, {loading: 'eager', sizes: WIDE_IMAGE_SIZES}) +
    (badgeText ? '<span class="product-label">' + e(badgeText) + '</span>' : '') +
    '<span class="product-view" aria-hidden="true">' +
    icon('diagonal') +
    '</span></a>' +
    '<div class="collection-spotlight-body">' +
    '<div class="collection-spotlight-meta">' +
    '<span class="colour-dot" style="--swatch:' +
    e(swatch) +
    '"></span><span>' +
    e(p.colour) +
    '</span>' +
    stockBadge(p) +
    '</div>' +
    '<h2><a href="/products/' +
    e(p.slug) +
    '" data-link>' +
    e(p.name) +
    '</a></h2>' +
    (p.subtitle ? '<p class="collection-spotlight-subtitle">' + e(p.subtitle) + '</p>' : '') +
    '<p class="collection-spotlight-desc">' +
    e(p.description) +
    '</p>' +
    (highlights.length
      ? '<ul class="collection-spotlight-list">' + highlights.map((d) => '<li>' + e(d) + '</li>').join('') + '</ul>'
      : '') +
    '<div class="collection-spotlight-price">' +
    priceBlock(p, {showSavings: true}) +
    '</div>' +
    (p.urgency?.enabled && p.urgency?.note
      ? '<p class="collection-spotlight-urgency">' + e(p.urgency.note) + '</p>'
      : '') +
    '<div class="collection-spotlight-actions">' +
    '<a class="button primary' +
    '" href="/products/' +
    e(p.slug) +
    '" data-link>View full details ' +
    icon('arrow') +
    '</a>' +
    '</div></div></article>'
  );
}

function shopPage(collectionKey) {
  const c = catalog.collections.find((item) => item.key === collectionKey);
  const shown = catalog.products.filter(
    (p) =>
      (!collectionKey || p.collection === collectionKey) &&
      (collectionKey || shopFilter === 'all' || p.collection === shopFilter),
  );
  if (sort === 'price-low') shown.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
  if (sort === 'price-high') shown.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));

  const gridClass =
    shown.length === 2
      ? 'product-grid product-grid--2'
      : shown.length === 3
        ? 'product-grid product-grid--3'
        : 'product-grid';

  const collectionLabels = catalog.collections.map((col) => [
    col.key,
    col.key === 'signature' ? 'Signature' : col.title.replace(/^The\s+|\s+Collection$/gi, ''),
  ]);

  const otherCollections = collectionKey
    ? catalog.collections.filter((item) => item.key !== collectionKey)
    : [];

  return (
    '<section class="section shop-page"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/" data-link>Home</a><span>/</span>' +
    (c ? '<a href="/shop" data-link>Shop</a><span>/</span><span aria-current="page">' + e(c.title) + '</span>' : '<span aria-current="page">All caps</span>') +
    '</nav>' +
    (c
      ? '<div class="collection-cover' +
        (c.key === 'velvet' ? ' collection-cover--premium' : '') +
        '"><div>' +
        pageHeading(e(collectionTag(c)), e(c.title), e(c.description)) +
        '</div><div class="collection-cover-media"><img src="' +
        e(imageURL(c.image)) + '"' + srcsetAttr(c.image, WIDE_IMAGE_SIZES) +
        ' alt="' +
        e(c.imageAlt || c.title) +
        '"></div></div>'
      : pageHeading(
          'Catalogue',
          'Baseball caps in Pakistan',
          e(
            catalog.collections.map((col) => col.title.replace(/^The\s+|\s+Collection$/gi, '')).join(', ') +
              ' silhouettes in daily rotation.',
          ),
        )) +
    '<div class="shop-toolbar"><div class="filter-tabs" aria-label="' +
    (collectionKey ? 'Switch collection' : 'Filter collection') +
    '">' +
    (collectionKey
      ? '<a href="/shop" data-link>All caps</a>' +
        collectionLabels
          .map(
            ([key, label]) =>
              '<a href="/collections/' +
              e(key) +
              '" data-link class="' +
              (collectionKey === key ? 'active' : '') +
              '"' +
              (collectionKey === key ? ' aria-current="page"' : '') +
              '>' +
              e(label) +
              '</a>',
          )
          .join('')
      : [['all', 'All caps'], ...collectionLabels]
          .map(
            ([key, label]) =>
              '<button type="button" data-filter="' +
              e(key) +
              '" class="' +
              (shopFilter === key ? 'active' : '') +
              '" aria-pressed="' +
              (shopFilter === key) +
              '">' +
              e(label) +
              '</button>',
          )
          .join('')) +
    '</div><div class="shop-sort"><span>' +
    shown.length +
    ' ' +
    (shown.length === 1 ? 'piece' : 'pieces') +
    '</span><label><span class="sr-only">Sort products</span><select id="sort-products"><option value="featured" ' +
    (sort === 'featured' ? 'selected' : '') +
    '>Featured</option><option value="price-low" ' +
    (sort === 'price-low' ? 'selected' : '') +
    '>Price: low to high</option><option value="price-high" ' +
    (sort === 'price-high' ? 'selected' : '') +
    '>Price: high to low</option></select></label></div></div>' +
    (shown.length === 1
      ? collectionSpotlight(shown[0])
      : shown.length > 1
        ? '<div class="' +
          gridClass +
          '">' +
          shown.map((p) => productCard(p, {showSubtitle: shown.length === 2})).join('') +
          '</div>'
        : '<div class="empty-state"><h2>No caps found.</h2><p>Try a different collection.</p><button type="button" data-clear-search class="button primary">Show all caps</button></div>') +
    (otherCollections.length
      ? '<aside class="collection-crosslinks" aria-label="Explore other collections"><div class="collection-crosslinks-head"><p class="atelier-tag">Continue exploring</p><a class="text-link" href="/shop" data-link>View full catalogue</a></div><div class="collection-crosslinks-grid">' +
        otherCollections
          .map((other) => {
            const count = catalog.products.filter((p) => p.collection === other.key).length;
            return (
              '<a class="collection-crosslink" href="/collections/' +
              e(other.key) +
              '" data-link data-reveal><img src="' +
              e(imageURL(other.image)) + '"' + srcsetAttr(other.image, WIDE_IMAGE_SIZES) +
        ' alt="' +
              e(other.imageAlt || other.title) +
              '" loading="lazy"><div><small>' +
              e(collectionTag(other)) +
              '</small><strong>' +
              e(other.title) +
              '</strong><span>' +
              count +
              ' ' +
              (count === 1 ? 'piece' : 'pieces') +
              '</span></div>' +
              icon('diagonal') +
              '</a>'
            );
          })
          .join('') +
        '</div></aside>'
      : '') +
    '</section>'
  );
}

function renderSpecsSection(specifications) {
  if (!Array.isArray(specifications) || !specifications.length) return '';
  return (
    '<details open class="pdp-accordion"><summary>Specifications</summary><dl class="pdp-specs">' +
    specifications
      .filter((s) => s?.label && s?.value)
      .map(
        (s) =>
          '<div class="pdp-spec-row"><dt>' +
          e(s.label) +
          '</dt><dd>' +
          e(s.value) +
          '</dd></div>',
      )
      .join('') +
    '</dl></details>'
  );
}

function renderSizeAndFitSection(sizeAndFit, helpUrl) {
  const rows = [
    ['Overview', sizeAndFit?.fitSummary],
    ['Circumference', sizeAndFit?.sizeRange],
    ['Crown profile', sizeAndFit?.crownHeight],
    ['Brim / visor', sizeAndFit?.brimLength],
    ['Closure', sizeAndFit?.adjustability],
  ].filter(([, val]) => Boolean(val));

  if (!rows.length && !sizeAndFit?.fitNotes) return '';

  return (
    '<details class="pdp-accordion"><summary><span>' +
    icon('ruler') +
    ' Size &amp; fit</span></summary>' +
    (rows.length
      ? '<dl class="pdp-specs">' +
        rows
          .map(
            ([label, value]) =>
              '<div class="pdp-spec-row"><dt>' + e(label) + '</dt><dd>' + e(value) + '</dd></div>',
          )
          .join('') +
        '</dl>'
      : '') +
    (sizeAndFit?.fitNotes ? '<p class="pdp-fit-note">' + e(sizeAndFit.fitNotes) + '</p>' : '') +
    '<p class="pdp-help-links">Need sizing help? <a href="' +
    e(safeURL(helpUrl)) +
    '" target="_blank" rel="noopener noreferrer">Ask MA on WhatsApp</a></p></details>'
  );
}

function renderCareSection(careInstructions) {
  const items =
    Array.isArray(careInstructions) && careInstructions.length
      ? careInstructions
      : catalog.settings.defaultCareInstructions || [];
  if (!items.length) return '';
  return (
    '<details class="pdp-accordion"><summary>Care instructions</summary><ul class="pdp-list">' +
    items.map((line) => '<li>' + e(line) + '</li>').join('') +
    '</ul></details>'
  );
}

function renderShippingSection(shippingAndReturns) {
  const defaults = catalog.settings.defaultShippingAndReturns || {};
  const merged = {
    dispatchWindow: shippingAndReturns?.dispatchWindow || defaults.dispatchWindow,
    deliveryEstimate: shippingAndReturns?.deliveryEstimate || defaults.deliveryEstimate,
    shippingNote: shippingAndReturns?.shippingNote || defaults.shippingNote,
    returnsPolicy: shippingAndReturns?.returnsPolicy || defaults.returnsPolicy,
  };
  const chargeText =
    catalog.settings.shippingCharge === null
      ? 'To be confirmed before dispatch'
      : catalog.settings.shippingCharge === 0
        ? 'Free delivery'
        : money(catalog.settings.shippingCharge);

  const rows = [
    ['Dispatch', merged.dispatchWindow],
    ['Coverage', merged.deliveryEstimate],
    ['Delivery fee', chargeText],
  ].filter(([, v]) => Boolean(v));

  return (
    '<details class="pdp-accordion"><summary>Shipping, payment &amp; returns</summary>' +
    (rows.length
      ? '<dl class="pdp-specs">' +
        rows
          .map(
            ([label, value]) =>
              '<div class="pdp-spec-row"><dt>' + e(label) + '</dt><dd>' + e(value) + '</dd></div>',
          )
          .join('') +
        '</dl>'
      : '') +
    '<p>' +
    e(
      merged.shippingNote ||
        'Pay on delivery, or use bank transfer, Easypaisa or JazzCash. Manual payments are verified by MA Headware.',
    ) +
    '</p>' +
    (merged.returnsPolicy ? '<p>' + e(merged.returnsPolicy) + '</p>' : '') +
    '<a href="/delivery" data-link>Read full delivery &amp; returns policy</a></details>'
  );
}

async function productPage(slug, version) {
  const payload = await getProductBySlug(slug);
  if (version !== routeVersion) return null;

  const p = payload?.product || catalog.products.find((item) => item.slug === slug || item.id === slug);
  if (!p) return {html: notFound(), pdp: null};

  const collection = payload?.collection || catalog.collections.find((c) => c.key === p.collection) || null;
  const variants =
    Array.isArray(payload?.variants) && payload.variants.length
      ? payload.variants
      : catalog.products.filter((v) => v.collection === p.collection);
  const related =
    Array.isArray(payload?.relatedProducts) && payload.relatedProducts.length
      ? payload.relatedProducts
      : Array.isArray(p.relatedProducts) && p.relatedProducts.length
        ? p.relatedProducts
        : catalog.products.filter((v) => v.id !== p.id).slice(0, 4);

  const galleryItems = normalizeGallery(p);
  const soldOut = p.stockStatus === 'sold-out' || p.stockQuantity === 0;
  const badgeText = soldOut ? 'Sold out' : p.badge || (p.isNew ? 'New drop' : '');
  // catalog.mjs only enables a discount when compare-at price > price, so the badge always matches the price shown.
  const hasDiscount = !soldOut && Boolean(p.discount?.enabled);
  const savingsAmt = hasDiscount && Number.isInteger(p.discount.savingsAmount) ? p.discount.savingsAmount : 0;
  const urgencyActive = !soldOut && Boolean(p.urgency?.enabled && (p.urgency?.badgeText || p.urgency?.note));
  const endsAt = p.urgency?.countdownEndsAt || p.discount?.endsAt || catalog.settings?.activePromotion?.endsAt || null;
  const countdownText = formatCountdown(endsAt);
  const stockPct = Number.isInteger(p.stockQuantity)
    ? Math.max(8, Math.min(100, Math.round((p.stockQuantity / Math.max(p.stockQuantity, p.urgency?.lowStockThreshold || 10, 10)) * 100)))
    : 35;
  const bodyHTML = portableText(p.body);
  pdpQuantity = 1;
  const productPageURL = SITE_ORIGIN + '/products/' + p.slug;
  // Falls back to Instagram only if no WhatsApp number is configured at all.
  const orderHref =
    orderLink(catalog.settings.whatsappNumber, p, {quantity: 1, url: productPageURL, settings: catalog.settings}) ||
    catalog.settings.instagram;
  const sizingHref = sizingLink(catalog.settings.whatsappNumber, p, productPageURL) || catalog.settings.instagram;
  const cartButton = '<button class="button primary" data-pdp data-add="' + e(p.id) + '">Add to cart ' + icon('bag') + '</button>';
  const orderLabel = soldOut ? 'Ask about a restock' : p.price === null ? 'Ask the price on WhatsApp' : 'Order on WhatsApp';
  const primaryItem = galleryItems[0] || {url: p.image, alt: p.name + ' — ' + p.colour, caption: '', crop: p.crop};
  const pdpData = {product: p, galleryItems, collection, variants, relatedProducts: related};

  const html =
    '<section class="section pdp' +
    (p.collection === 'velvet' ? ' pdp--premium' : '') +
    '"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/" data-link>Home</a><span>/</span><a href="/collections/' +
    e(p.collection) +
    '" data-link>' +
    e(collection?.title || p.collectionTitle || 'Collection') +
    '</a><span>/</span><span aria-current="page">' +
    e(p.name) +
    ' — ' +
    e(p.colour) +
    '</span></nav><div class="pdp-layout"><div class="pdp-gallery">' +
    (galleryItems.length > 1
      ? '<div class="gallery-thumbnails" role="group" aria-label="Product gallery thumbnails">' +
        galleryItems
          .map(
            (item, i) =>
              '<button type="button" class="' +
              (i === 0 ? 'active' : '') +
              '" data-gallery="' +
              i +
              '" data-product-id="' +
              e(p.id) +
              '" aria-label="View photo ' +
              (i + 1) +
              (item.alt ? ': ' + e(item.alt) : '') +
              '" aria-pressed="' +
              (i === 0) +
              '">' +
              photo(p, {image: item, crop: item.crop, alt: item.alt, sizes: '160px'}) +
              '</button>',
          )
          .join('') +
        '</div>'
      : '<div></div>') +
    '<div class="pdp-stage-main"><div class="pdp-main-frame" id="pdp-main-photo" data-flip-id="product-' +
    e(p.slug) +
    '">' +
    photo(p, {image: primaryItem, crop: primaryItem.crop, alt: primaryItem.alt, loading: 'eager', sizes: PDP_IMAGE_SIZES}) +
    '</div><div class="pdp-photo-meta"><p id="pdp-photo-caption" class="pdp-photo-caption"' +
    (primaryItem.caption ? '' : ' hidden') +
    '>' +
    e(primaryItem.caption || '') +
    '</p><span id="pdp-photo-counter" class="pdp-photo-counter">1 / ' +
    Math.max(1, galleryItems.length) +
    '</span></div></div></div>' +
    '<div class="pdp-info"><div class="pdp-meta-row"><p class="atelier-tag">' +
    e(p.collectionTitle || collection?.title || 'MA Headware') +
    '</p>' +
    (badgeText ? '<span class="pdp-badge">' + e(badgeText) + '</span>' : '') +
    (hasDiscount && p.discount?.label ? '<span class="pdp-discount-badge">' + e(p.discount.label) + '</span>' : '') +
    (p.sku ? '<span class="pdp-sku">' + e(p.sku) + '</span>' : '') +
    '</div><h1>' +
    e(p.name + (p.collection === 'velvet' ? ' Velvet Cap' : p.colour ? ' — ' + p.colour : '')) +
    '</h1>' +
    (p.subtitle ? '<p class="pdp-subtitle">' + e(p.subtitle) + '</p>' : '') +
    '<div class="pdp-colour-row"><span class="pdp-colour">' +
    e(p.colour) +
    '</span>' +
    stockBadge(p) +
    '</div><div class="pdp-price-row"><p class="pdp-price">' +
    priceBlock(p, {showSavings: true}) +
    '</p>' +
    (hasDiscount && savingsAmt > 0
      ? '<p class="pdp-offer-meta">' +
        (savingsAmt > 0 ? '<span>Save ' + money(savingsAmt) + '</span>' : '') +
        '</p>'
      : '') +
    '</div>' +
    (p.price === null
      ? '<p class="price-note">' +
        (p.collection === 'velvet'
          ? 'Premium velvet edition. Message us on WhatsApp to confirm pricing and reserve yours.'
          : 'The new drop is here. Message us for the confirmed price and availability.') +
        '</p>'
      : '') +
    (urgencyActive || countdownText
      ? '<div class="pdp-urgency" id="pdp-urgency"><div class="pdp-urgency-top"><span class="pdp-urgency-status"><span class="pdp-urgency-dot" aria-hidden="true"></span><strong>' +
        e(p.urgency?.badgeText || 'Limited batch') +
        '</strong></span>' +
        (countdownText ? '<span class="pdp-countdown" id="pdp-countdown" data-ends-at="' + e(endsAt) + '">Ends in ' + e(countdownText) + '</span>' : '') +
        '</div>' +
        (Number.isInteger(p.stockQuantity)
          ? '<div class="pdp-stock-meter" aria-hidden="true"><span style="width:' + stockPct + '%"></span></div>'
          : '') +
        (p.urgency?.note ? '<p class="pdp-urgency-note">' + e(p.urgency.note) + '</p>' : '') +
        '</div>'
      : '') +
    '<p class="pdp-description">' +
    e(p.description) +
    '</p>' +
    (variants.length
      ? '<div class="pdp-options"><p>Colourway <strong>' +
        e(p.colour) +
        '</strong></p><div class="colour-options">' +
        variants
          .map((v) => {
            const vSoldOut = v.stockStatus === 'sold-out' || v.stockQuantity === 0;
            const swatch = /^#[0-9a-f]{6}$/i.test(v.hex) ? v.hex : '#0F0E0D';
            return (
              '<a href="/products/' +
              e(v.slug) +
              '" data-link class="' +
              (v.id === p.id ? 'active ' : '') +
              (vSoldOut ? 'is-sold-out' : '') +
              '" style="--swatch:' +
              e(swatch) +
              '" title="' +
              e(v.colour + (vSoldOut ? ' (Sold out)' : '')) +
              '" aria-label="' +
              e(v.colour + (vSoldOut ? ' — sold out' : '')) +
              '" ' +
              (v.id === p.id ? 'aria-current="page"' : '') +
              '></a>'
            );
          })
          .join('') +
        '</div></div>'
      : '') +
    (p.sizeAndFit?.fitSummary
      ? '<p class="sizing-note">' +
        e(p.sizeAndFit.fitSummary) +
        ' <a href="' +
        e(safeURL(sizingHref)) +
        '" target="_blank" rel="noopener noreferrer">Ask MA on WhatsApp</a></p>'
      : '<p class="sizing-note">For sizing or fit guidance, <a href="' +
        e(safeURL(sizingHref)) +
        '" target="_blank" rel="noopener noreferrer">ask MA on WhatsApp</a></p>') +
    '<a class="text-link" data-link href="/cap-size-guide">How to measure your cap size</a>' +
    '<div class="pdp-purchase pdp-order">' +
    (soldOut
      ? ''
      : '<div class="quantity-control large" role="group" aria-label="Quantity">' +
        '<button type="button" data-qty-step="-1" aria-label="Decrease quantity">−</button>' +
        '<span id="pdp-qty" aria-live="polite">1</span>' +
        '<button type="button" data-qty-step="1" aria-label="Increase quantity">+</button></div>') +
    (canBuy(p) ? cartButton : '') +
    '</div>' +
    '<a class="text-link order-direct" data-wa-order href="' +
    e(safeURL(orderHref)) +
    '" target="_blank" rel="noopener noreferrer">' +
    e(orderLabel) +
    ' ' +
    icon('whatsapp') +
    '</a>' +
    '<p class="pdp-order-note">Opens WhatsApp with this cap, quantity and price already written. MA Headware replies to confirm availability and the delivery charge.</p>' +
    '<div class="pdp-service"><span>' +
    icon('truck') +
    ' ' +
    e(p.shippingAndReturns?.deliveryEstimate || 'Delivery across Pakistan') +
    '</span><span>' +
    icon('shield') +
    ' Cash on delivery, bank transfer, Easypaisa and JazzCash</span>' +
    (p.shippingAndReturns?.dispatchWindow
      ? '<span>' + icon('check') + ' ' + e(p.shippingAndReturns.dispatchWindow) + '</span>'
      : '') +
    '</div>' +
    (bodyHTML ? '<div class="pdp-body">' + bodyHTML + '</div>' : '') +
    '<div class="pdp-accordions">' +
    (Array.isArray(p.details) && p.details.length
      ? '<details open class="pdp-accordion"><summary>Highlights &amp; details</summary><ul class="pdp-list">' +
        p.details.map((d) => '<li>' + e(d) + '</li>').join('') +
        '</ul></details>'
      : '') +
    renderSpecsSection(p.specifications) +
    renderSizeAndFitSection(p.sizeAndFit, sizingHref) +
    renderCareSection(p.careInstructions) +
    renderShippingSection(p.shippingAndReturns) +
    '</div>' +
    (p.source
      ? '<a class="source-link" href="' +
        e(safeURL(p.source)) +
        '" target="_blank" rel="noopener noreferrer">See the original MA post ' +
        icon('diagonal') +
        '</a>'
      : '') +
    '</div></div></section>' +
    '<div class="pdp-mobile-bar" aria-label="Product enquiry"><div class="pdp-mobile-bar-meta"><strong>' +
    e(p.name) +
    '</strong><span>' +
    priceBlock(p) +
    (!soldOut && p.urgency?.enabled && p.urgency?.badgeText ? ' · ' + e(p.urgency.badgeText) : '') +
    '</span></div>' +
    (canBuy(p) ? cartButton : '<a class="button primary" data-wa-order href="' +
    e(safeURL(orderHref)) +
    '" target="_blank" rel="noopener noreferrer">' +
    (soldOut ? 'Ask' : 'Order') +
    ' ' +
    icon('whatsapp') +
    '</a>') +
    '</div>' +
    (related.length
      ? '<section class="section related"><div class="section-heading"><div><p class="atelier-tag">More from the atelier</p><h2>Also in rotation.</h2></div><a href="/shop" data-link class="text-link">All caps</a></div><div class="product-grid">' +
        related.slice(0, 4).map((item) => productCard(item)).join('') +
        '</div></section>'
      : '');

  return {html, pdp: pdpData};
}

function notFound() {
  return (
    '<section class="section narrow">' +
    pageHeading('404', 'This page went off duty.', 'The collection is still here. Let’s find your cap.') +
    '<a class="button primary" href="/shop" data-link>Back to the collection ' +
    icon('arrow') +
    '</a></section>'
  );
}

const whatsappSuffix = () => {
  const phone = formatPhone(catalog.settings.whatsappNumber);
  return phone ? ' (' + phone + ')' : '';
};

function information(path) {
  const pages = {
    '/delivery': {
      title: 'Delivery & returns',
      intro: 'From MA to your everyday.',
      sections: [
        [
          'Delivery across Pakistan',
          'We deliver across Pakistan. Contact MA Headware to confirm availability, delivery charges and dispatch details.',
        ],
        [
          'Delivery charges',
          catalog.settings.shippingCharge === null
            ? 'The delivery charge has not yet been set. It is additional to your product subtotal and must be agreed with you before dispatch or transfer.'
            : 'The configured delivery charge is ' +
              money(catalog.settings.shippingCharge) +
              '. Confirm the total with MA Headware before ordering.',
        ],
        [
          'Cash on delivery & transfers',
          'Confirm payment options directly with MA Headware before sending money.',
        ],
        [
          'Fit, returns & exchanges',
          'Please confirm sizing with MA Headware before ordering. Message MA Headware on WhatsApp' + whatsappSuffix() + ' to agree return or exchange arrangements. No return window or eligibility promise has been published on this website.',
        ],
      ],
    },
    '/privacy': {
      title: 'Privacy',
      intro: 'How MA Headware handles catalogue enquiries.',
      sections: [
        [
          'Information we collect',
          'This storefront displays the catalogue. You can contact MA Headware directly about a product.',
        ],
        [
          'How we use it',
          'MA Headware uses enquiry details to respond and confirm availability or delivery arrangements.',
        ],
        [
          'Your browser',
          'Your cart stores product IDs and quantities in this browser. Checkout opens WhatsApp with your order and delivery details in the link. Send the message to share your order with MA Headware. We do not collect card details.',
        ],
        [
          'Questions or removal requests',
          'Message MA Headware on WhatsApp' + whatsappSuffix() + ' for questions about an order or requests concerning your data.',
        ],
      ],
    },
    '/terms': {
      title: 'Order terms',
      intro: 'A few things before it becomes yours.',
      sections: [
        [
          'Order confirmation',
          'MA Headware confirms orders, product availability, delivery charges and dispatch directly. Displayed photographs show the actual posted designs; appearance can vary with lighting and screen settings.',
        ],
        [
          'Prices and delivery',
          'All displayed prices are in Pakistani rupees. Ask MA Headware about items marked Price on request. Where delivery is marked “To be confirmed”, it is additional and will be agreed before dispatch or payment.',
        ],
        [
          'Manual payments',
          'Only transfer to account details verified by MA Headware. Confirm payment instructions directly with MA Headware.',
        ],
        [
          'Cash on delivery',
          'With cash on delivery, payment remains due when your order arrives. MA Headware will contact you before dispatch.',
        ],
        [
          'Support',
          'For sizing, availability, cancellations, returns or exchanges, message MA Headware on WhatsApp' + whatsappSuffix() + ' before dispatch whenever possible.',
        ],
      ],
    },
  };
  const p = pages[path];
  return (
    '<section class="section info-page"><a class="back-link" href="/" data-link>← Back to MA</a>' +
    pageHeading('MA Headware', p.title, p.intro) +
    p.sections.map(([title, copy]) => '<section><h2>' + title + '</h2><p>' + e(copy) + '</p></section>').join('') +
    '</section>'
  );
}

function updateSeo(seo, noIndex = false) {
  const meta = resolveSeo(seo, catalog?.settings?.defaultSeo);
  const path = location.pathname;
  const url = SITE_ORIGIN + path;
  const p = currentPdp?.product;
  const col = catalog.collections.find(c => path === '/collections/' + c.key);
  document.querySelector('#page-schema')?.remove();
  if (!noIndex && !meta.noIndex) {
    const script = document.createElement('script');
    script.id = 'page-schema';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(schemaFor(path, catalog, meta, p, col));
    document.head.append(script);
  }

  document.title = meta.title;
  const setMeta = (selector, attr, value) => {
    const el = document.querySelector(selector);
    if (el && value) el.setAttribute(attr, value);
  };
  setMeta('meta[property="og:type"]', 'content', p ? 'product' : 'website');
  setMeta('meta[name="description"]', 'content', meta.description);
  setMeta('meta[property="og:title"]', 'content', meta.title);
  setMeta('meta[property="og:description"]', 'content', meta.description);
  setMeta('meta[property="og:image"]', 'content', shareImageURL(meta.image, SITE_ORIGIN));
  setMeta('meta[property="og:image:alt"]', 'content', meta.imageAlt);
  // Pages written by scripts/prerender.mjs already carry these two; add them in dev and for new products.
  const ensure = (selector, tag, attrs) => {
    if (document.querySelector(selector)) return;
    const el = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    document.head.append(el);
  };
  ensure('meta[property="og:url"]', 'meta', {property: 'og:url', content: url});
  ensure('link[rel="canonical"]', 'link', {rel: 'canonical', href: url});
  setMeta('meta[property="og:url"]', 'content', url);
  setMeta('link[rel="canonical"]', 'href', url);

  document.querySelector('meta[name="robots"]')?.remove();
  if (noIndex || meta.noIndex) {
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex, nofollow';
    document.head.append(robots);
  }
}

// Floating chat button and footer link: the message follows the page being viewed.
function updateWhatsAppLinks(path, {collection = null, product = null} = {}) {
  const number = catalog?.settings?.whatsappNumber;
  const float = $('#wa-float');
  const footer = $('#footer-whatsapp');
  const href = (message) => whatsappURL(number, message);
  const url = location.origin + path;
  let context = {kind: 'home'};
  if (collection) context = {kind: 'collection', title: collection.title, url};
  else if (path === '/shop') context = {kind: 'shop', url};
  else if (INFO_PAGE_SEO[path]) context = {kind: 'info', title: INFO_PAGE_SEO[path].metaTitle.replace(/ — MA Headware$/, '')};
  const pageHref = href(pageMessage(context));

  if (float) {
    // Product pages already have their own order buttons (and a mobile order bar).
    float.hidden = !pageHref || Boolean(product);
    if (pageHref) float.href = pageHref;
  }
  if (footer && pageHref) {
    footer.href = href(pageMessage({kind: 'home'}));
    footer.textContent = 'WhatsApp ' + formatPhone(number);
    footer.hidden = false;
  }
}

function updateOrderQuantity(step) {
  const p = currentPdp?.product;
  if (!p) return;
  pdpQuantity = clampQuantity(pdpQuantity + step, p);
  const qtyEl = $('#pdp-qty');
  if (qtyEl) qtyEl.textContent = String(pdpQuantity);
  const href = orderLink(catalog.settings.whatsappNumber, p, {
    quantity: pdpQuantity,
    url: location.origin + '/products/' + p.slug,
    settings: catalog.settings,
  });
  if (href) document.querySelectorAll('[data-wa-order]').forEach((a) => a.setAttribute('href', href));
}

function startCountdown() {
  clearInterval(countdownTimer);
  const el = document.getElementById('pdp-countdown');
  if (!el) return;
  countdownTimer = setInterval(() => {
    if (!el.isConnected) return clearInterval(countdownTimer);
    const text = formatCountdown(el.dataset.endsAt);
    if (text) {
      el.textContent = 'Ends in ' + text;
    } else {
      el.textContent = 'Offer ended';
      clearInterval(countdownTimer);
    }
  }, 1000);
}

async function render({flipState = null, flipId = null} = {}) {
  const version = ++routeVersion;
  let path;
  try {
    path = decodeURIComponent(location.pathname);
  } catch {
    path = '';
  }
  const page = await renderPage(path, catalog, version);
  if (!page || version !== routeVersion) return;
  const {html,routeSeo,forceNoIndex,routeCollection} = page;
  cleanupRouteMotion();
  const offline = catalog.source === 'local'
    ? '<p class="catalog-notice" role="status">Live prices and cart are temporarily unavailable. <button data-retry>Retry</button></p>'
    : '';
  $('#main').innerHTML = offline + html;
  updateSeo(routeSeo, forceNoIndex);
  updateWhatsAppLinks(path, {collection: routeCollection, product: currentPdp?.product});
  startCountdown();
  document.querySelectorAll('#navigation a')
    .forEach(a => a.setAttribute('aria-current', a.getAttribute('href') === path ? 'page' : 'false'));
  initRouteMotion({path, flipState, flipId});
}

// Build pages sequentially, sharing the same templates as browser navigation.
export async function renderPage(path, data, version = routeVersion) {
  catalog = data;
  const collectionRoute = path.match(/^\/collections\/([^/]+)$/);
  const productRoute = path.match(/^\/products\/([^/]+)$/);
  let html = '';
  let routeSeo = null;
  let forceNoIndex = false;
  let routeCollection = null;
  currentPdp = null;

  if (path === '/') {
    html = home();
  } else if (path === '/shop') {
    html = shopPage();
    routeSeo = SHOP_SEO;
  } else if (collectionRoute) {
    const key = collectionRoute[1];
    const col = catalog.collections.find((c) => c.key === key);
    routeCollection = col || null;
    html = col ? shopPage(key) : notFound();
    routeSeo = col ? collectionSeo(col) : NOT_FOUND_SEO;
    forceNoIndex = !col;
  } else if (productRoute) {
    const slug = productRoute[1];
    const result = await productPage(slug, version);
    if (!result || version !== routeVersion) return;
    html = result.html;
    currentPdp = result.pdp;
    const p = result.pdp?.product;
    routeSeo = p ? productSeo(p) : NOT_FOUND_SEO;
    forceNoIndex = !p;
  } else if (path === '/cap-size-guide') {
    html = guide(catalog);
    routeSeo = INFO_PAGE_SEO[path];
  } else if (['/delivery', '/privacy', '/terms'].includes(path)) {
    html = information(path);
    routeSeo = INFO_PAGE_SEO[path];
  } else {
    html = notFound();
    routeSeo = NOT_FOUND_SEO;
    forceNoIndex = true;
  }

  return {html: html + answers(path, catalog), routeSeo, forceNoIndex, routeCollection, product: currentPdp?.product};
}

async function navigate(href) {
  const u = new URL(href, location.origin);
  let flipState = null;
  let flipId = null;
  if (u.pathname.startsWith('/products/')) {
    const slug = u.pathname.split('/')[2];
    if (slug) {
      flipState = captureProductFlip(slug);
      flipId = 'product-' + slug;
    }
  }

  document.querySelector('dialog[open]')?.close();
  $('#navigation').classList.remove('open');
  $('#menu-toggle').setAttribute('aria-expanded', 'false');
  $('#menu-toggle').setAttribute('aria-label', 'Open menu');
  history.pushState({}, '', u.pathname + u.search + u.hash);
  try {
    await render({flipState, flipId});
  } catch (error) {
    $('#main').innerHTML =
      '<section class="section narrow">' +
      pageHeading('MA Headware', 'We couldn’t load this page.', e(error.message)) +
      '<button type="button" class="button primary" data-retry>Try again</button></section>';
  }
  window.scrollTo({top: 0, behavior: 'instant'});
  $('#main').focus({preventScroll: true});
  if (u.hash) document.getElementById(u.hash.slice(1))?.scrollIntoView();
}

function renderSearch() {
  const query = $('#search-input').value.trim().toLowerCase();
  const matches = catalog.products.filter((p) =>
    [p.name, p.colour, p.collection, p.subtitle, p.sku].filter(Boolean).join(' ').toLowerCase().includes(query),
  );
  $('#search-results').innerHTML = matches.length
    ? matches
        .map(
          (p) =>
            '<a class="search-result" href="/products/' +
            e(p.slug) +
            '" data-link>' +
            photo(p, {sizes: '96px'}) +
            '<span>' +
            e(p.name) +
            '<small>' +
            e(p.colour) +
            '</small></span><strong>' +
            money(p.price) +
            '</strong>' +
            icon('diagonal') +
            '</a>',
        )
        .join('')
    : '<p class="empty-search">No caps found. Try velvet, burgundy, mocha or navy.</p>';
}

if (typeof document !== 'undefined') {
document.addEventListener('click', async (event) => {
  if (!catalog) return;
  const link = event.target.closest('a[data-link]');
  if (link && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.button === 0) {
    event.preventDefault();
    await navigate(link.href);
    return;
  }

  if (
    $('#navigation').classList.contains('open') &&
    !event.target.closest('#navigation') &&
    !event.target.closest('#menu-toggle')
  ) {
    $('#navigation').classList.remove('open');
    $('#menu-toggle').setAttribute('aria-expanded', 'false');
    $('#menu-toggle').setAttribute('aria-label', 'Open menu');
  }

  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-close')) button.closest('dialog').close();
  if (button.hasAttribute('data-retry')) {
    location.reload();
    return;
  }
  if (button.dataset.heroLook !== undefined) {
    const looks = getHeroLooks();
    const nextIdx = Number(button.dataset.heroLook);
    const look = looks[nextIdx];
    const heroEl = $('.hero');
    if (look && heroEl) {
      activeHeroLook = nextIdx;
      heroEl.dataset.look = nextIdx;
      document.querySelectorAll('[data-hero-look]').forEach((b) => {
        const active = b === button;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      const tagEl = $('#hero-look-tag');
      if (tagEl) tagEl.innerHTML = '<span class="atelier-rule"></span>' + e(look.tag);
      const capEl = $('#hero-look-caption');
      if (capEl) capEl.textContent = look.caption;
      const ctaEl = $('#hero-primary-cta');
      if (ctaEl) {
        ctaEl.setAttribute('href', look.href);
        ctaEl.innerHTML = e(look.ctaLabel) + ' ' + icon('arrow');
      }
      const stageLink = $('#hero-stage-link');
      if (stageLink) {
        stageLink.setAttribute('href', look.href);
        if (look.flipSlug) stageLink.setAttribute('data-flip-id', 'product-' + look.flipSlug);
        else stageLink.removeAttribute('data-flip-id');
      }
      const stageImg = $('#hero-stage-img');
      if (stageImg) {
        $('#hero-mobile').srcset = nextIdx === 0 ? '/images/velvet-maroon-lifestyle-640.webp' : look.stageImage;
        stageImg.setAttribute('src', look.stageImage);
        stageImg.setAttribute('alt', look.stageAlt);
      }
      const secLink = $('#hero-secondary-link');
      if (secLink) secLink.setAttribute('href', look.href);
      const secImg = $('#hero-secondary-img');
      if (secImg) {
        secImg.setAttribute('src', look.insetImage);
        secImg.setAttribute('alt', look.insetAlt);
      }
      const secTag = $('#hero-secondary-tag');
      if (secTag) secTag.textContent = look.tag;
      const secTitle = $('#hero-secondary-title');
      if (secTitle) secTitle.textContent = look.title;
      const secMeta = $('#hero-secondary-meta');
      if (secMeta) secMeta.textContent = look.meta;
      animateHeroLookSwap(heroEl);
    }
  }
  if (button.dataset.qtyStep) {
    updateOrderQuantity(Number(button.dataset.qtyStep));
    return;
  }
  if (button.dataset.filter) {
    shopFilter = button.dataset.filter;
    await render();
  }
  if (button.hasAttribute('data-clear-search')) {
    shopFilter = 'all';
    await render();
  }
  if (button.dataset.gallery !== undefined) {
    const p = product(button.dataset.productId) || currentPdp?.product;
    const i = Number(button.dataset.gallery);
    const items = currentPdp?.galleryItems?.length ? currentPdp.galleryItems : normalizeGallery(p);
    const selected = items[i];
    if (p && selected) {
      $('#pdp-main-photo').innerHTML = photo(p, {
        image: selected,
        crop: selected.crop,
        alt: selected.alt,
        loading: 'eager',
        sizes: PDP_IMAGE_SIZES,
      });
      const captionEl = $('#pdp-photo-caption');
      if (captionEl) {
        captionEl.textContent = selected.caption || '';
        captionEl.hidden = !selected.caption;
      }
      const counterEl = $('#pdp-photo-counter');
      if (counterEl) {
        counterEl.textContent = i + 1 + ' / ' + items.length;
      }
      document.querySelectorAll('[data-gallery]').forEach((b) => {
        b.classList.toggle('active', b === button);
        b.setAttribute('aria-pressed', String(b === button));
      });
    }
  }
});

document.addEventListener('change', async (event) => {
  if (event.target.id === 'sort-products') {
    sort = event.target.value;
    await render();
  }
});

$('#search-open').addEventListener('click', () => {
  if (!catalog) return;
  renderSearch();
  openDialog($('#search-dialog'));
  $('#search-input').focus();
});
$('#search-input').addEventListener('input', renderSearch);
$('#menu-toggle').addEventListener('click', () => {
  const open = $('#navigation').classList.toggle('open');
  $('#menu-toggle').setAttribute('aria-expanded', String(open));
  $('#menu-toggle').setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
});

document.querySelectorAll('dialog').forEach((dialog) => {
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) {
      dialog.close();
    }
  });
  dialog.addEventListener('close', () => previousFocus?.isConnected && previousFocus.focus());
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    $('#navigation').classList.remove('open');
    $('#menu-toggle').setAttribute('aria-expanded', 'false');
    $('#menu-toggle').setAttribute('aria-label', 'Open menu');
  }
});

window.addEventListener('popstate', () => {
  render().catch((error) => notify(error.message));
});
$('#year').textContent = new Date().getFullYear();
initHeaderScrollState($('.header'));

try {
  catalog = await getCatalog();
  if (catalog.source !== 'local') setupCheckout(catalog, openDialog, () => pdpQuantity);
  await render();

} catch (error) {
  $('#main').innerHTML =
    '<section class="section narrow">' +
    pageHeading('MA Headware', 'The collection is taking a moment.', 'Please check your connection and try again.') +
    '<button type="button" class="button primary" data-retry>Reload the collection ' +
    icon('arrow') +
    '</button></section>';
  console.error(error.message);
}

}
