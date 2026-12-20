import {createClient} from '@sanity/client';
import project from '../sanity-project.json' with {type:'json'};
import {
  products as seedProducts,
  collections as seedCollections,
  storeSettings as defaults,
} from '../src/data/catalog.js';

const browser = typeof window !== 'undefined';
const projectId = browser ? project.projectId : process.env.SANITY_PROJECT_ID;
const client = projectId
  ? createClient({
      projectId,
      dataset: browser ? project.dataset : process.env.SANITY_DATASET || project.dataset,
      apiVersion: browser ? '2026-12-01' : process.env.SANITY_API_VERSION || '2026-12-01',
      useCdn: browser,
      perspective: 'published',
      token: browser ? undefined : process.env.SANITY_API_READ_TOKEN || undefined,
      // The client's default timeout is 5 minutes, which would keep the loading
      // screen up that long on a stalled request.
      timeout: browser ? 4500 : 8000,
      maxRetries: browser ? 0 : 1,
    })
  : null;

const CATALOG_QUERY = `{
  "products": *[_type == "product"] | order(isNew desc, name asc, colour asc) {
    "id": coalesce(storefrontId, _id),
    sku,
    "slug": slug.current,
    name,
    subtitle,
    "collection": collection->key,
    "collectionTitle": collection->title,
    colour,
    hex,
    price,
    compareAtPrice,
    "isNew": coalesce(isNew, false),
    badge,
    stockStatus,
    stockQuantity,
    urgency{
      enabled,
      badgeText,
      lowStockThreshold,
      ctaLabel,
      countdownEndsAt,
      note
    },
    discount{
      enabled,
      label,
      percentage,
      amountOff,
      promoCode,
      endsAt
    },
    "images": images[]{
      "url": asset->url,
      alt,
      caption,
      "isPrimary": coalesce(isPrimary, false)
    },
    "crop": legacyCrop,
    description,
    body,
    details,
    specifications[]{
      label,
      value,
      group
    },
    sizeAndFit{
      fitSummary,
      sizeRange,
      crownHeight,
      brimLength,
      adjustability,
      fitNotes
    },
    careInstructions,
    shippingAndReturns{
      dispatchWindow,
      deliveryEstimate,
      shippingNote,
      returnsPolicy
    },
    "relatedProducts": relatedProducts[]->{
      "id": coalesce(storefrontId, _id),
      sku,
      "slug": slug.current,
      name,
      subtitle,
      "collection": collection->key,
      colour,
      hex,
      price,
      compareAtPrice,
      "isNew": coalesce(isNew, false),
      badge,
      stockStatus,
      stockQuantity,
      urgency{
        enabled,
        badgeText,
        lowStockThreshold,
        ctaLabel,
        countdownEndsAt,
        note
      },
      discount{
        enabled,
        label,
        percentage,
        amountOff,
        promoCode,
        endsAt
      },
      "images": images[]{
        "url": asset->url,
        alt,
        caption,
        "isPrimary": coalesce(isPrimary, false)
      },
      "crop": legacyCrop
    },
    source,
    seo{
      metaTitle,
      metaDescription,
      "ogImage": ogImage.asset->url,
      "ogImageAlt": ogImage.alt,
      "noIndex": coalesce(noIndex, false)
    }
  },
  "collections": *[_type == "collection"] | order(coalesce(sortOrder, 999) asc, title asc) {
    key,
    title,
    "slug": slug.current,
    subtitle,
    description,
    "image": image.asset->url,
    "imageAlt": image.alt,
    "featured": coalesce(featured, false),
    sortOrder,
    seo{
      metaTitle,
      metaDescription,
      "ogImage": ogImage.asset->url,
      "ogImageAlt": ogImage.alt,
      "noIndex": coalesce(noIndex, false)
    }
  },
  "settings": *[_type == "storeSettings" && _id == "storeSettings"][0]{
    storeName,
    tagline,
    instagram,
    whatsappNumber,
    supportEmail,
    currency,
    shippingCharge,
    paymentMethods[]{
      key,
      title,
      enabled,
      bankName,
      accountTitle,
      accountNumber,
      instructions
    },
    defaultShippingAndReturns{
      dispatchWindow,
      deliveryEstimate,
      shippingNote,
      returnsPolicy
    },
    defaultCareInstructions,
    defaultUrgency{
      enabled,
      badgeText,
      lowStockThreshold,
      ctaLabel,
      countdownEndsAt,
      note
    },
    activePromotion{
      enabled,
      label,
      bannerText,
      percentage,
      amountOff,
      promoCode,
      ctaLabel,
      endsAt
    },
    defaultSeo{
      metaTitle,
      metaDescription,
      "ogImage": ogImage.asset->url,
      "ogImageAlt": ogImage.alt,
      "noIndex": coalesce(noIndex, false)
    }
  }
}`;

