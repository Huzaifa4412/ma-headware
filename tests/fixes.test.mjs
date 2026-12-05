import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeCatalogData} from '../server/catalog.mjs';
import {productSeo, resolveSeo, shareImageURL} from '../src/lib/seo.js';

globalThis.location ??= {origin: 'https://shop.example'};
const {richTextLink, portableText, priceBlock} = await import('../src/lib/ui.js');

const productWith = (fields) =>
  normalizeCatalogData({products: [{id: 'cap', slug: 'cap', name: 'Cap', colour: 'Black', ...fields}]}, 'sanity')
    .products[0];

test('discount badge only appears when the compare-at price really shows a saving', () => {
  const noCompare = productWith({price: 1200, discount: {enabled: true, percentage: 20, amountOff: 300}});
  assert.equal(noCompare.discount.enabled, false, 'percentage alone must not advertise a saving');
  assert.equal(noCompare.discount.label, null);
  assert.doesNotMatch(priceBlock(noCompare, {showSavings: true}), /OFF|Save/);

  const real = productWith({price: 1200, compareAtPrice: 1500, discount: {enabled: true}});
  assert.equal(real.discount.enabled, true);
  assert.equal(real.discount.label, '20% OFF');
  assert.equal(real.discount.savingsAmount, 300);

  const turnedOff = productWith({price: 1200, compareAtPrice: 1500, discount: {enabled: false}});
  assert.equal(turnedOff.discount.enabled, false);

  const expired = productWith({price: 1200, compareAtPrice: 1500, discount: {enabled: true, endsAt: '2020-01-01T00:00:00Z'}});
  assert.equal(expired.discount.enabled, false, 'an ended offer loses its badge');
});

test('an empty Sanity catalogue stays empty instead of showing seed products', () => {
  const catalog = normalizeCatalogData({products: [], collections: [], settings: null}, 'sanity');
  assert.equal(catalog.products.length, 0);
  assert.equal(catalog.source, 'sanity');
});

test('rich-text links keep site links in the app and allow mailto, tel and http', () => {
  assert.deepEqual(richTextLink('https://shop.example/delivery'), {href: '/delivery', kind: 'internal'});
  assert.deepEqual(richTextLink('/products/cap'), {href: '/products/cap', kind: 'internal'});
  assert.deepEqual(richTextLink('mailto:hello@example.com'), {href: 'mailto:hello@example.com', kind: 'contact'});
  assert.deepEqual(richTextLink('tel:+923001234567'), {href: 'tel:+923001234567', kind: 'contact'});
  assert.equal(richTextLink('http://other.example/x').kind, 'external');
  assert.equal(richTextLink('javascript:alert(1)'), null);

  const html = portableText([
    {
      _type: 'block',
      markDefs: [{_key: 'a', href: 'https://shop.example/delivery'}],
      children: [{text: 'delivery', marks: ['a']}],
    },
  ]);
  assert.match(html, /<a href="\/delivery" data-link>delivery<\/a>/);
  assert.doesNotMatch(html, /target="_blank"/);
});

test('page SEO uses product details and absolute share images', () => {
  const p = productWith({price: 1200, description: 'A cap.', image: '/images/cap.jpg'});
  const meta = resolveSeo(productSeo(p));
  assert.equal(meta.title, 'Cap (Black) — MA Headware');
  assert.equal(meta.description, 'A cap.');
  assert.equal(shareImageURL('/images/cap.jpg', 'https://shop.example'), 'https://shop.example/images/cap.jpg');
  assert.match(shareImageURL('https://cdn.sanity.io/images/x/y/a.jpg', 'https://shop.example'), /^https:\/\/cdn\.sanity\.io\/.+\?w=1200/);
});

test('WhatsApp order hand-off carries the product, quantity, price and link', async () => {
  const {orderMessage, orderLink, formatPhone, clampQuantity, pageMessage} = await import('../src/lib/whatsapp.js');
  const p = productWith({price: 1200, compareAtPrice: 1500, sku: 'MA-NAVY', stockQuantity: 3});
  const settings = {paymentMethods: [{title: 'Cash on delivery', enabled: true}, {title: 'Bank transfer', enabled: false}]};
  const text = orderMessage(p, {quantity: 2, url: 'https://shop.example/products/cap', settings});
  assert.match(text, /\*Cap — Black\*/);
  assert.match(text, /SKU: MA-NAVY/);
  assert.match(text, /Quantity: 2/);
  assert.match(text, /Price: Rs\. 1,200 each, Rs\. 2,400 total \(20% OFF\)/);
  assert.match(text, /Link: https:\/\/shop\.example\/products\/cap/);
  assert.match(text, /Payment \(Cash on delivery\): /);

  assert.equal(clampQuantity(9, p), 3, 'quantity is capped at the stock left');
  assert.equal(clampQuantity(0, p), 1);
  assert.equal(formatPhone('+92 331 8731586'), '+92 331 8731586');

  const link = orderLink('+92 331 8731586', p, {quantity: 1});
  assert.ok(link.startsWith('https://wa.me/923318731586?text='));
  assert.match(decodeURIComponent(link.split('?text=')[1]), /Quantity: 1/);

  const soldOut = productWith({price: 1200, stockStatus: 'sold-out'});
  assert.match(orderMessage(soldOut), /coming back in stock/);
  assert.match(orderMessage(productWith({})), /Price: please confirm/);
  assert.match(pageMessage({kind: 'collection', title: 'The Velvet Collection'}), /looking at The Velvet Collection\./);
});

test('the WhatsApp number falls back to the built-in one when Studio leaves it empty', () => {
  const catalog = normalizeCatalogData({products: [], settings: {whatsappNumber: null}}, 'sanity');
  assert.equal(catalog.settings.whatsappNumber, '+92 331 8731586');
  const custom = normalizeCatalogData({products: [], settings: {whatsappNumber: '+92 300 1234567'}}, 'sanity');
  assert.equal(custom.settings.whatsappNumber, '+92 300 1234567');
});
