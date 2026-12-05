import {createClient} from '@sanity/client';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {products, collections, storeSettings} from '../src/data/catalog.js';

const project = JSON.parse(await fs.readFile('sanity-project.json', 'utf8'));
const local = JSON.parse(
  await fs.readFile(path.join(os.homedir(), '.config/sanity/config.json'), 'utf8').catch(() => '{}'),
);
const token = process.env.SANITY_API_WRITE_TOKEN || local.authToken;
if (!token) throw Error('Sign in to Sanity or provide SANITY_API_WRITE_TOKEN.');

const projectId = process.env.SANITY_PROJECT_ID || project.projectId;
const dataset = process.env.SANITY_DATASET || project.dataset || 'production';
const upsert = process.argv.includes('--upsert');
const collectionKey = process.argv.find((arg) => arg.startsWith('--collection='))?.slice('--collection='.length);
const selectedCollections = collectionKey ? collections.filter((c) => c.key === collectionKey) : collections;
const selectedProducts = collectionKey ? products.filter((p) => p.collection === collectionKey) : products;
if (!selectedCollections.length) throw new Error('Unknown collection: ' + collectionKey);

const client = createClient({
  projectId,
  dataset,
  apiVersion: process.env.SANITY_API_VERSION || '2026-12-01',
  useCdn: false,
  perspective: 'published',
  token,
});

const assetCache = new Map();
async function upload(file) {
  if (!file) return null;
  if (assetCache.has(file)) return assetCache.get(file);
  const filename = path.basename(file);
  const original = await client.fetch(
    '*[_type == "sanity.imageAsset" && originalFilename == $filename][0]',
    {filename},
  );
  const asset =
    original ||
    (await client.assets.upload('image', await fs.readFile(path.join('public', file.replace(/^\/+/, ''))), {
      filename,
    }));
  assetCache.set(file, asset._id);
  return asset._id;
}

async function buildSeo(seo) {
  if (!seo) return undefined;
  const ogAssetId = seo.ogImage ? await upload(seo.ogImage) : null;
  return {
    _type: 'seo',
    metaTitle: seo.metaTitle || undefined,
    metaDescription: seo.metaDescription || undefined,
    noIndex: Boolean(seo.noIndex),
    ...(ogAssetId
      ? {
          ogImage: {
            _type: 'image',
            alt: seo.ogImageAlt || undefined,
            asset: {_type: 'reference', _ref: ogAssetId},
          },
        }
      : {}),
  };
}

const collectionRefs = {};
for (const c of selectedCollections) {
  const existing = await client.fetch('*[_type == "collection" && key == $key][0]', {key: c.key});
  if (existing && !upsert) {
    collectionRefs[c.key] = existing._id;
    continue;
  }
  const imageAssetId = await upload(c.image);
  const doc = {
    _type: 'collection',
    title: c.title,
    key: c.key,
    slug: {_type: 'slug', current: c.slug},
    subtitle: c.subtitle || undefined,
    description: c.description || undefined,
    featured: Boolean(c.featured),
    sortOrder: Number.isInteger(c.sortOrder) ? c.sortOrder : undefined,
    ...(imageAssetId
      ? {
          image: {
            _type: 'image',
            alt: c.imageAlt || c.title,
            asset: {_type: 'reference', _ref: imageAssetId},
          },
        }
      : {}),
    seo: await buildSeo(c.seo),
  };
  if (existing) {
    collectionRefs[c.key] = existing._id;
    if (upsert) {
      await client.patch(existing._id).set(doc).commit();
    }
  } else {
    const createdCollection = await client.create(doc);
    collectionRefs[c.key] = createdCollection._id;
  }
}

let created = 0;
let updated = 0;
const productDocIds = {};