let cached = null;
let expires = 0;
// Last catalogue that really came from Sanity. A failed refresh keeps showing it
// instead of swapping live prices and stock for the built-in seed catalogue.
let lastLive = null;

function cleanString(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function cleanStringArray(value) {
  return Array.isArray(value)
    ? value.map((item) => cleanString(item)).filter(Boolean)
    : [];
}

function normalizeSeo(seo, fallbackImage = null, fallbackAlt = null) {
  const ogImage = cleanString(seo?.ogImage) || cleanString(fallbackImage);
  return {
    metaTitle: cleanString(seo?.metaTitle),
    metaDescription: cleanString(seo?.metaDescription),
    ogImage,
    ogImageAlt: cleanString(seo?.ogImageAlt) || cleanString(fallbackAlt),
    noIndex: Boolean(seo?.noIndex),
  };
}

function normalizeImages(rawImages, fallbackGallery, fallbackImage, label) {
  let entries = [];
  if (Array.isArray(rawImages) && rawImages.length) {
    entries = rawImages
      .filter((item) => item && typeof item.url === 'string' && item.url.trim())
      .map((item, idx) => ({
        url: item.url.trim(),
        alt: cleanString(item.alt) || label,
        caption: cleanString(item.caption),
        isPrimary: Boolean(item.isPrimary),
        _idx: idx,
      }));
  } else if (Array.isArray(fallbackGallery) && fallbackGallery.length) {
    entries = fallbackGallery
      .filter((url) => typeof url === 'string' && url.trim())
      .map((url, idx) => ({
        url: url.trim(),
        alt: label,
        caption: null,
        isPrimary: idx === 0,
        _idx: idx,
      }));
  } else if (typeof fallbackImage === 'string' && fallbackImage.trim()) {
    entries = [
      {
        url: fallbackImage.trim(),
        alt: label,
        caption: null,
        isPrimary: true,
        _idx: 0,
      },
    ];
  }

  const primaryIndex = entries.findIndex((item) => item.isPrimary);
  if (primaryIndex > 0) {
    const [primary] = entries.splice(primaryIndex, 1);
    entries.unshift(primary);
  }
  const normalized = entries.map(({_idx, ...img}, idx) => ({
    ...img,
    isPrimary: primaryIndex >= 0 ? idx === 0 : idx === 0,
  }));

  return {
    image: normalized[0]?.url || cleanString(fallbackImage),
    gallery: normalized.map((img) => img.url),
    images: normalized,
  };
}

function normalizeShippingAndReturns(raw, fallback) {
  const dispatchWindow = cleanString(raw?.dispatchWindow) || cleanString(fallback?.dispatchWindow);
  const deliveryEstimate = cleanString(raw?.deliveryEstimate) || cleanString(fallback?.deliveryEstimate);
  const shippingNote = cleanString(raw?.shippingNote) || cleanString(fallback?.shippingNote);
  const returnsPolicy = cleanString(raw?.returnsPolicy) || cleanString(fallback?.returnsPolicy);
  if (!dispatchWindow && !deliveryEstimate && !shippingNote && !returnsPolicy) return null;
  return {dispatchWindow, deliveryEstimate, shippingNote, returnsPolicy};
}

function normalizeSizeAndFit(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const normalized = {
    fitSummary: cleanString(raw.fitSummary),
    sizeRange: cleanString(raw.sizeRange),
    crownHeight: cleanString(raw.crownHeight),
    brimLength: cleanString(raw.brimLength),
    adjustability: cleanString(raw.adjustability),
    fitNotes: cleanString(raw.fitNotes),
  };
  return Object.values(normalized).some(Boolean) ? normalized : null;
}

function cleanIsoDate(value) {
  const str = cleanString(value);
  if (!str) return null;
  const ms = Date.parse(str);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

function cleanPositiveInt(value) {
  return Number.isInteger(value) && value > 0 ? value : null;
}

function cleanPercentage(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 90
    ? Math.round(value)
    : null;
}

function normalizePrice(price, compareAtPrice) {
  const validPrice = Number.isInteger(price) && price > 0 ? price : null;
  const validCompare =
    validPrice !== null && Number.isInteger(compareAtPrice) && compareAtPrice > validPrice
      ? compareAtPrice
      : null;
  return {price: validPrice, compareAtPrice: validCompare};
}

function normalizeDefaultUrgency(raw, fallback) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const base = fallback && typeof fallback === 'object' ? fallback : {};
  const enabled = typeof source.enabled === 'boolean' ? source.enabled : Boolean(base.enabled);
  const lowStockThreshold =
    cleanPositiveInt(source.lowStockThreshold) ?? cleanPositiveInt(base.lowStockThreshold) ?? 10;
  return {
    enabled,
    badgeText: cleanString(source.badgeText) || cleanString(base.badgeText),
    lowStockThreshold,
    ctaLabel: cleanString(source.ctaLabel) || cleanString(base.ctaLabel) || 'Buy now',
    countdownEndsAt: cleanIsoDate(source.countdownEndsAt) || cleanIsoDate(base.countdownEndsAt),
    note: cleanString(source.note) || cleanString(base.note),
  };
}

function normalizeUrgency(raw, defaultUrgency, {stockStatus, stockQuantity} = {}) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const fallback = defaultUrgency && typeof defaultUrgency === 'object' ? defaultUrgency : {};
  const lowStockThreshold =
    cleanPositiveInt(source.lowStockThreshold) ?? cleanPositiveInt(fallback.lowStockThreshold) ?? 10;
  const hasStockQty = Number.isInteger(stockQuantity) && stockQuantity > 0;
  const isLowStock =
    stockStatus !== 'sold-out' &&
    (stockStatus === 'low-stock' || (hasStockQty && stockQuantity <= lowStockThreshold));

  let enabled = false;
  if (stockStatus !== 'sold-out') {
    if (typeof source.enabled === 'boolean') {
      enabled = source.enabled;
    } else if (isLowStock) {
      enabled = true;
    } else {
      enabled = Boolean(fallback.enabled);
    }
  }

  const badgeText =
    cleanString(source.badgeText) ||
    (isLowStock && hasStockQty ? `Only ${stockQuantity} left` : null) ||
    cleanString(fallback.badgeText);

  return {
    enabled,
    isLowStock,
    badgeText,
    lowStockThreshold,
    ctaLabel: cleanString(source.ctaLabel) || cleanString(fallback.ctaLabel) || 'Buy now',
    countdownEndsAt: cleanIsoDate(source.countdownEndsAt) || cleanIsoDate(fallback.countdownEndsAt),
    note: cleanString(source.note) || cleanString(fallback.note),
  };
}

