import {SITE_ORIGIN} from './seo.js';
const pageOrigin = globalThis.location?.origin || SITE_ORIGIN;
export const money = (n) =>
  n === null || n === undefined ? 'Price on request' : 'Rs. ' + Number(n).toLocaleString('en-PK');

export const escapeHTML = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

export const icon = (name) => '<svg aria-hidden="true"><use href="#' + escapeHTML(name) + '"/></svg>';

export function safeURL(value) {
  if (!value) return '#';
  try {
    const u = new URL(value, pageOrigin);
    return u.protocol === 'https:' || u.origin === pageOrigin ? u.href : '#';
  } catch {
    return '#';
  }
}

export function whatsappURL(number, text = '') {
  const digits = String(number || '').replace(/\D+/g, '');
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  const query = text ? '?text=' + encodeURIComponent(text) : '';
  return 'https://wa.me/' + digits + query;
}

export function imageURL(url, width = 1200) {
  if (!url) return '/images/new-collection-2-960.webp';
  if (url.startsWith('https://cdn.sanity.io/')) {
    const sep = url.includes('?') ? '&' : '?';
    return url + sep + 'w=' + width + '&auto=format&fit=max&q=76';
  }
  return safeURL(url);
}

export function normalizeGallery(p) {
  const fallbackAlt = (p?.name || 'MA Headware cap') + (p?.colour ? ' — ' + p.colour : '');
  const raw = Array.isArray(p?.images) && p.images.length
    ? p.images
    : Array.isArray(p?.gallery) && p.gallery.length
      ? p.gallery
      : p?.image
        ? [p.image]
        : [];

  return raw
    .map((item, i) => {
      const isObj = item && typeof item === 'object';
      const url = isObj ? item.url : item;
      if (!url) return null;
      return {
        url,
        alt: (isObj && item.alt) || fallbackAlt,
        caption: (isObj && item.caption) || '',
        isPrimary: isObj ? Boolean(item.isPrimary) : i === 0,
        crop: i === 0 ? p?.crop || null : null,
      };
    })
    .filter(Boolean);
}

const SANITY_WIDTHS = [120, 240, 400, 600, 800, 1200, 1600];
const DEFAULT_SIZES = '(max-width: 640px) 100vw, (max-width: 1100px) 50vw, 33vw';

// Sanity can resize on its CDN, so let the browser pick a width instead of always loading 1200px.
export function srcsetAttr(url, sizes) {
  if (!url || !url.startsWith('https://cdn.sanity.io/')) return '';
  return (
    ' srcset="' +
    escapeHTML(SANITY_WIDTHS.map((w) => imageURL(url, w) + ' ' + w + 'w').join(', ')) +
    '" sizes="' +
    escapeHTML(sizes) +
    '"'
  );
}

export function photo(
  p,
  {className = '', image = p?.image, crop = p?.crop, alt = '', loading = 'lazy', sizes = DEFAULT_SIZES} = {},
) {
  const isObj = image && typeof image === 'object';
  const url = isObj ? image.url : image;
  const resolvedAlt = alt || (isObj && image.alt) || p?.images?.[0]?.alt || ((p?.name || 'MA cap') + (p?.colour ? ' — ' + p.colour : ''));
  return (
    '<div class="product-photo ' +
    (crop ? 'montage crop-' + escapeHTML(crop) + ' ' : '') +
    className +
    '"><img src="' +
    escapeHTML(imageURL(url)) +
    '"' +
    srcsetAttr(url, sizes) +
    ' alt="' +
    escapeHTML(resolvedAlt) +
    '" loading="' +
    escapeHTML(loading) +
    '"></div>'
  );
}

