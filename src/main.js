import {loadCart, saveCart, cartItems, cartTotal} from './lib/cart.js';
import {
  money,
  escapeHTML as e,
  icon,
  safeURL,
  whatsappURL,
  imageURL,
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

const $ = (selector) => document.querySelector(selector);

let catalog;
let cart = loadCart();
let toastTimer;
let countdownTimer;
let previousFocus;
let routeVersion = 0;
let shopFilter = 'all';
let searchTerm = '';
let sort = 'featured';
let pdpQuantity = 1;
let checkoutBusy = false;
let checkoutDraft = {};
let currentPdp = null;
let activeHeroLook = 0;

const enabled = (p) =>
  Boolean(p) && Number.isInteger(p.price) && p.price > 0 && p.stockStatus !== 'sold-out' && p.stockQuantity !== 0;

const product = (id) =>
  catalog?.products.find((p) => p.id === id) || (currentPdp?.product?.id === id ? currentPdp.product : undefined);

function notify(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  $('#toast').classList.add('visible');
  toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 3200);
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {'Content-Type': 'application/json', ...options.headers},
    signal: options.signal || AbortSignal.timeout(30000),
  });
  const result = await response.json().catch(() => ({error: 'The server returned an unreadable response.'}));
  if (!response.ok) {
    const error = new Error(result.error || 'Please try again.');
    error.status = response.status;
    throw error;
  }
  return result;
}

function openDialog(dialog) {
  previousFocus = document.activeElement;
  document.querySelector('dialog[open]')?.close();
  dialog.showModal();
  animateDialogOpen(dialog, dialog.id === 'bag-dialog' ? 'drawer' : 'palette');
}

function syncCart() {
  saveCart(cart);
  renderCart();
}

function add(id, quantity = 1, open = true) {
  const p = product(id);
  if (!p || !enabled(p)) {
    notify('This cap is not available to add yet.');
    return false;
  }
  const limit = Math.min(10, p.stockQuantity ?? 10);
  if ((cart[id] || 0) + quantity > limit) {
    notify('You can add up to ' + limit + ' of this cap.');
    return false;
  }
  cart[id] = (cart[id] || 0) + quantity;
  syncCart();
  if (open) openDialog($('#bag-dialog'));
  else notify(p.colour + ' added to your bag.');
  return true;
}

function renderCart() {
  const entries = cartItems(cart, catalog.products);
  const count = entries.reduce((n, x) => n + x.quantity, 0);
  $('#bag-count').textContent = count;
  $('#bag-title-count').textContent = '(' + count + ')';
  $('#bag-items').innerHTML = entries.length
    ? entries
        .map(
          ({product: p, id, quantity}) =>
            '<div class="bag-item">' +
            (p ? '<a href="/products/' + e(p.slug) + '" data-link>' + photo(p) + '</a>' : '<div class="missing-photo">MA</div>') +
            '<div><h3>' +
            e(p?.name || 'Unavailable cap') +
            '</h3><p>' +
            e(p?.colour || 'Remove this item to continue') +
            '</p><strong>' +
            money(p?.price ?? null) +
            '</strong><div class="quantity-control"><button type="button" data-quantity="' +
            e(id) +
            '" data-change="-1" aria-label="Decrease ' +
            e(p?.colour || 'item') +
            ' quantity">−</button><span>' +
            quantity +
            '</span><button type="button" data-quantity="' +
            e(id) +
            '" data-change="1" aria-label="Increase ' +
            e(p?.colour || 'item') +
            ' quantity">+</button><button type="button" class="remove-item" data-remove="' +
            e(id) +
            '">Remove</button></div></div></div>',
        )
        .join('')
    : '<div class="empty-state">' +
      icon('bag') +
      '<h3>Your bag is empty.</h3><p>Explore velvet and signature two-tone silhouettes.</p><a class="button primary" href="/shop" data-link>Explore collection ' +
      icon('arrow') +
      '</a></div>';

  const blocked = entries.some(
    (x) => !x.product || !enabled(x.product) || x.quantity > Math.min(10, x.product.stockQuantity ?? 10),
  );
  $('#bag-summary').innerHTML = entries.length
    ? '<div class="summary-line"><span>Subtotal</span><strong>' +
      money(cartTotal(cart, catalog.products)) +
      '</strong></div><p class="quiet">Delivery ' +
      (catalog.settings.shippingCharge === null
        ? 'will be confirmed before dispatch.'
        : money(catalog.settings.shippingCharge) + '.') +
      '</p>' +
      (blocked
        ? '<p class="form-error">An item is unavailable. Remove it or update the quantity to continue.</p>'
        : '<a class="button primary wide" href="/checkout" data-link>Continue to checkout ' + icon('arrow') + '</a>') +
      '<p class="bag-payment-note"><span>COD</span><span>Bank transfer</span><span>Easypaisa</span><span>JazzCash</span></p>'
    : '';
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
    photo(p, {className: 'velvet-photo-primary'}) +
    (secondary ? photo(p, {image: secondary, crop: null, className: 'velvet-photo-hover'}) : '') +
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
    '<a class="text-link velvet-card-link" href="/products/' +
    e(p.slug) +
    '" data-link>Explore edition</a>' +
    '</div></div></article>'
  );
}