function normalizeDiscount(raw, {price, compareAtPrice} = {}) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const validPrice = cleanPositiveInt(price);
  const validCompare =
    validPrice !== null && Number.isInteger(compareAtPrice) && compareAtPrice > validPrice
      ? compareAtPrice
      : null;
  const endsAt = cleanIsoDate(source.endsAt);
  const expired = endsAt !== null && Date.parse(endsAt) <= Date.now();

  // A discount is only shown when the shopper can see it in the price itself:
  // a compare-at price above the selling price. Percentage / amount-off fields
  // without one would advertise savings the price does not give.
  if (validCompare === null || source.enabled === false || expired) {
    return {
      enabled: false,
      label: null,
      percentage: null,
      amountOff: null,
      savingsAmount: null,
      promoCode: null,
      endsAt: null,
    };
  }

  const savingsAmount = validCompare - validPrice;
  const percentage = Math.round((savingsAmount / validCompare) * 100);

  return {
    enabled: true,
    label: cleanString(source.label) || `${percentage}% OFF`,
    percentage,
    amountOff: savingsAmount,
    savingsAmount,
    promoCode: cleanString(source.promoCode),
    endsAt,
  };
}

function normalizeActivePromotion(raw, fallback) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const base = fallback && typeof fallback === 'object' ? fallback : {};
  const endsAt = cleanIsoDate(source.endsAt) || cleanIsoDate(base.endsAt);
  const enabled = (source.enabled ?? base.enabled) === true && (!endsAt || Date.parse(endsAt) > Date.now());
  const percentage = cleanPercentage(source.percentage) ?? cleanPercentage(base.percentage);
  const amountOff = cleanPositiveInt(source.amountOff) ?? cleanPositiveInt(base.amountOff);
  return {
    enabled,
    label: cleanString(source.label) || cleanString(base.label),
    bannerText: cleanString(source.bannerText) || cleanString(base.bannerText),
    percentage,
    amountOff,
    promoCode: cleanString(source.promoCode) || cleanString(base.promoCode),
    ctaLabel: cleanString(source.ctaLabel) || cleanString(base.ctaLabel),
    endsAt,
  };
}

