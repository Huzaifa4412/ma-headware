import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {normalizeCatalogData, getCatalog, getProductBySlug} from '../server/catalog.mjs';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));

test('Sanity configuration files target project ea6r9zge and dataset production', async () => {
  const projectJson = JSON.parse(await fs.readFile(path.join(root, 'sanity-project.json'), 'utf8'));
  assert.equal(projectJson.projectId, 'ea6r9zge');
  assert.equal(projectJson.dataset, 'production');

  const studioConfig = await fs.readFile(path.join(root, 'studio', 'sanity.config.js'), 'utf8');
  assert.match(studioConfig, /'ea6r9zge'/);
  assert.match(studioConfig, /'production'/);
  assert.doesNotMatch(studioConfig, /g139r3fw/);

  const studioCli = await fs.readFile(path.join(root, 'studio', 'sanity.cli.js'), 'utf8');
  assert.match(studioCli, /'ea6r9zge'/);
  assert.match(studioCli, /'production'/);
  assert.doesNotMatch(studioCli, /g139r3fw/);
});

test('Sanity product, collection, and storeSettings schemas expose all PDP fields', async () => {
  const schemaRaw = await fs.readFile(path.join(root, 'studio', 'schema.json'), 'utf8');
  const schema = JSON.parse(schemaRaw);
  assert.ok(Array.isArray(schema));

  const productSchema = schema.find((entry) => entry.name === 'product');
  assert.ok(productSchema, 'product schema missing from studio/schema.json');
  const productFields = new Set(Object.keys(productSchema.attributes || {}));
  for (const field of [
    'name',
    'subtitle',
    'sku',
    'storefrontId',
    'slug',
    'collection',
    'colour',
    'hex',
    'price',
    'compareAtPrice',
    'isNew',
    'badge',
    'stockStatus',
    'stockQuantity',
    'images',
    'legacyCrop',
    'description',
    'body',
    'details',
    'specifications',
    'sizeAndFit',
    'careInstructions',
    'shippingAndReturns',
    'relatedProducts',
    'source',
    'seo',
  ]) {
    assert.ok(productFields.has(field), `product schema missing field "${field}"`);
  }

  const collectionSchema = schema.find((entry) => entry.name === 'collection');
  assert.ok(collectionSchema, 'collection schema missing');
  const collectionFields = new Set(Object.keys(collectionSchema.attributes || {}));
  for (const field of ['title', 'key', 'slug', 'subtitle', 'description', 'image', 'featured', 'sortOrder', 'seo']) {
    assert.ok(collectionFields.has(field), `collection schema missing field "${field}"`);
  }

  const settingsSchema = schema.find((entry) => entry.name === 'storeSettings');
  assert.ok(settingsSchema, 'storeSettings schema missing');
  const settingsFields = new Set(Object.keys(settingsSchema.attributes || {}));
  for (const field of [
    'storeName',
    'tagline',
    'instagram',
    'whatsappNumber',
    'supportEmail',
    'currency',
    'shippingCharge',
    'paymentMethods',
    'defaultShippingAndReturns',
    'defaultCareInstructions',
    'defaultSeo',
  ]) {
    assert.ok(settingsFields.has(field), `storeSettings schema missing field "${field}"`);
  }
});