export function stockBadge(p) {
  if (!p) return '';
  if (p.stockStatus === 'sold-out' || p.stockQuantity === 0) {
    return '<span class="stock-badge is-sold-out">Sold out</span>';
  }
  if (p.urgency?.enabled && p.urgency?.badgeText) {
    return '<span class="stock-badge is-low">' + escapeHTML(p.urgency.badgeText) + '</span>';
  }
  if (p.stockStatus === 'low-stock' || (Number.isInteger(p.stockQuantity) && p.stockQuantity > 0 && p.stockQuantity <= 3)) {
    const qtyText = Number.isInteger(p.stockQuantity) ? ' · ' + p.stockQuantity + ' left' : '';
    return '<span class="stock-badge is-low">Low stock' + escapeHTML(qtyText) + '</span>';
  }
  if (p.price === null || p.price === undefined) {
    return '<span class="stock-badge is-enquiry">Price on request</span>';
  }
  const qtyText = Number.isInteger(p.stockQuantity) ? ' · ' + p.stockQuantity + ' in stock' : '';
  return '<span class="stock-badge is-available">In stock' + escapeHTML(qtyText) + '</span>';
}

export function priceBlock(p, {showSavings = false} = {}) {
  const hasPrice = Number.isInteger(p?.price) && p.price > 0;
  const hasCompare = hasPrice && Number.isInteger(p?.compareAtPrice) && p.compareAtPrice > p.price;
  if (!hasCompare) {
    return '<span class="price-current">' + money(p?.price ?? null) + '</span>';
  }
  const pct = Math.round(((p.compareAtPrice - p.price) / p.compareAtPrice) * 100);
  const label = (p.discount?.enabled && p.discount?.label) || (pct > 0 ? 'Save ' + pct + '%' : '');
  return (
    '<span class="price-current">' +
    money(p.price) +
    '</span><s class="price-compare">' +
    money(p.compareAtPrice) +
    '</s>' +
    (showSavings && label ? '<span class="price-savings">' + escapeHTML(label) + '</span>' : '')
  );
}

export function formatCountdown(isoDate) {
  if (!isoDate) return null;
  const target = Date.parse(isoDate);
  if (!Number.isFinite(target)) return null;
  const diff = target - Date.now();
  if (diff <= 0) return null;
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (days > 0) return days + 'd ' + pad(hours) + 'h ' + pad(mins) + 'm';
  return pad(hours) + 'h ' + pad(mins) + 'm ' + pad(secs) + 's';
}

// Links the Studio allows in rich text: http(s), mailto and tel. Links to this
// site stay in the app (data-link); other websites open in a new tab.
export function richTextLink(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  if (/^(mailto|tel):/i.test(raw)) return {href: raw, kind: 'contact'};
  try {
    const u = new URL(raw, pageOrigin);
    if (u.origin === pageOrigin) return {href: u.pathname + u.search + u.hash, kind: 'internal'};
    if (u.protocol === 'https:' || u.protocol === 'http:') return {href: u.href, kind: 'external'};
  } catch {
    // fall through
  }
  return null;
}

function renderSpan(span, markDefs = []) {
  let out = escapeHTML(span?.text || '');
  const marks = Array.isArray(span?.marks) ? span.marks : [];
  for (const mark of marks) {
    if (mark === 'strong') out = '<strong>' + out + '</strong>';
    else if (mark === 'em') out = '<em>' + out + '</em>';
    else if (mark === 'code') out = '<code>' + out + '</code>';
    else if (mark === 'underline') out = '<u>' + out + '</u>';
    else {
      const def = markDefs.find((d) => d?._key === mark);
      const link = richTextLink(def?.href);
      if (link) {
        out =
          '<a href="' +
          escapeHTML(link.href) +
          '"' +
          (link.kind === 'external' ? ' target="_blank" rel="noopener noreferrer"' : link.kind === 'internal' ? ' data-link' : '') +
          '>' +
          out +
          '</a>';
      }
    }
  }
  return out;
}

/**
 * Safely renders Sanity Portable Text blocks into semantic HTML.
 */