function summarizeProduct(raw, settings = defaults) {
  if (!raw || typeof raw !== 'object') return null;
  const id = cleanString(raw.id);
  const slug = cleanString(raw.slug) || id;
  if (!id || !slug) return null;
  const name = cleanString(raw.name) || 'MA Cap';
  const colour = cleanString(raw.colour) || '';
  const {image} = normalizeImages(raw.images, raw.gallery, raw.image, colour ? `${name} — ${colour}` : name);
  const {price, compareAtPrice} = normalizePrice(raw.price, raw.compareAtPrice);
  const stockStatus = ['available', 'low-stock', 'sold-out'].includes(raw.stockStatus) ? raw.stockStatus : 'available';
  const stockQuantity = Number.isInteger(raw.stockQuantity) && raw.stockQuantity >= 0 ? raw.stockQuantity : null;
  return {
    id,
    sku: cleanString(raw.sku) || id.toUpperCase(),
    slug,
    name,
    subtitle: cleanString(raw.subtitle),
    collection: cleanString(raw.collection) || '',
    colour,
    hex: /^#[0-9a-f]{6}$/i.test(raw.hex || '') ? raw.hex : '#43372c',
    price,
    compareAtPrice,
    isNew: Boolean(raw.isNew),
    badge: cleanString(raw.badge),
    stockStatus,
    stockQuantity,
    urgency: normalizeUrgency(raw.urgency, settings?.defaultUrgency, {stockStatus, stockQuantity}),
    discount: normalizeDiscount(raw.discount, {price, compareAtPrice}),
    image,
    crop: cleanString(raw.crop),
  };
}