for (const p of selectedProducts) {
  const existing = await client.fetch('*[_type == "product" && sku == $sku][0]', {sku: p.sku});
  if (existing && !upsert) {
    productDocIds[p.id] = existing._id;
    continue;
  }

  const imageEntries = Array.isArray(p.images) && p.images.length
    ? p.images
    : (p.gallery || []).map((url, idx) => ({
        url,
        alt: `${p.name} — ${p.colour}`,
        caption: undefined,
        isPrimary: idx === 0,
      }));

  const images = [];
  for (const [i, entry] of imageEntries.entries()) {
    const assetId = await upload(entry.url);
    if (!assetId) continue;
    images.push({
      _type: 'image',
      _key: 'image-' + i,
      alt: entry.alt || `${p.name} — ${p.colour}`,
      ...(entry.caption ? {caption: entry.caption} : {}),
      isPrimary: Boolean(entry.isPrimary),
      asset: {_type: 'reference', _ref: assetId},
    });
  }

  const doc = {
    _type: 'product',
    name: p.name,
    subtitle: p.subtitle || undefined,
    sku: p.sku,
    storefrontId: p.id,
    slug: {_type: 'slug', current: p.slug},
    collection: {_type: 'reference', _ref: collectionRefs[p.collection]},
    colour: p.colour,
    hex: p.hex,
    price: p.price ?? undefined,
    compareAtPrice: p.compareAtPrice ?? undefined,
    isNew: Boolean(p.isNew),
    badge: p.badge || undefined,
    stockStatus: p.stockStatus || 'available',
    stockQuantity: Number.isInteger(p.stockQuantity) ? p.stockQuantity : undefined,
    images,
    legacyCrop: p.crop || undefined,
    description: p.description,
    body: Array.isArray(p.body) && p.body.length ? p.body : undefined,
    details: Array.isArray(p.details) ? p.details : undefined,
    specifications: Array.isArray(p.specifications)
      ? p.specifications.map((spec, i) => ({
          _type: 'specificationItem',
          _key: 'spec-' + i,
          label: spec.label,
          value: spec.value,
          ...(spec.group ? {group: spec.group} : {}),
        }))
      : undefined,
    sizeAndFit: p.sizeAndFit ? {_type: 'sizeAndFit', ...p.sizeAndFit} : undefined,
    careInstructions: Array.isArray(p.careInstructions) ? p.careInstructions : undefined,
    shippingAndReturns: p.shippingAndReturns
      ? {_type: 'shippingAndReturns', ...p.shippingAndReturns}
      : undefined,
    source: p.source || undefined,
    seo: await buildSeo(p.seo),
  };

  if (existing) {
    await client.patch(existing._id).set(doc).commit();
    productDocIds[p.id] = existing._id;
    updated++;
  } else {
    const createdProduct = await client.create(doc);
    productDocIds[p.id] = createdProduct._id;
    created++;
  }
}

if (collectionKey) {
  const related = selectedProducts.flatMap((p) => p.relatedProducts || []);
  const referenced = await client.fetch(
    '*[_type == "product" && sku in $skus]{_id, sku}',
    {skus: [...new Set(related.map((p) => p.sku))]},
  );
  const idsBySku = new Map(referenced.map(({sku, _id}) => [sku, _id]));
  for (const p of related) productDocIds[p.id] ??= idsBySku.get(p.sku);
}

for (const p of selectedProducts) {
  const docId = productDocIds[p.id];
  if (!docId || !Array.isArray(p.relatedProducts) || !p.relatedProducts.length) continue;
  const refs = p.relatedProducts
    .map((rel, i) => {
      const refId = productDocIds[rel.id];
      return refId ? {_type: 'reference', _ref: refId, _key: 'rel-' + i} : null;
    })
    .filter(Boolean);
  if (!refs.length) continue;
  if (upsert) {
    await client.patch(docId).set({relatedProducts: refs}).commit();
  } else {
    await client.patch(docId).setIfMissing({relatedProducts: refs}).commit();
  }
}

if (!collectionKey) {
  const settingsDoc = {
    _id: 'storeSettings',
    _type: 'storeSettings',
    storeName: storeSettings.storeName,
    tagline: storeSettings.tagline || undefined,
    instagram: storeSettings.instagram,
    whatsappNumber: storeSettings.whatsappNumber || undefined,
    supportEmail: storeSettings.supportEmail || undefined,
    currency: storeSettings.currency || 'PKR',
    shippingCharge: storeSettings.shippingCharge ?? undefined,
    paymentMethods: storeSettings.paymentMethods.map((m) => ({
      ...m,
      _type: 'paymentAccount',
      _key: m.key,
    })),
    defaultShippingAndReturns: storeSettings.defaultShippingAndReturns
      ? {_type: 'shippingAndReturns', ...storeSettings.defaultShippingAndReturns}
      : undefined,
    defaultCareInstructions: Array.isArray(storeSettings.defaultCareInstructions)
      ? storeSettings.defaultCareInstructions
      : undefined,
    defaultSeo: await buildSeo(storeSettings.defaultSeo),
  };

  await client.createIfNotExists(settingsDoc);
  if (upsert) {
    // Only overwrite the fields this import manages. createOrReplace would also
    // wipe settings edited in Studio, such as the promotion and urgency defaults.
    const {_id, _type, ...managed} = settingsDoc;
    const fields = Object.fromEntries(Object.entries(managed).filter(([, value]) => value !== undefined));
    await client.patch(_id).set(fields).commit();
  }
}

console.log(
  JSON.stringify({
    projectId,
    dataset,
    createdProducts: created,
    updatedProducts: updated,
    publishedProducts: await client.fetch('count(*[_type == "product"])'),
  }),
);