export function portableText(blocks) {
  if (!Array.isArray(blocks) || !blocks.length) return '';
  const html = [];
  let listTag = null;

  const closeList = () => {
    if (listTag) {
      html.push('</' + listTag + '>');
      listTag = null;
    }
  };

  for (const block of blocks) {
    if (!block || block._type !== 'block') continue;
    const inner = (block.children || []).map((child) => renderSpan(child, block.markDefs)).join('');
    if (!inner.trim()) continue;

    if (block.listItem) {
      const tag = block.listItem === 'number' ? 'ol' : 'ul';
      if (listTag && listTag !== tag) closeList();
      if (!listTag) {
        listTag = tag;
        html.push('<' + tag + '>');
      }
      html.push('<li>' + inner + '</li>');
      continue;
    }

    closeList();
    const style = block.style || 'normal';
    if (style === 'h2' || style === 'h3' || style === 'h4' || style === 'blockquote') {
      html.push('<' + style + '>' + inner + '</' + style + '>');
    } else {
      html.push('<p>' + inner + '</p>');
    }
  }
  closeList();
  return html.join('');
}

export function canBuy(p) {
  return p && Number.isInteger(p.price) && p.price > 0 && p.stockStatus !== 'sold-out' && p.stockQuantity !== 0;
}

export function productCard(p, {showSubtitle = false} = {}) {
  const soldOut = p.stockStatus === 'sold-out' || p.stockQuantity === 0;
  const premium = p.collection === 'velvet';
  const hasDiscount = !soldOut && Boolean(p.discount?.enabled && p.discount?.label);
  const badgeText = soldOut ? 'Sold out' : hasDiscount ? p.discount.label : p.badge || (p.isNew ? 'New drop' : '');
  const urgencyText = !soldOut && p.urgency?.enabled && p.urgency?.badgeText ? p.urgency.badgeText : '';
  const swatch = /^#[0-9a-f]{6}$/i.test(p.hex) ? p.hex : '#0F0E0D';

  return (
    '<article class="product-card' +
    (premium ? ' product-card--premium' : '') +
    '" data-reveal>' +
    '<a class="product-photo-link" href="/products/' +
    escapeHTML(p.slug) +
    '" data-link data-flip-id="product-' +
    escapeHTML(p.slug) +
    '">' +
    photo(p, {sizes: p.crop ? '(max-width: 750px) 144vw, 75vw' : showSubtitle ? DEFAULT_SIZES : '(max-width: 750px) 48vw, 25vw'}) +
    (badgeText
      ? '<span class="product-label' +
        (hasDiscount ? ' product-label--discount' : '') +
        '">' +
        escapeHTML(badgeText) +
        '</span>'
      : '') +
    '<span class="product-view" aria-hidden="true">' +
    icon('diagonal') +
    '</span></a>' +
    '<div class="product-card-info">' +
    '<a href="/products/' +
    escapeHTML(p.slug) +
    '" data-link><h3>' +
    escapeHTML(p.name) +
    '</h3><p>' +
    escapeHTML(p.colour) +
    '</p>' +
    (showSubtitle && p.subtitle ? '<p class="product-card-subtitle">' + escapeHTML(p.subtitle) + '</p>' : '') +
    '</a>' +
    '<span class="product-price">' +
    priceBlock(p) +
    '</span>' +
    '</div>' +
    '<div class="product-card-bottom">' +
    '<span class="card-swatch-group"><span class="colour-dot" style="--swatch:' +
    escapeHTML(swatch) +
    '"></span>' +
    (urgencyText ? '<span class="card-urgency">' + escapeHTML(urgencyText) + '</span>' : '') +
    '</span>' +
    (canBuy(p) ? '<button class="quick-add" data-add="' + escapeHTML(p.id) + '">+ Add to cart</button>' :
      '<a href="/products/' +
        escapeHTML(p.slug) +
        '" data-link class="quick-add">' +
        (soldOut ? 'View piece' : premium ? 'Explore velvet' : 'Discover piece') +
        '</a>') +
    '</div></article>'
  );
}