function normalizeProduct(raw, settings, collectionsByKey) {
  const id = cleanString(raw.id);
  const slug = cleanString(raw.slug) || id;
  const name = cleanString(raw.name) || 'MA Cap';
  const colour = cleanString(raw.colour) || '';
  const label = colour ? `${name} — ${colour}` : name;
  const {image, gallery, images} = normalizeImages(raw.images, raw.gallery, raw.image, label);
  const {price, compareAtPrice} = normalizePrice(raw.price, raw.compareAtPrice);
  const stockStatus = ['available', 'low-stock', 'sold-out'].includes(raw.stockStatus) ? raw.stockStatus : 'available';
  const stockQuantity = Number.isInteger(raw.stockQuantity) && raw.stockQuantity >= 0 ? raw.stockQuantity : null;
  const collectionKey = cleanString(raw.collection) || '';
  const specifications = Array.isArray(raw.specifications)
    ? raw.specifications
        .filter((item) => item && cleanString(item.label) && cleanString(item.value))
        .map((item) => ({
          label: item.label.trim(),
          value: item.value.trim(),
          group: cleanString(item.group),
        }))
    : [];
  const productCare = cleanStringArray(raw.careInstructions);
  const careInstructions = productCare.length
    ? productCare
    : cleanStringArray(settings.defaultCareInstructions);
  const relatedProducts = Array.isArray(raw.relatedProducts)
    ? raw.relatedProducts
        .map((item) => summarizeProduct(item, settings))
        .filter((item) => item && item.id !== id)
        .slice(0, 6)
    : [];

  return {
    id,
    sku: cleanString(raw.sku) || id?.toUpperCase() || '',
    slug,
    name,
    subtitle: cleanString(raw.subtitle),
    collection: collectionKey,
    collectionTitle: cleanString(raw.collectionTitle) || collectionsByKey.get(collectionKey)?.title || null,
    colour,
    hex: /^#[0-9a-f]{6}$/i.test(raw.hex || '') ? raw.hex : '#43372c',
    price,
    compareAtPrice,
    isNew: Boolean(raw.isNew),
    badge: cleanString(raw.badge),
    stockStatus,
    stockQuantity,
    urgency: normalizeUrgency(raw.urgency, settings.defaultUrgency, {stockStatus, stockQuantity}),
    discount: normalizeDiscount(raw.discount, {price, compareAtPrice}),
    image,
    crop: cleanString(raw.crop),
    gallery,
    images,
    description: cleanString(raw.description) || '',
    body: Array.isArray(raw.body) ? raw.body : [],
    details: cleanStringArray(raw.details),
    specifications,
    sizeAndFit: normalizeSizeAndFit(raw.sizeAndFit),
    careInstructions,
    shippingAndReturns: normalizeShippingAndReturns(raw.shippingAndReturns, settings.defaultShippingAndReturns),
    relatedProducts,
    source: cleanString(raw.source),
    seo: normalizeSeo(raw.seo, image, label),
  };
}

function normalizeCollection(raw) {
  return {
    key: cleanString(raw.key) || cleanString(raw.slug) || '',
    title: cleanString(raw.title) || '',
    slug: cleanString(raw.slug) || cleanString(raw.key) || '',
    subtitle: cleanString(raw.subtitle),
    description: cleanString(raw.description) || '',
    image: cleanString(raw.image),
    imageAlt: cleanString(raw.imageAlt) || cleanString(raw.title),
    featured: Boolean(raw.featured),
    sortOrder: Number.isInteger(raw.sortOrder) ? raw.sortOrder : null,
    seo: normalizeSeo(raw.seo, raw.image, raw.imageAlt || raw.title),
  };
}