function getHeroLooks() {
  const royale = catalog.products.find((p) => p.id === 'velvet-maroon');
  const mocha = catalog.products.find((p) => p.id === 'velvet-camel');
  return [
    {
      tabLabel: '01 Royale Burgundy',
      tag: 'Edition 01 — Plush Velvet',
      title: royale?.name || 'MA Royale Burgundy',
      meta: 'Black × Burgundy · Metallic gold MA stitch',
      caption: 'Black velvet front crown paired with deep burgundy panels and raised metallic gold embroidery.',
      href: '/products/' + (royale?.slug || 'ma-royale-burgundy'),
      flipSlug: royale?.slug || 'ma-royale-burgundy',
      stageImage: '/images/velvet-maroon-lifestyle.jpg',
      stageAlt: 'MA Royale Burgundy velvet cap worn in darkroom lookbook',
      insetImage: '/images/velvet-maroon-original.jpg',
      insetAlt: 'MA Royale Burgundy studio detail',
      ctaLabel: 'Explore this piece',
    },
    {
      tabLabel: '02 Mocha Luxe',
      tag: 'Edition 02 — Velvet Atelier',
      title: mocha?.name || 'MA Mocha Luxe',
      meta: 'Sand × Mocha · Raised black MA stitch',
      caption: 'Champagne sand velvet crown paired with warm mocha-brown visor and side panels.',
      href: '/products/' + (mocha?.slug || 'ma-mocha-luxe'),
      flipSlug: mocha?.slug || 'ma-mocha-luxe',
      stageImage: '/images/new-collection-1.jpg',
      stageAlt: 'MA Mocha Luxe lookbook campaign portrait',
      insetImage: '/images/velvet-sand-studio.jpg',
      insetAlt: 'MA Mocha Luxe studio cut',
      ctaLabel: 'Explore this piece',
    },
    {
      tabLabel: '03 Signature',
      tag: 'Edition 03 — Cotton Twill',
      title: 'The Signature Collection',
      meta: 'Midnight, Monochrome, Sandstone & Forest Edge',
      caption: 'Four original two-tone cotton twill silhouettes shaped for effortless everyday rotation.',
      href: '/collections/signature',
      flipSlug: '',
      stageImage: '/images/new-collection-4.jpg',
      stageAlt: 'The Signature Collection four two-tone caps',
      insetImage: '/images/new-collection-3.jpg',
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
    '<section class="hero">' +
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
    '<span class="hero-title-mask"><span class="hero-title-line">A new texture.</span></span>' +
    '<span class="hero-title-mask"><span class="hero-title-line hero-title-line--gold">Same statement.</span></span>' +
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
    '<img id="hero-stage-img" class="hero-stage-img" src="' +
    e(look.stageImage) +
    '" alt="' +
    e(look.stageAlt) +
    '" fetchpriority="high" data-hero-swap>' +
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
    (catalog.settings?.activePromotion?.enabled
      ? '<span class="hero-promo-pill">' +
        e(catalog.settings.activePromotion.label || 'Limited offer') +
        (catalog.settings.activePromotion.promoCode
          ? ' · Code ' + e(catalog.settings.activePromotion.promoCode)
          : '') +
        '</span>'
      : '') +
    '<span>Plush Velvet &amp; Cotton Twill</span><span>54–61 cm adjustable</span><span>Only 10 left per batch</span></div>' +
    '<a class="text-link hero-rail-link" href="/collections/signature" data-link>' +
    e(catalog.settings?.activePromotion?.enabled ? 'Shop Signature 20% off' : 'Explore the Velvet Edition') +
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
    '<a class="collection-tile collection-tile--featured collection-tile--premium" href="/collections/velvet" data-link data-reveal><img src="/images/velvet-maroon-original.jpg" alt="MA premium velvet caps: MA Royale Burgundy and MA Mocha Luxe" loading="lazy"><div><span><small>01 — Plush Velvet</small><strong>The Velvet Collection</strong></span>' +
    icon('diagonal') +
    '</div></a>' +
    '<a class="collection-tile" href="/collections/signature" data-link data-reveal><img src="/images/new-collection-4.jpg" alt="Original MA caps: MA Midnight, MA Monochrome, MA Sandstone and MA Forest Edge" loading="lazy"><div><span><small>02 — Cotton Twill</small><strong>The Signature Collection</strong></span>' +
    icon('diagonal') +
    '</div></a>' +
    '</div></section>' +
    '<section class="section originals"><div class="section-heading"><div><p class="atelier-tag">Signature Originals</p><h2>Always in rotation.</h2></div><p>Four original colourways pairing crisp white crowns with contrasting brims.</p></div><div class="product-grid">' +
    classics.map(productCard).join('') +
    '</div></section>' +
    '<section class="story" id="our-story">' +
    '<div class="story-media"><div class="story-photo"><img src="/images/new-collection-5.jpg" alt="MA Forest Edge cap worn with a forest green hoodie" loading="lazy" data-parallax="10"></div></div>' +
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
    safeURL(catalog.settings.instagram) +
    '" target="_blank" rel="noopener noreferrer">Follow @ma_headware</a></div>' +
    '<div class="community-viewport"><div class="community-track">' +
    '<a class="community-frame" href="https://www.instagram.com/ma_headware/p/DgU0l-goqrU/" target="_blank" rel="noopener noreferrer"><img src="/images/new-collection-1.jpg" alt="MA Mocha Luxe portrait" loading="lazy">' +
    icon('diagonal') +
    '</a>' +
    '<a class="community-frame" href="https://www.instagram.com/ma_headware/p/Df48ObbIf_I/" target="_blank" rel="noopener noreferrer"><img src="/images/new-collection-3.jpg" alt="MA Monochrome cap styled for everyday wear" loading="lazy">' +
    icon('diagonal') +
    '</a>' +
    '<a class="community-frame" href="https://www.instagram.com/ma_headware/p/DfmRlAuCG1s/" target="_blank" rel="noopener noreferrer"><img src="/images/new-collection-5.jpg" alt="MA Forest Edge cap styled with a green hoodie" loading="lazy">' +
    icon('diagonal') +
    '</a>' +
    '<a class="community-frame" href="' +
    safeURL(catalog.settings.instagram) +
    '" target="_blank" rel="noopener noreferrer"><img src="/images/instagram-1.jpg" alt="MA Headware lookbook archive" loading="lazy">' +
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
  const available = enabled(p);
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
    photo(p, {loading: 'eager'}) +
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
    (p.discount?.enabled && p.discount?.promoCode
      ? '<span class="promo-code-chip">Code ' + e(p.discount.promoCode) + '</span>'
      : '') +
    '</div>' +
    (p.urgency?.enabled && p.urgency?.note
      ? '<p class="collection-spotlight-urgency">' + e(p.urgency.note) + '</p>'
      : '') +
    '<div class="collection-spotlight-actions">' +
    (available
      ? '<button type="button" class="button primary" data-buy-now="' +
        e(p.id) +
        '">' +
        e(p.urgency?.ctaLabel || 'Buy now') +
        ' ' +
        icon('arrow') +
        '</button><button type="button" class="button secondary" data-add="' +
        e(p.id) +
        '">Add to bag ' +
        icon('bag') +
        '</button>'
      : '') +
    '<a class="button ' +
    (available ? 'secondary' : 'primary') +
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
  const needle = searchTerm.trim().toLowerCase();
  const shown = catalog.products.filter(
    (p) =>
      (!collectionKey || p.collection === collectionKey) &&
      (collectionKey || shopFilter === 'all' || p.collection === shopFilter) &&
      (!needle ||
        [p.name, p.colour, p.collection, p.subtitle, p.sku].filter(Boolean).join(' ').toLowerCase().includes(needle)),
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
        pageHeading(collectionTag(c), e(c.title), e(c.description)) +
        '</div><div class="collection-cover-media"><img src="' +
        e(imageURL(c.image)) +
        '" alt="' +
        e(c.imageAlt || c.title) +
        '"></div></div>'
      : pageHeading(
          'Catalogue',
          'All headwear.',
          catalog.collections.map((col) => col.title.replace(/^The\s+|\s+Collection$/gi, '')).join(', ') +
            ' silhouettes in daily rotation.',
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
        : '<div class="empty-state"><h2>No caps found.</h2><p>Try a different colour or collection.</p><button type="button" data-clear-search class="button primary">Clear search</button></div>') +
    (otherCollections.length
      ? '<aside class="collection-crosslinks" aria-label="Explore other collections"><div class="collection-crosslinks-head"><p class="atelier-tag">Continue exploring</p><a class="text-link" href="/shop" data-link>View full catalogue</a></div><div class="collection-crosslinks-grid">' +
        otherCollections
          .map((other) => {
            const count = catalog.products.filter((p) => p.collection === other.key).length;
            return (
              '<a class="collection-crosslink" href="/collections/' +
              e(other.key) +
              '" data-link data-reveal><img src="' +
              e(imageURL(other.image)) +
              '" alt="' +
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

function renderSizeAndFitSection(sizeAndFit, igUrl, waUrl) {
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
    safeURL(igUrl) +
    '" target="_blank" rel="noopener noreferrer">Ask MA on Instagram</a>' +
    (waUrl ? ' <a href="' + safeURL(waUrl) + '" target="_blank" rel="noopener noreferrer">WhatsApp</a>' : '') +
    '</p></details>'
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
  let payload = null;
  try {
    payload = await api('/api/products/' + encodeURIComponent(slug));
  } catch (error) {
    if (error.status && error.status !== 404) {
      payload = null;
    } else if (error.status === 404) {
      const localMatch = catalog.products.find((item) => item.slug === slug || item.id === slug);
      if (!localMatch) return {html: notFound(), pdp: null};
    }
  }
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
  const maxLimit = Math.min(10, p.stockQuantity ?? 10);
  if (pdpQuantity > maxLimit) pdpQuantity = Math.max(1, maxLimit);
  const available = enabled(p);
  const soldOut = p.stockStatus === 'sold-out' || p.stockQuantity === 0;
  const badgeText = soldOut ? 'Sold out' : p.badge || (p.isNew ? 'New drop' : '');
  const hasDiscount = !soldOut && Boolean(p.discount?.enabled && (p.discount?.label || (Number.isInteger(p.compareAtPrice) && p.compareAtPrice > p.price)));
  const savingsAmt =
    Number.isInteger(p.discount?.savingsAmount) && p.discount.savingsAmount > 0
      ? p.discount.savingsAmount
      : Number.isInteger(p.compareAtPrice) && Number.isInteger(p.price) && p.compareAtPrice > p.price
        ? p.compareAtPrice - p.price
        : 0;
  const urgencyActive = !soldOut && Boolean(p.urgency?.enabled && (p.urgency?.badgeText || p.urgency?.note));
  const endsAt = p.urgency?.countdownEndsAt || p.discount?.endsAt || catalog.settings?.activePromotion?.endsAt || null;
  const countdownText = formatCountdown(endsAt);
  const stockPct = Number.isInteger(p.stockQuantity)
    ? Math.max(8, Math.min(100, Math.round((p.stockQuantity / Math.max(p.stockQuantity, p.urgency?.lowStockThreshold || 10, 10)) * 100)))
    : 35;
  const buyNowLabel = (p.urgency?.enabled && p.urgency?.ctaLabel) || 'Buy now';
  const bodyHTML = portableText(p.body);
  const waHref = whatsappURL(
    catalog.settings.whatsappNumber,
    'Hi MA Headware, I would like to enquire about ' + p.name + ' (' + p.colour + ').',
  );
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
              photo(p, {image: item, crop: item.crop, alt: item.alt}) +
              '</button>',
          )
          .join('') +
        '</div>'
      : '<div></div>') +
    '<div class="pdp-stage-main"><div class="pdp-main-frame" id="pdp-main-photo" data-flip-id="product-' +
    e(p.slug) +
    '">' +
    photo(p, {image: primaryItem, crop: primaryItem.crop, alt: primaryItem.alt, loading: 'eager'}) +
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
    e(p.name) +
    '</h1>' +
    (p.subtitle ? '<p class="pdp-subtitle">' + e(p.subtitle) + '</p>' : '') +
    '<div class="pdp-colour-row"><span class="pdp-colour">' +
    e(p.colour) +
    '</span>' +
    stockBadge(p) +
    '</div><div class="pdp-price-row"><p class="pdp-price">' +
    priceBlock(p, {showSavings: true}) +
    '</p>' +
    (hasDiscount && (savingsAmt > 0 || p.discount?.promoCode)
      ? '<p class="pdp-offer-meta">' +
        (savingsAmt > 0 ? '<span>Save ' + money(savingsAmt) + '</span>' : '') +
        (p.discount?.promoCode ? '<span class="promo-code-chip">Code ' + e(p.discount.promoCode) + '</span>' : '') +
        '</p>'
      : '') +
    '</div>' +
    (p.price === null
      ? '<p class="price-note">' +
        (p.collection === 'velvet'
          ? 'Premium velvet edition. Message us on Instagram to confirm pricing and reserve yours.'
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
        safeURL(catalog.settings.instagram) +
        '" target="_blank" rel="noopener noreferrer">Ask MA on Instagram</a></p>'
      : '<p class="sizing-note">For sizing or fit guidance, <a href="' +
        safeURL(catalog.settings.instagram) +
        '" target="_blank" rel="noopener noreferrer">ask MA on Instagram</a></p>') +
    (available
      ? '<div class="pdp-purchase"><div class="quantity-control large"><button type="button" data-pdp-quantity="-1" data-product-id="' +
        e(p.id) +
        '" aria-label="Decrease quantity"' +
        (pdpQuantity <= 1 ? ' disabled' : '') +
        '>−</button><span id="pdp-quantity">' +
        pdpQuantity +
        '</span><button type="button" data-pdp-quantity="1" data-product-id="' +
        e(p.id) +
        '" aria-label="Increase quantity"' +
        (pdpQuantity >= maxLimit ? ' disabled' : '') +
        '>+</button></div><button type="button" class="button primary" data-pdp-add="' +
        e(p.id) +
        '">Add to bag ' +
        icon('bag') +
        '</button></div><button type="button" class="buy-now" data-buy-now="' +
        e(p.id) +
        '">' +
        e(buyNowLabel) +
        ' ' +
        icon('arrow') +
        '</button>'
      : '<div class="pdp-unavailable-actions"><a class="button primary wide" href="' +
        safeURL(catalog.settings.instagram) +
        '" target="_blank" rel="noopener noreferrer">' +
        (soldOut ? 'Ask about a restock' : 'Enquire on Instagram') +
        ' ' +
        icon('diagonal') +
        '</a>' +
        (waHref
          ? '<a class="button secondary wide" href="' +
            safeURL(waHref) +
            '" target="_blank" rel="noopener noreferrer">Message on WhatsApp ' +
            icon('diagonal') +
            '</a>'
          : '') +
        '</div>') +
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
    renderSizeAndFitSection(p.sizeAndFit, catalog.settings.instagram, waHref) +
    renderCareSection(p.careInstructions) +
    renderShippingSection(p.shippingAndReturns) +
    '</div>' +
    (p.source
      ? '<a class="source-link" href="' +
        safeURL(p.source) +
        '" target="_blank" rel="noopener noreferrer">See the original MA post ' +
        icon('diagonal') +
        '</a>'
      : '') +
    '</div></div></section>' +
    '<div class="pdp-mobile-bar" aria-label="Quick purchase"><div class="pdp-mobile-bar-meta"><strong>' +
    e(p.name) +
    '</strong><span>' +
    priceBlock(p) +
    (!soldOut && p.urgency?.enabled && p.urgency?.badgeText ? ' · ' + e(p.urgency.badgeText) : '') +
    '</span></div>' +
    (available
      ? '<button type="button" class="button primary" data-buy-now="' + e(p.id) + '">' + e(buyNowLabel) + '</button>'
      : '<a class="button primary" href="' +
        safeURL(catalog.settings.instagram) +
        '" target="_blank" rel="noopener noreferrer">Enquire</a>') +
    '</div>' +
    (related.length
      ? '<section class="section related"><div class="section-heading"><div><p class="atelier-tag">More from the atelier</p><h2>Also in rotation.</h2></div><a href="/shop" data-link class="text-link">All caps</a></div><div class="product-grid">' +
        related.slice(0, 4).map((item) => productCard(item)).join('') +
        '</div></section>'
      : '');

  return {html, pdp: pdpData};
}

function checkoutPage() {
  if (catalog.checkoutEnabled === false) {
    return pageHeading('Storefront preview', 'Explore the collection.', 'Online orders are unavailable in this preview.') + '<section class="section"><a class="button primary" href="/shop" data-link>Continue browsing</a></section>';
  }
  const entries = cartItems(cart, catalog.products);
  if (!entries.length)
    return (
      '<section class="section narrow">' +
      pageHeading('Your bag is empty', 'Find your next statement.', 'Add a cap before heading to checkout.') +
      '<a href="/shop" data-link class="button primary">Shop caps ' +
      icon('arrow') +
      '</a></section>'
    );
  if (entries.some((x) => !x.product || !enabled(x.product)))
    return (
      '<section class="section narrow">' +
      pageHeading(
        'Review required',
        'An item needs attention.',
        'A cap in your bag is unavailable or has an unconfirmed price.',
      ) +
      '<button type="button" class="button primary" data-open-bag>Review my bag</button></section>'
    );
  const methods = catalog.settings.paymentMethods.filter((m) => m.enabled);
  const first = methods[0]?.key;
  if (!first)
    return (
      '<section class="section narrow">' +
      pageHeading('Checkout', 'Ordering is temporarily unavailable.', 'Please contact MA Headware on Instagram.') +
      '</section>'
    );

  return (
    '<section class="section checkout-page"><a class="back-link" href="/shop" data-link>← Continue shopping</a>' +
    pageHeading('Checkout', 'Complete your order.') +
    '<div class="checkout-layout"><form id="checkout-form"><section class="checkout-section"><div class="checkout-title"><span>01</span><h2>Your details</h2></div><div class="form-grid"><label>Full name<input name="name" autocomplete="name" required minlength="2" maxlength="100" placeholder="Your full name"></label><label>Mobile number<input name="phone" type="tel" autocomplete="tel" required pattern="(?:\\+92|0092|92|0)3[0-9]{9}" title="A Pakistani mobile number, e.g. 03001234567" placeholder="0300 1234567"></label><label class="full">Email <span class="optional">(optional)</span><input name="email" type="email" autocomplete="email" maxlength="150" placeholder="you@example.com"></label></div></section><section class="checkout-section"><div class="checkout-title"><span>02</span><h2>Where should we send it?</h2></div><div class="form-grid"><label class="full">Street address<input name="address" autocomplete="street-address" required minlength="10" maxlength="300" placeholder="House, street, neighbourhood"></label><label>City<input name="city" autocomplete="address-level2" required minlength="2" maxlength="100" placeholder="Your city"></label><label>Province / territory<select name="province" autocomplete="address-level1" required><option value="">Select your province</option>' +
    [
      'Punjab',
      'Sindh',
      'Khyber Pakhtunkhwa',
      'Balochistan',
      'Islamabad Capital Territory',
      'Azad Jammu and Kashmir',
      'Gilgit-Baltistan',
    ]
      .map((v) => '<option>' + v + '</option>')
      .join('') +
    '</select></label><label>Postal code <span class="optional">(optional)</span><input name="postalCode" autocomplete="postal-code" inputmode="numeric" maxlength="12"></label><label class="full">Order note <span class="optional">(optional)</span><textarea name="note" rows="2" maxlength="500" placeholder="Anything we should know about your delivery?"></textarea></label></div></section><section class="checkout-section"><div class="checkout-title"><span>03</span><h2>How would you like to pay?</h2></div><div class="payment-options">' +
    methods
      .map(
        (m, i) =>
          '<label class="payment-option"><input type="radio" name="paymentMethod" value="' +
          e(m.key) +
          '" ' +
          (i === 0 ? 'checked' : '') +
          '><span><strong>' +
          e(m.title) +
          '</strong><small>' +
          (m.key === 'cod' ? 'Pay when your cap arrives.' : 'Transfer directly. Verified by MA Headware.') +
          '</small></span><span class="payment-abbreviation">' +
          ({cod: 'COD', bank: 'BANK', easypaisa: 'EP', jazzcash: 'JC'}[m.key] || '') +
          '</span></label>',
      )
      .join('') +
    '</div><div id="payment-instructions">' +
    paymentInstructions(first) +
    '</div></section><label class="consent"><input type="checkbox" name="consent" required><span>I agree to the <a href="/terms" data-link>order terms</a> and <a href="/privacy" data-link>privacy policy</a>. ' +
    (catalog.settings.shippingCharge === null
      ? 'I understand that the delivery charge will be confirmed before dispatch.'
      : '') +
    '</span></label><p id="checkout-error" class="form-error" role="alert" hidden></p><button class="button primary wide" id="place-order" type="submit">Place order ' +
    icon('arrow') +
    '</button><p class="checkout-assurance">Your order is saved before we ask for payment. MA Headware will confirm the order before dispatch.</p></form><aside class="order-summary"><p class="atelier-tag">Order summary</p><h2>Your pieces</h2><div class="checkout-items">' +
    entries
      .map(
        ({product: p, quantity}) =>
          '<div class="checkout-item">' +
          photo(p) +
          '<div><h3>' +
          e(p.name) +
          '</h3><p>' +
          e(p.colour) +
          ' — Qty ' +
          quantity +
          '</p></div><strong>' +
          money(p.price * quantity) +
          '</strong></div>',
      )
      .join('') +
    '</div>' +
    summaryTotals(cartTotal(cart, catalog.products), catalog.settings.shippingCharge) +
    '<a href="/cart" data-link class="edit-bag">Edit your bag</a></aside></div></section>'
  );
}

function paymentInstructions(key) {
  const m = catalog.settings.paymentMethods.find((item) => item.key === key);
  if (!m) return '';
  return (
    '<div class="payment-instructions"><strong>' +
    e(m.title) +
    '</strong><p>' +
    e(m.instructions || 'MA Headware will confirm the payment instructions.') +
    '</p>' +
    (m.key !== 'cod'
      ? (m.accountNumber && m.accountTitle
          ? '<dl><div><dt>Account title</dt><dd>' +
            e(m.accountTitle) +
            '</dd></div>' +
            (m.bankName ? '<div><dt>Bank</dt><dd>' + e(m.bankName) + '</dd></div>' : '') +
            '<div><dt>Account / IBAN</dt><dd>' +
            e(m.accountNumber) +
            '</dd></div></dl>'
          : '<p class="account-pending">Verified account details will follow after your order. Please do not send money until they are confirmed.</p>') +
        '<p>Save your transaction reference or screenshot. You can submit it on your order page for manual verification.</p>'
      : '') +
    (catalog.settings.shippingCharge === null && m.key !== 'cod'
      ? '<p class="account-pending">Wait for your final delivery total before transferring.</p>'
      : '') +
    '</div>'
  );
}

function summaryTotals(subtotal, shipping) {
  return (
    '<div class="summary-line"><span>Subtotal</span><span>' +
    money(subtotal) +
    '</span></div><div class="summary-line"><span>Delivery</span><span>' +
    (shipping === null ? 'To be confirmed' : money(shipping)) +
    '</span></div><div class="summary-line total"><strong>' +
    (shipping === null ? 'Product subtotal' : 'Total') +
    '</strong><strong>' +
    money(subtotal + (shipping ?? 0)) +
    '</strong></div>' +
    (shipping === null
      ? '<p class="quiet">Delivery is additional. MA Headware will confirm the charge before dispatch.</p>'
      : '')
  );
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

async function confirmation(id, version) {
  const token = sessionStorage.getItem('ma-receipt-' + id);
  if (!token)
    return (
      '<section class="section narrow">' +
      pageHeading(
        'Private order receipt',
        'Open your original order tab.',
        'This order needs the private receipt key saved in the browser used at checkout. Contact MA Headware with your order number if you need help.',
      ) +
      '<p class="order-number">' +
      e(id) +
      '</p><a class="button primary" href="/shop" data-link>Continue shopping</a></section>'
    );
  const {order} = await api('/api/orders/' + id, {headers: {Authorization: 'Bearer ' + token}});
  if (version !== routeVersion) return '';
  const manual = order.paymentMethod !== 'cod';
  return (
    '<section class="section confirmation"><div class="confirmation-heading"><span class="confirmation-check">' +
    icon('check') +
    '</span><p class="atelier-tag">Order saved</p><h1>Good choice.<br>Great statement.</h1><p>Thanks, ' +
    e(order.customer.name.split(' ')[0]) +
    '. MA Headware will contact you to confirm your order.</p><span class="order-number">' +
    e(order.id) +
    '</span></div><div class="receipt-layout"><div><h2>' +
    (manual ? 'Your next step: payment' : 'Cash on delivery') +
    '</h2><p class="status-badge">' +
    e(order.paymentStatus.replaceAll('-', ' ')) +
    '</p>' +
    paymentInstructions(order.paymentMethod) +
    (manual
      ? '<form id="payment-proof-form" data-order-id="' +
        e(id) +
        '"><h3>Already made the transfer?</h3><p class="quiet">Add your reference or a receipt. MA Headware will verify the payment before marking it paid.</p><label>Transaction reference<input name="reference" maxlength="100" value="' +
        e(order.transactionReference || '') +
        '" placeholder="Your bank or wallet transaction ID" ' +
        (order.paymentStatus === 'verified' ? 'disabled' : '') +
        '></label><label>Receipt screenshot <span class="optional">(optional)</span><input name="proof" type="file" accept="image/png,image/jpeg,image/webp" ' +
        (order.paymentStatus === 'verified' ? 'disabled' : '') +
        '></label>' +
        (order.hasProof ? '<p class="quiet">' + icon('check') + ' A receipt has been received.</p>' : '') +
        '<p class="form-error" id="proof-error" role="alert" hidden></p><button class="button primary" ' +
        (order.paymentStatus === 'verified' ? 'disabled' : '') +
        '>Submit for verification ' +
        icon('arrow') +
        '</button></form>'
      : '') +
    '<div class="delivery-receipt"><h3>Delivery address</h3><p>' +
    e(order.customer.name) +
    '<br>' +
    e(order.customer.address) +
    '<br>' +
    e(order.customer.city) +
    ', ' +
    e(order.customer.province) +
    '<br>' +
    e(order.customer.phone) +
    '</p></div><a class="text-link" href="' +
    safeURL(catalog.settings.instagram) +
    '" target="_blank" rel="noopener noreferrer">Contact MA Headware</a></div><aside class="order-summary"><h2>Your order</h2>' +
    order.items
      .map(
        (p) =>
          '<div class="checkout-item">' +
          photo(p) +
          '<div><h3>' +
          e(p.name) +
          '</h3><p>' +
          e(p.colour) +
          ' — Qty ' +
          p.quantity +
          '</p></div><strong>' +
          money(p.lineTotal) +
          '</strong></div>',
      )
      .join('') +
    summaryTotals(order.subtotal, order.shipping) +
    '<p class="quiet">Order status: ' +
    e(order.status.replaceAll('-', ' ')) +
    '</p></aside></div><a class="button secondary" href="/shop" data-link>Back to the collection ' +
    icon('arrow') +
    '</a></section>'
  );
}

function information(path) {
  const pages = {
    '/delivery': {
      title: 'Delivery & returns',
      intro: 'From MA to your everyday.',
      sections: [
        [
          'Delivery across Pakistan',
          'We deliver across Pakistan. Your delivery address and phone number are collected at checkout. MA Headware will contact you to confirm availability, the delivery charge and dispatch details.',
        ],
        [
          'Delivery charges',
          catalog.settings.shippingCharge === null
            ? 'The delivery charge has not yet been set. It is additional to your product subtotal and must be agreed with you before dispatch or transfer.'
            : 'The configured delivery charge is ' +
              money(catalog.settings.shippingCharge) +
              '. It is included in your checkout total.',
        ],
        [
          'Cash on delivery & transfers',
          'Choose cash on delivery, bank transfer, Easypaisa or JazzCash at checkout. Bank and wallet transfers are checked manually. Submitting a receipt does not automatically mark a payment as verified.',
        ],
        [
          'Fit, returns & exchanges',
          'Please confirm sizing with MA Headware before ordering. Contact @ma_headware to agree return or exchange arrangements. No return window or eligibility promise has been published on this website.',
        ],
      ],
    },
    '/privacy': {
      title: 'Privacy',
      intro: 'Your details are for your order.',
      sections: [
        [
          'Information we collect',
          'Checkout collects your name, mobile number, delivery address, optional email, order note, selected products and payment method. For manual payments, you may provide a transaction reference and receipt screenshot.',
        ],
        [
          'How we use it',
          'MA Headware uses these details to confirm, fulfil and review your order and verify manual payments. Customer orders and receipts are kept in private server storage, separate from the public product catalogue.',
        ],
        [
          'Your browser',
          'The cart is saved in local storage. Your private receipt key is kept in session storage in the browser used to place the order. No advertising trackers are installed by this storefront.',
        ],
        [
          'Questions or removal requests',
          'Contact MA Headware through the official @ma_headware Instagram account for questions about an order or requests concerning your data.',
        ],
      ],
    },
    '/terms': {
      title: 'Order terms',
      intro: 'A few things before it becomes yours.',
      sections: [
        [
          'Order confirmation',
          'An order number means your order request was saved. MA Headware confirms product availability, delivery charges and dispatch separately. Displayed photographs show the actual posted designs; appearance can vary with lighting and screen settings.',
        ],
        [
          'Prices and delivery',
          'All displayed prices are in Pakistani rupees. Products with an unconfirmed price cannot be checked out. Where delivery is marked “To be confirmed”, it is additional and will be agreed before dispatch or payment.',
        ],
        [
          'Manual payments',
          'Only transfer to account details verified by MA Headware. Choose bank transfer, Easypaisa or JazzCash, then submit a reference or receipt on your order page. A receipt upload is awaiting verification until MA Headware confirms the payment.',
        ],
        [
          'Cash on delivery',
          'With cash on delivery, payment remains due when your order arrives. MA Headware will contact you before dispatch.',
        ],
        [
          'Support',
          'For sizing, availability, cancellations, returns or exchanges, contact @ma_headware on Instagram before dispatch whenever possible.',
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

async function adminPage() {
  try {
    const {orders} = await api('/api/admin/orders');
    return (
      '<section class="section admin-page"><div class="section-heading"><div>' +
      pageHeading('Private portal', 'Orders', orders.length + ' recent orders') +
      '</div><button type="button" id="admin-logout" class="text-link">Sign out</button></div><div class="admin-orders">' +
      (orders.length
        ? orders
            .map(
              (o) =>
                '<article class="admin-order"><header><h2>' +
                e(o.id) +
                '</h2><span>' +
                e(new Date(o.createdAt).toLocaleString('en-PK')) +
                '</span></header><p><strong>' +
                e(o.customer.name) +
                '</strong> — ' +
                e(o.customer.phone) +
                '</p><p>' +
                e(o.customer.address) +
                ', ' +
                e(o.customer.city) +
                ', ' +
                e(o.customer.province) +
                '</p>' +
                o.items
                  .map((i) => '<p>' + i.quantity + ' × ' + e(i.name) + ' / ' + e(i.colour) + ' — ' + money(i.lineTotal) + '</p>')
                  .join('') +
                '<p><strong>' +
                e(o.paymentTitle) +
                '</strong> — ' +
                money(o.total ?? o.subtotal) +
                (o.total === null ? ' + delivery pending' : '') +
                '</p>' +
                (o.transactionReference ? '<p>Transaction reference: ' + e(o.transactionReference) + '</p>' : '') +
                (o.hasProof
                  ? '<a href="/api/admin/orders/' +
                    e(o.id) +
                    '/proof" target="_blank" class="text-link">View private payment receipt</a>'
                  : '') +
                (o.note ? '<p>Note: ' + e(o.note) + '</p>' : '') +
                '<form class="admin-order-form" data-order-id="' +
                e(o.id) +
                '"><label>Order status<select name="status">' +
                ['awaiting-confirmation', 'confirmed', 'dispatched', 'completed', 'cancelled']
                  .map(
                    (s) =>
                      '<option value="' +
                      s +
                      '" ' +
                      (s === o.status ? 'selected' : '') +
                      '>' +
                      s.replaceAll('-', ' ') +
                      '</option>',
                  )
                  .join('') +
                '</select></label><label>Payment status<select name="paymentStatus">' +
                ['due-on-delivery', 'awaiting-transfer', 'awaiting-verification', 'verified']
                  .map(
                    (s) =>
                      '<option value="' +
                      s +
                      '" ' +
                      (s === o.paymentStatus ? 'selected' : '') +
                      '>' +
                      s.replaceAll('-', ' ') +
                      '</option>',
                  )
                  .join('') +
                '</select></label><label>Delivery charge<input name="shipping" type="number" min="0" step="1" value="' +
                (o.shipping ?? '') +
                '" placeholder="Pending"></label><button class="button primary">Save changes</button><p class="form-error" role="alert" hidden></p></form></article>',
            )
            .join('')
        : '<div class="empty-state"><h2>No orders yet.</h2><p>New checkout requests will appear here.</p></div>') +
      '</div></section>'
    );
  } catch (error) {
    if (error.status !== 401) throw error;
    return (
      '<section class="section admin-login">' +
      pageHeading('Private portal', 'Order management', 'Sign in to review orders and verify manual payments.') +
      '<form id="admin-login-form"><label>Admin password<input name="password" type="password" autocomplete="current-password" required></label><p class="form-error" role="alert" hidden></p><button class="button primary">Sign in ' +
      icon('arrow') +
      '</button></form></section>'
    );
  }
}

function updateSeo(seo, noIndex = false) {
  const defaults = catalog?.settings?.defaultSeo || {};
  const title = seo?.metaTitle || defaults.metaTitle || 'MA Headware — Wear your statement.';
  const description =
    seo?.metaDescription ||
    defaults.metaDescription ||
    'MA Headware — Tactile velvet and signature two-tone caps.';
  const ogImage = imageURL(seo?.ogImage || defaults.ogImage || '/images/new-collection-1.jpg');

  document.title = title;
  const setMeta = (selector, attr, value) => {
    const el = document.querySelector(selector);
    if (el && value) el.setAttribute(attr, value);
  };
  setMeta('meta[name="description"]', 'content', description);
  setMeta('meta[property="og:title"]', 'content', title);
  setMeta('meta[property="og:description"]', 'content', description);
  setMeta('meta[property="og:image"]', 'content', ogImage);

  document.querySelector('meta[name="robots"]')?.remove();
  if (noIndex || seo?.noIndex) {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.append(meta);
  }
}

async function render({flipState = null, flipId = null} = {}) {
  const version = ++routeVersion;
  const path = decodeURIComponent(location.pathname);
  let html = '';
  let routeSeo = null;
  let forceNoIndex = false;
  currentPdp = null;

  if (path === '/') {
    html = home();
  } else if (path === '/shop') {
    html = shopPage();
    routeSeo = {metaTitle: 'Shop caps — MA Headware'};
  } else if (path.startsWith('/collections/')) {
    const key = path.split('/')[2];
    const col = catalog.collections.find((c) => c.key === key);
    html = col ? shopPage(key) : notFound();
    routeSeo = col?.seo || {metaTitle: (col?.title || 'Collection') + ' — MA Headware'};
  } else if (path.startsWith('/products/')) {
    const slug = path.split('/')[2];
    const result = await productPage(slug, version);
    if (!result || version !== routeVersion) return;
    html = result.html;
    currentPdp = result.pdp;
    const p = result.pdp?.product;
    routeSeo = p
      ? {
          metaTitle: p.seo?.metaTitle || p.name + ' / ' + p.colour + ' — MA Headware',
          metaDescription: p.seo?.metaDescription || p.description,
          ogImage: p.seo?.ogImage || p.image,
          noIndex: Boolean(p.seo?.noIndex),
        }
      : {metaTitle: 'Page not found — MA Headware'};
  } else if (path === '/checkout') {
    html = checkoutPage();
    routeSeo = {metaTitle: 'Checkout — MA Headware'};
    forceNoIndex = true;
  } else if (path === '/cart') {
    html =
      '<section class="section cart-page">' +
      pageHeading('Atelier bag', 'Your bag.') +
      '<div id="cart-page-content"></div></section>';
    routeSeo = {metaTitle: 'Your bag — MA Headware'};
  } else if (path.startsWith('/order/')) {
    html = await confirmation(path.split('/')[2], version);
    routeSeo = {metaTitle: 'Your order — MA Headware'};
    forceNoIndex = true;
  } else if (path === '/admin') {
    html = await adminPage();
    routeSeo = {metaTitle: 'Orders — MA Headware'};
    forceNoIndex = true;
  } else if (['/delivery', '/privacy', '/terms'].includes(path)) {
    html = information(path);
    routeSeo = {metaTitle: path.slice(1) + ' — MA Headware'};
  } else {
    html = notFound();
    routeSeo = {metaTitle: 'Page not found — MA Headware'};
  }

  if (version !== routeVersion) return;
  cleanupRouteMotion();
  $('#main').innerHTML = html;
  updateSeo(routeSeo, forceNoIndex);

  if (path === '/checkout' && $('#checkout-form')) {
    for (const field of $('#checkout-form').elements) {
      if (!field.name || checkoutDraft[field.name] === undefined) continue;
      if (field.type === 'radio') field.checked = field.value === checkoutDraft[field.name];
      else if (field.type === 'checkbox') field.checked = checkoutDraft[field.name];
      else field.value = checkoutDraft[field.name];
    }
    const method = $('#checkout-form [name="paymentMethod"]:checked');
    if (method) $('#payment-instructions').innerHTML = paymentInstructions(method.value);
  }
  if (path === '/cart') renderCartPage();
  document
    .querySelectorAll('#navigation a')
    .forEach((a) => a.setAttribute('aria-current', a.getAttribute('href') === path ? 'page' : 'false'));

  initRouteMotion({path, flipState, flipId});
}

function renderCartPage() {
  $('#cart-page-content').innerHTML =
    '<div class="cart-page-layout"><div>' +
    $('#bag-items').innerHTML +
    '</div><aside class="order-summary">' +
    $('#bag-summary').innerHTML +
    '</aside></div>';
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
  pdpQuantity = 1;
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
            photo(p) +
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

document.addEventListener('click', async (event) => {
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
  if (button.hasAttribute('data-open-bag')) openDialog($('#bag-dialog'));
  if (button.dataset.heroLook !== undefined) {
    const looks = getHeroLooks();
    const nextIdx = Number(button.dataset.heroLook);
    const look = looks[nextIdx];
    const heroEl = $('.hero');
    if (look && heroEl) {
      activeHeroLook = nextIdx;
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
  if (button.dataset.add) add(button.dataset.add);
  if (button.dataset.pdpAdd) add(button.dataset.pdpAdd, pdpQuantity);
  if (button.dataset.buyNow && add(button.dataset.buyNow, pdpQuantity, false)) await navigate('/checkout');
  if (button.dataset.quantity) {
    const id = button.dataset.quantity;
    const p = product(id);
    const next = (cart[id] || 0) + Number(button.dataset.change);
    if (next > Math.min(10, p?.stockQuantity ?? 10)) {
      notify('This quantity is not available.');
      return;
    }
    if (next <= 0) delete cart[id];
    else cart[id] = next;
    syncCart();
    if (location.pathname === '/cart') renderCartPage();
  }
  if (button.dataset.remove) {
    delete cart[button.dataset.remove];
    syncCart();
    if (location.pathname === '/cart') renderCartPage();
  }
  if (button.dataset.filter) {
    shopFilter = button.dataset.filter;
    await render();
  }
  if (button.hasAttribute('data-clear-search')) {
    searchTerm = '';
    shopFilter = 'all';
    await render();
  }
  if (button.dataset.pdpQuantity) {
    const p = product(button.dataset.productId) || currentPdp?.product;
    const maxLimit = Math.min(10, p?.stockQuantity ?? 10);
    const next = pdpQuantity + Number(button.dataset.pdpQuantity);
    if (next < 1 || next > maxLimit) return;
    pdpQuantity = next;
    $('#pdp-quantity').textContent = next;
    const decBtn = document.querySelector('[data-pdp-quantity="-1"]');
    const incBtn = document.querySelector('[data-pdp-quantity="1"]');
    if (decBtn) decBtn.disabled = pdpQuantity <= 1;
    if (incBtn) incBtn.disabled = pdpQuantity >= maxLimit;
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
  if (button.id === 'admin-logout') {
    await api('/api/admin/logout', {method: 'POST', body: '{}'});
    await render();
  }
});

document.addEventListener('change', async (event) => {
  if (event.target.id === 'sort-products') {
    sort = event.target.value;
    await render();
  }
  if (event.target.name === 'paymentMethod') {
    $('#payment-instructions').innerHTML = paymentInstructions(event.target.value);
  }
});

function rememberCheckout(event) {
  const field = event.target;
  if (field.closest('#checkout-form') && field.name === 'phone') {
    field.value = field.value.replace(/[^0-9+]/g, '');
  }
  if (field.closest('#checkout-form') && field.name && field.type !== 'submit') {
    checkoutDraft[field.name] = field.type === 'checkbox' ? field.checked : field.value;
  }
}
document.addEventListener('input', rememberCheckout);
document.addEventListener('change', rememberCheckout);

document.addEventListener('submit', async (event) => {
  const form = event.target;
  if (
    !['checkout-form', 'payment-proof-form', 'admin-login-form'].includes(form.id) &&
    !form.classList.contains('admin-order-form')
  )
    return;
  event.preventDefault();
  if (form.id === 'checkout-form' && checkoutBusy) return;
  let errorEl = form.querySelector('[role="alert"]');
  errorEl.hidden = true;
  const submit = form.querySelector('button[type="submit"],button:not([type])') || $('#place-order');
  try {
    if (form.id === 'checkout-form') {
      checkoutBusy = true;
      $('#place-order').disabled = true;
      $('#place-order').textContent = 'Saving your order…';
      const values = Object.fromEntries(new FormData(form));
      const payload = {
        customer: {
          name: values.name,
          phone: values.phone.replace(/[\s()-]/g, ''),
          email: values.email,
          address: values.address,
          city: values.city,
          province: values.province,
          postalCode: values.postalCode,
        },
        items: Object.entries(cart).map(([id, quantity]) => ({
          id,
          quantity,
          expectedUnitPrice: product(id)?.price,
        })),
        expectedShipping: catalog.settings.shippingCharge,
        paymentMethod: values.paymentMethod,
        note: values.note,
      };
      const fingerprint = Array.from(
        new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(payload)))),
      )
        .map((n) => n.toString(16).padStart(2, '0'))
        .join('');
      let pending;
      try {
        pending = JSON.parse(sessionStorage.getItem('ma-checkout-pending'));
      } catch {}
      if (pending?.fingerprint !== fingerprint) pending = {fingerprint, key: crypto.randomUUID()};
      sessionStorage.setItem('ma-checkout-pending', JSON.stringify(pending));
      const result = await api('/api/orders', {
        method: 'POST',
        headers: {'Idempotency-Key': pending.key},
        body: JSON.stringify(payload),
      });
      sessionStorage.setItem('ma-receipt-' + result.order.id, result.receiptToken);
      sessionStorage.removeItem('ma-checkout-pending');
      cart = {};
      checkoutDraft = {};
      syncCart();
      await navigate('/order/' + result.order.id);
    } else if (form.id === 'payment-proof-form') {
      submit.disabled = true;
      submit.textContent = 'Submitting…';
      const values = new FormData(form);
      const file = values.get('proof');
      let image;
      if (file?.size) {
        const maxBytes = catalog.maxProofBytes || 4 * 1024 * 1024;
        if (file.size > maxBytes) throw Error('Use a receipt image smaller than ' + Math.round(maxBytes / (1024 * 1024)) + ' MB.');
        image = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }
      const id = form.dataset.orderId;
      await api('/api/orders/' + id + '/payment', {
        method: 'POST',
        headers: {Authorization: 'Bearer ' + sessionStorage.getItem('ma-receipt-' + id)},
        body: JSON.stringify({reference: values.get('reference'), image}),
      });
      await render();
      notify('Payment details received. MA Headware will verify them.');
    } else if (form.id === 'admin-login-form') {
      submit.disabled = true;
      await api('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({password: new FormData(form).get('password')}),
      });
      await render();
    } else {
      submit.disabled = true;
      const v = Object.fromEntries(new FormData(form));
      if (v.shipping === '') delete v.shipping;
      else v.shipping = Number(v.shipping);
      await api('/api/admin/orders/' + form.dataset.orderId, {method: 'PATCH', body: JSON.stringify(v)});
      await render();
      notify('Order updated.');
    }
  } catch (error) {
    if (form.id === 'checkout-form' && error.status === 409) {
      try {
        catalog = await api('/api/catalog');
        renderCart();
        await render();
        errorEl = $('#checkout-error') || errorEl;
      } catch {}
    }
    errorEl.textContent =
      error.name === 'TimeoutError'
        ? 'The response took too long. Try again with the same details; your order will not be duplicated.'
        : error.message;
    errorEl.hidden = false;
    errorEl.scrollIntoView({block: 'center', behavior: 'smooth'});
  } finally {
    checkoutBusy = false;
    if ($('#place-order')) {
      $('#place-order').disabled = false;
      $('#place-order').innerHTML = 'Place order ' + icon('arrow');
    }
    if (form.isConnected && submit) {
      submit.disabled = false;
      if (form.id === 'payment-proof-form') submit.innerHTML = 'Submit for verification ' + icon('arrow');
    }
  }
});

$('#bag-open').addEventListener('click', () => openDialog($('#bag-dialog')));
$('#search-open').addEventListener('click', () => {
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
  pdpQuantity = 1;
  render().catch((error) => notify(error.message));
});
window.addEventListener('storage', (event) => {
  if (event.key === 'ma-headware-bag') {
    cart = loadCart();
    renderCart();
    if (location.pathname === '/cart' || location.pathname === '/checkout') render();
  }
});

$('#year').textContent = new Date().getFullYear();
initHeaderScrollState($('.header'));

try {
  catalog = await api('/api/catalog');
  renderCart();
  await render();
} catch (error) {
  $('#main').innerHTML =
    '<section class="section narrow">' +
    pageHeading('MA Headware', 'The collection is taking a moment.', 'Please try again. Your saved bag will still be here.') +
    '<button type="button" class="button primary" data-retry>Reload the collection ' +
    icon('arrow') +
    '</button></section>';
  console.error(error.message);
}