test('normalizeCatalogData normalizes PDP fields, primary image promotion, compareAtPrice, and store defaults', () => {
  const normalized = normalizeCatalogData(
    {
      collections: [
        {key: 'suede', title: 'The Suede Collection', slug: 'suede', featured: true, sortOrder: 1},
      ],
      settings: {
        storeName: 'MA Headware',
        defaultCareInstructions: ['Default care step'],
        defaultShippingAndReturns: {
          dispatchWindow: '1-2 business days',
          deliveryEstimate: '2-4 days nationwide',
          shippingNote: 'Standard courier rates apply.',
          returnsPolicy: 'Exchange within 7 days.',
        },
      },
      products: [
        {
          id: 'test-cap',
          sku: 'MA-TEST-1',
          slug: 'test-cap-olive',
          name: 'Test Cap',
          subtitle: 'Subtle brushed finish',
          collection: 'suede',
          colour: 'Olive',
          hex: '#4f5d47',
          price: 1500,
          compareAtPrice: 1800,
          isNew: true,
          badge: 'Limited Drop',
          stockStatus: 'low-stock',
          stockQuantity: 2,
          images: [
            {url: '/images/secondary.jpg', alt: 'Side view', caption: 'Side view', isPrimary: false},
            {url: '/images/primary.jpg', alt: 'Front view', caption: 'Front view', isPrimary: true},
          ],
          description: 'Detailed test cap description.',
          body: [{_type: 'block', _key: 'b1', style: 'normal', markDefs: [], children: [{_type: 'span', text: 'Crafted carefully.', marks: []}]}],
          details: ['6-panel crown', 'Raised embroidery'],
          specifications: [{label: 'Material', value: 'Brushed cotton suede', group: 'materials'}],
          sizeAndFit: {fitSummary: 'One size fits most', sizeRange: '54-61 cm', adjustability: 'Brass buckle'},
          relatedProducts: [
            {id: 'other-cap', slug: 'other-cap', name: 'Other Cap', colour: 'Black', hex: '#111111', price: 1200, image: '/images/other.jpg'},
          ],
          seo: {metaTitle: 'Test Cap Olive'},
        },
        {
          id: 'bad-compare',
          slug: 'bad-compare',
          name: 'Bad Compare',
          collection: 'suede',
          colour: 'Sand',
          price: 1500,
          compareAtPrice: 1200,
          image: '/images/sand.jpg',
          description: 'Invalid compareAtPrice should be cleared.',
        },
      ],
    },
    'sanity',
  );

  assert.equal(normalized.source, 'sanity');
  const cap = normalized.products[0];
  assert.equal(cap.image, '/images/primary.jpg');
  assert.deepEqual(cap.gallery, ['/images/primary.jpg', '/images/secondary.jpg']);
  assert.equal(cap.images[0].isPrimary, true);
  assert.equal(cap.images[1].isPrimary, false);
  assert.equal(cap.compareAtPrice, 1800);
  assert.equal(cap.collectionTitle, 'The Suede Collection');
  assert.deepEqual(cap.careInstructions, ['Default care step']);
  assert.equal(cap.shippingAndReturns.dispatchWindow, '1-2 business days');
  assert.equal(cap.specifications[0].label, 'Material');
  assert.equal(cap.sizeAndFit.sizeRange, '54-61 cm');
  assert.equal(cap.relatedProducts.length, 1);
  assert.equal(cap.seo.metaTitle, 'Test Cap Olive');
  assert.equal(cap.seo.ogImage, '/images/primary.jpg');

  const badCompare = normalized.products[1];
  assert.equal(badCompare.compareAtPrice, null);
});

test('getCatalog and getProductBySlug fall back cleanly and return complete PDP payload', async () => {
  const catalog = await getCatalog({fresh: true});
  assert.ok(['local', 'sanity'].includes(catalog.source));
  assert.ok(catalog.products.length >= 6);
  assert.ok(catalog.collections.length >= 2);

  const pdp = await getProductBySlug('signature-cap-navy');
  assert.ok(pdp);
  assert.equal(pdp.product.id, 'navy');
  assert.equal(pdp.product.slug, 'signature-cap-navy');
  assert.ok(pdp.collection);
  assert.ok(pdp.variants.length >= 4);
  assert.ok(pdp.relatedProducts.length >= 1);
  assert.ok(pdp.product.specifications.length >= 1);
  assert.ok(pdp.product.sizeAndFit?.fitSummary);
  assert.ok(pdp.product.careInstructions.length >= 1);
  assert.ok(pdp.product.shippingAndReturns?.deliveryEstimate);

  const byId = await getProductBySlug('velvet-maroon');
  assert.ok(byId);
  assert.equal(byId.product.slug, 'ma-royale-burgundy');

  const missing = await getProductBySlug('non-existent-cap-slug');
  assert.equal(missing, null);
});

