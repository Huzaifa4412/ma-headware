// Page titles, descriptions and share images, shared by the browser (src/main.js)
// and the build step that writes per-page HTML for link previews (scripts/prerender.mjs).
// Nothing here may touch the DOM or `location`.

export const SITE_NAME = 'MA Headware';
export const FALLBACK_SEO = {
  metaTitle: 'MA Headware — Wear your statement.',
  metaDescription: 'MA Headware — Tactile velvet and signature two-tone caps crafted for everyday rotation across Pakistan.',
  ogImage: '/images/new-collection-1.jpg',
  ogImageAlt: 'MA Headware velvet and signature caps',
};

export const INFO_PAGE_SEO = {
  '/delivery': {
    metaTitle: 'Delivery & returns — MA Headware',
    metaDescription: 'Delivery across Pakistan, delivery charges, payment options and returns for MA Headware caps.',
  },
  '/privacy': {
    metaTitle: 'Privacy — MA Headware',
    metaDescription: 'How MA Headware handles the details you share when you enquire or order.',
  },
  '/terms': {
    metaTitle: 'Order terms — MA Headware',
    metaDescription: 'Order, payment, cancellation and exchange terms for MA Headware caps.',
  },
};

export const SHOP_SEO = {
  metaTitle: 'Shop caps — MA Headware',
  metaDescription: 'Every MA Headware cap: plush velvet editions and signature two-tone cotton twill, delivered across Pakistan.',
};

export const NOT_FOUND_SEO = {metaTitle: 'Page not found — MA Headware', noIndex: true};

const clip = (text, max = 160) => {
  const value = String(text || '').replace(/\s+/g, ' ').trim();
  return value.length > max ? value.slice(0, max - 1).trimEnd() + '…' : value;
};

export function collectionSeo(col) {
  return {
    metaTitle: col.seo?.metaTitle || col.title + ' — ' + SITE_NAME,
    metaDescription: col.seo?.metaDescription || clip(col.description),
    ogImage: col.seo?.ogImage || col.image,
    ogImageAlt: col.seo?.ogImageAlt || col.imageAlt || col.title,
    noIndex: Boolean(col.seo?.noIndex),
  };
}

export function productSeo(p) {
  return {
    metaTitle: p.seo?.metaTitle || p.name + (p.colour ? ' (' + p.colour + ')' : '') + ' — ' + SITE_NAME,
    metaDescription: p.seo?.metaDescription || clip(p.description || p.subtitle),
    ogImage: p.seo?.ogImage || p.image,
    ogImageAlt: p.seo?.ogImageAlt || p.name + (p.colour ? ' — ' + p.colour : ''),
    noIndex: Boolean(p.seo?.noIndex),
  };
}

/** Fills gaps from the store's default SEO, then the built-in fallback. */
export function resolveSeo(seo, defaults = {}) {
  return {
    title: seo?.metaTitle || defaults.metaTitle || FALLBACK_SEO.metaTitle,
    description: seo?.metaDescription || defaults.metaDescription || FALLBACK_SEO.metaDescription,
    image: seo?.ogImage || defaults.ogImage || FALLBACK_SEO.ogImage,
    imageAlt: seo?.ogImageAlt || defaults.ogImageAlt || FALLBACK_SEO.ogImageAlt,
    noIndex: Boolean(seo?.noIndex),
  };
}

/** Absolute share-image URL. Sanity images are resized (not cropped, so the cap stays in frame). */
export function shareImageURL(url, origin) {
  if (!url) return origin + FALLBACK_SEO.ogImage;
  if (url.startsWith('https://cdn.sanity.io/')) {
    return url + (url.includes('?') ? '&' : '?') + 'w=1200&fit=max&q=80&auto=format';
  }
  if (/^https:\/\//i.test(url)) return url;
  return origin + (url.startsWith('/') ? url : '/' + url);
}
