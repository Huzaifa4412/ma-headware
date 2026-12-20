// Page titles, descriptions and share images, shared by the browser (src/main.js)
// and the build step that writes per-page HTML for link previews (scripts/prerender.mjs).
// Nothing here may touch the DOM or `location`.

export const SITE_ORIGIN = 'https://www.ma-headware.com';
export const SITE_NAME = 'MA Headware';
export const FALLBACK_SEO = {
  metaTitle: 'MA Headware | Velvet & Two-Tone Caps in Pakistan',
  metaDescription: 'Explore embroidered velvet, suede and cotton twill caps from MA Headware. Compare colours, check fit and order on WhatsApp for delivery across Pakistan.',
  ogImage: '/images/new-collection-1.jpg',
  ogImageAlt: 'MA Headware velvet and signature caps',
};

export const INFO_PAGE_SEO = {
  '/cap-size-guide': {
    metaTitle: 'How to Measure Cap Size in cm — MA Headware',
    metaDescription: 'Measure your head for an adjustable baseball cap. Compare MA velvet cap sizes, strap fit, crown shape and materials before ordering in Pakistan.',
  },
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
  metaTitle: 'Shop Baseball Caps Online in Pakistan | MA Headware',
  metaDescription: 'Every MA Headware cap: plush velvet editions and signature two-tone cotton twill, delivered across Pakistan.',
};

export const NOT_FOUND_SEO = {metaTitle: 'Page not found — MA Headware', noIndex: true};

const clip = (text, max = 160) => {
  const value = String(text || '').replace(/\s+/g, ' ').trim();
  return value.length > max ? value.slice(0, max - 1).trimEnd() + '…' : value;
};

const collections = {
  velvet: ['Velvet Caps in Pakistan | MA Headware', 'Compare Royale Burgundy and Mocha Luxe velvet caps with raised embroidery, adjustable straps and curved visors. Check prices and fit before ordering.'],
  signature: ['Two-Tone Cotton Twill Caps in Pakistan | MA Headware','Explore Signature caps with a cream crown and a black, navy, green or brown brim. Check colour availability and ask about restocks.'],
  suede: ['Suede Caps in Pakistan | MA Headware','Explore the sand and tan MA suede cap. See the colour, view the design and request current pricing and delivery details on WhatsApp.'],
};

export function collectionSeo(col) {
  const [title,description] = collections[col.key] || [];
  return {
    metaTitle: (col.seo?.metaTitle === col.title + ' — ' + SITE_NAME ? title : col.seo?.metaTitle) || title || col.title + ' — ' + SITE_NAME,
    metaDescription: col.seo?.metaDescription || description || clip(col.description),
    ogImage: col.seo?.ogImage || col.image,
    ogImageAlt: col.seo?.ogImageAlt || col.imageAlt || col.title,
    noIndex: Boolean(col.seo?.noIndex),
  };
}

export function productSeo(p) {
  const signature = p.collection === 'signature';
  const title = signature ? p.colour + ' Cotton Twill Cap | MA Signature' :
    p.collection === 'suede' ? p.colour + ' Suede Cap | MA Headware' : null;
  const description = signature ? 'View the ' + p.colour + ' MA Signature baseball cap with a cream crown, contrasting brim and embroidered monogram. Check the price and stock in Pakistan.' : null;
  return {
    metaTitle: p.seo?.metaTitle || title || p.name + (p.colour ? ' (' + p.colour + ')' : '') + ' — ' + SITE_NAME,
    metaDescription: p.seo?.metaDescription || description || clip(p.description || p.subtitle),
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
    noIndex: Boolean(seo?.noIndex ?? defaults.noIndex),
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