test('Live HTTP server serves storefront HTML, /api/catalog, and /api/products/:slug with PDP fields', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ma-pdp-http-'));
  const child = spawn(process.execPath, ['server/index.mjs', '--production'], {
    cwd: root,
    env: {...process.env, PORT: '5198', HOST: '127.0.0.1', ORDER_DATA_DIR: directory, SANITY_PROJECT_ID: ''},
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const base = 'http://127.0.0.1:5198';
  let log = '';
  child.stdout.on('data', (b) => (log += b));
  child.stderr.on('data', (b) => (log += b));

  try {
    let ready = false;
    for (let i = 0; i < 50; i++) {
      try {
        const res = await fetch(base + '/api/health');
        if (res.ok) {
          ready = true;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(ready, log);

    const homeRes = await fetch(base + '/');
    assert.equal(homeRes.status, 200);
    const homeHtml = await homeRes.text();
    assert.match(homeHtml, /MA Headware/);

    const catalogRes = await fetch(base + '/api/catalog');
    assert.equal(catalogRes.status, 200);
    const catalogBody = await catalogRes.json();
    assert.ok(Array.isArray(catalogBody.products) && catalogBody.products.length >= 6);
    assert.ok(Array.isArray(catalogBody.collections) && catalogBody.collections.length >= 2);
    assert.ok(catalogBody.settings?.storeName);

    const pdpRes = await fetch(base + '/api/products/ma-royale-burgundy');
    assert.equal(pdpRes.status, 200);
    const pdpBody = await pdpRes.json();
    assert.equal(pdpBody.product.id, 'velvet-maroon');
    assert.ok(Array.isArray(pdpBody.product.images) && pdpBody.product.images.length >= 2);
    assert.ok(Array.isArray(pdpBody.product.specifications) && pdpBody.product.specifications.length > 0);
    assert.ok(pdpBody.product.sizeAndFit?.fitSummary);
    assert.ok(Array.isArray(pdpBody.product.careInstructions) && pdpBody.product.careInstructions.length > 0);
    assert.ok(pdpBody.product.shippingAndReturns?.returnsPolicy);
    assert.ok(Array.isArray(pdpBody.variants) && pdpBody.variants.length >= 2);
    assert.ok(Array.isArray(pdpBody.relatedProducts) && pdpBody.relatedProducts.length >= 1);
    assert.ok(pdpBody.product.seo?.metaTitle);

    const missingRes = await fetch(base + '/api/products/does-not-exist');
    assert.equal(missingRes.status, 404);
  } finally {
    const exited = new Promise((resolve) => child.once('exit', resolve));
    child.kill();
    await exited;
    await fs.rm(directory, {recursive: true, force: true});
  }
});

test('Storefront CSS guards against horizontal overflow and keeps product grids uniform', async () => {
  const css = await fs.readFile(path.join(root, 'src', 'shop.css'), 'utf8');
  assert.match(css, /overflow-x:\s*clip/);
  assert.doesNotMatch(css, /calc\([^)]*100vw/);
  assert.match(css, /\.product-photo\s*\{[^}]*aspect-ratio:/s);
});

test('UI redesign tokens, GSAP dependency, Flip hooks, and motion cleanup contract are intact', async () => {
  const pkg = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
  assert.ok(pkg.dependencies?.gsap, 'package.json must declare gsap dependency');

  const motionSrc = await fs.readFile(path.join(root, 'src', 'lib', 'motion.js'), 'utf8');
  assert.match(motionSrc, /gsap\.registerPlugin\(\s*ScrollTrigger\s*,\s*Flip\s*\)/);
  assert.match(motionSrc, /prefers-reduced-motion:\s*reduce/);
  assert.match(motionSrc, /\.revert\(\)/);
  assert.match(motionSrc, /\.kill\(\)/);
  assert.doesNotMatch(motionSrc, /markers:\s*true/);
  for (const fn of [
    'export function captureProductFlip',
    'export function cleanupRouteMotion',
    'export function initRouteMotion',
    'export function animateDialogOpen',
    'export function initHeaderScrollState',
  ]) {
    assert.ok(motionSrc.includes(fn), `motion.js missing ${fn}`);
  }

  const css = await fs.readFile(path.join(root, 'src', 'shop.css'), 'utf8');
  for (const token of ['--obsidian:', '--chalk:', '--gold:', 'Syne', 'Plus Jakarta Sans', '@media (prefers-reduced-motion: reduce)']) {
    assert.ok(css.includes(token), `shop.css missing ${token}`);
  }

  const html = await fs.readFile(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /Syne/);
  assert.match(html, /Plus\+Jakarta\+Sans/);

  const uiSrc = await fs.readFile(path.join(root, 'src', 'lib', 'ui.js'), 'utf8');
  assert.match(uiSrc, /data-flip-id="product-/);

  const mainSrc = await fs.readFile(path.join(root, 'src', 'main.js'), 'utf8');
  assert.match(mainSrc, /from '\.\/lib\/motion\.js'/);
  assert.match(mainSrc, /captureProductFlip\(/);
  assert.match(mainSrc, /cleanupRouteMotion\(\)/);
  assert.match(mainSrc, /initRouteMotion\(/);
  assert.match(mainSrc, /animateDialogOpen\(/);
  assert.match(mainSrc, /initHeaderScrollState\(/);
  assert.match(mainSrc, /id="pdp-main-photo"[^>]*data-flip-id="product-/);
});