function normalizeSettings(raw, source) {
  const merged = {...defaults, ...(raw || {})};
  return {
    storeName: cleanString(merged.storeName) || defaults.storeName,
    tagline: cleanString(merged.tagline) || defaults.tagline,
    instagram: cleanString(merged.instagram) || defaults.instagram,
    // Every order button uses this number, so an empty Studio field falls back to the built-in one.
    whatsappNumber: cleanString(raw?.whatsappNumber) || defaults.whatsappNumber || '',
    supportEmail: cleanString(merged.supportEmail) || '',
    currency: cleanString(merged.currency) || defaults.currency,
    shippingCharge:
      Number.isInteger(merged.shippingCharge) && merged.shippingCharge >= 0
        ? merged.shippingCharge
        : null,
    paymentMethods:
      Array.isArray(raw?.paymentMethods) && raw.paymentMethods.length
        ? raw.paymentMethods
        : defaults.paymentMethods,
    defaultShippingAndReturns: normalizeShippingAndReturns(
      raw?.defaultShippingAndReturns,
      defaults.defaultShippingAndReturns,
    ),
    defaultCareInstructions: cleanStringArray(
      raw?.defaultCareInstructions?.length
        ? raw.defaultCareInstructions
        : defaults.defaultCareInstructions,
    ),
    defaultUrgency: normalizeDefaultUrgency(raw?.defaultUrgency, source === 'local' ? defaults.defaultUrgency : null),
    activePromotion: normalizeActivePromotion(raw?.activePromotion, source === 'local' ? defaults.activePromotion : null),
    defaultSeo: normalizeSeo(raw?.defaultSeo, defaults.defaultSeo?.ogImage, defaults.defaultSeo?.ogImageAlt),
  };
}

export function normalizeCatalogData(data, source = 'local') {
  const settings = normalizeSettings(data?.settings, source);
  const collections = (Array.isArray(data?.collections) && data.collections.length
    ? data.collections
    : seedCollections
  ).map(normalizeCollection);
  const collectionsByKey = new Map(collections.map((c) => [c.key, c]));
  const products = (Array.isArray(data?.products) ? data.products : [])
    .filter((p) => p && cleanString(p.id || p.slug))
    .map((p) => normalizeProduct(p, settings, collectionsByKey));
  return {products, collections, settings, source};
}

function localCatalog() {
  // A network outage must not make seed stock and prices orderable.
  const products = browser
    ? seedProducts.map(p => ({...p, price: null, stockQuantity: null, urgency: null}))
    : seedProducts;
  return normalizeCatalogData(
    {products, collections: seedCollections, settings: browser ? {...defaults, activePromotion: {enabled:false}} : defaults},
    'local',
  );
}

export async function getCatalog({fresh = false} = {}) {
  if (!fresh && cached && Date.now() < expires) return cached;
  if (client) {
    try {
      const data = await client.fetch(CATALOG_QUERY);
      if (!data || typeof data !== 'object') throw new Error('Unexpected catalogue response');
      // An empty result is a real answer (everything unpublished): show an empty store, not seed products.
      cached = normalizeCatalogData(data, 'sanity');
      lastLive = cached;
    } catch (error) {
      if (lastLive) {
        console.warn('Sanity fetch failed; keeping the last live catalogue:', error.message);
        cached = lastLive;
      } else {
        console.warn('Sanity fetch failed; falling back to local seed catalogue:', error.message);
        cached = localCatalog();
      }
    }
  } else {
    cached = localCatalog();
  }
  expires = Date.now() + 15000;
  return cached;
}

export async function getProductBySlug(slugOrId, options = {}) {
  const key = cleanString(slugOrId);
  if (!key) return null;
  const catalog = await getCatalog(options);
  const product = catalog.products.find((p) => p.slug === key || p.id === key);
  if (!product) return null;
  const collection = catalog.collections.find((c) => c.key === product.collection) || null;
  const variants = catalog.products.filter((v) => v.collection === product.collection);
  const relatedProducts = product.relatedProducts?.length
    ? product.relatedProducts
    : catalog.products
        .filter((v) => v.id !== product.id)
        .slice(0, 4)
        .map((v) => summarizeProduct(v, catalog.settings));
  return {
    product,
    collection,
    variants,
    relatedProducts,
    settings: catalog.settings,
    source: catalog.source,
  };
}
